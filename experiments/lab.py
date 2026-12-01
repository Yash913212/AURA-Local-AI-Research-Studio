"""Shared sequential experiment runner used by the CLI and local HTTP API."""
from collections import defaultdict
from datetime import datetime, timezone
import time
from typing import Annotated, Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from benchmark.metrics import summarize
from benchmark.reporter import save_report
from benchmark.runner import run_trial
from experiments.comparison import COMPARISON_PROMPTS, TrialPrompt
from experiments.quantization import matched_groups
from experiments.temperature import TEMPERATURES, exact_agreement
from models.client import OllamaClient, inference_slot
from models.registry import ModelRegistry
from prompts.benchmark_prompts import BENCHMARK_PROMPTS
from prompts.structured_prompts import STRUCTURED_PROMPTS
from structured.schemas import SCHEMA_REGISTRY
from utils.system import hardware

ShortPrompt = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=8000)]
ModelName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class LabConfig(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    kind: Literal["benchmark", "comparison", "temperature", "reliability", "quantization"] = "benchmark"
    models: list[ModelName] = Field(default_factory=list, max_length=16)
    count: int = Field(5, ge=1, le=50)
    repetitions: int = Field(1, ge=1, le=20)
    warmups: int = Field(1, ge=0, le=5)
    temperature: float = Field(0, ge=0, le=2)
    max_tokens: int = Field(128, ge=1, le=2048)
    context_window: int = Field(2048, ge=512, le=16384)
    num_gpu: int | None = Field(None, ge=0, le=999)
    start_mode: Literal["warm", "cold"] = "warm"
    custom_prompts: list[ShortPrompt] = Field(default_factory=list, max_length=50)
    schema_name: str | None = None

    @model_validator(mode="after")
    def check_settings(self):
        if self.schema_name is not None and self.schema_name not in SCHEMA_REGISTRY:
            raise ValueError("Unknown schema name")
        if self.kind == "comparison" and len(set(self.models)) == 1:
            raise ValueError("Comparison requires at least two distinct conversational models")
        if len(set(self.models)) != len(self.models):
            raise ValueError("Duplicate model tags")
        if self.max_tokens >= self.context_window:
            raise ValueError("Output limit must leave room for the prompt")
        return self


def _prompts(config):
    if config.custom_prompts:
        schema = config.schema_name
        if config.kind == "reliability" and not schema:
            raise ValueError("Custom reliability prompts require a schema name")
        return [TrialPrompt("custom", text, schema=schema) for text in config.custom_prompts]
    if config.kind in {"comparison", "quantization"}:
        return COMPARISON_PROMPTS[:config.count]
    if config.kind == "reliability":
        # Visit every schema before spending a second sample on a schema.
        groups = defaultdict(list)
        for p in STRUCTURED_PROMPTS:
            if not config.schema_name or config.schema_name == p.schema_name:
                groups[p.schema_name].append(TrialPrompt("structured", p.text, schema=p.schema_name))
    else:
        groups = defaultdict(list)
        for p in BENCHMARK_PROMPTS:
            groups[p.category].append(TrialPrompt(p.category, p.text))
        if config.kind == "temperature":
            ordered = list(groups.values())
            # Start with a structured task so a single-prompt sweep includes
            # compliance observations at all five temperatures.
            groups = {"structure": [COMPARISON_PROMPTS[3]], **{i: v for i, v in enumerate(ordered)}}
    return [items[i] for i in range(max(map(len, groups.values()))) for items in groups.values()
            if i < len(items)][:config.count]


def _base_report(config, models, client):
    return {"id": uuid4().hex, "kind": config.kind, "created_at": datetime.now(timezone.utc).isoformat(),
            "status": "complete", "settings": config.model_dump(), "hardware": hardware(),
            "ollama_version": client.version(), "models": [m.tag for m in models], "inventory": [
                {"tag": m.tag, "digest": m.digest, "parameter_count": m.parameter_count,
                 "quantization": m.quantization, "size_gib": m.size_gb, "kind": m.kind} for m in models],
            "rows": [], "total": 0, "summary": [], "groups": [], "warnings": [], "note": ""}


def _failure(tag, prompt, temp, repeat, error):
    return {"model": tag, "prompt": prompt.text, "category": prompt.category, "schema": prompt.schema,
            "repetition": repeat, "temperature": temp, "success": False, "response": "", "error": str(error),
            "schema_valid": False if prompt.schema else None, "first_valid": False if prompt.schema else None,
            "first_raw_valid": False if prompt.schema else None,
            "expected": prompt.expected, "correct": False if prompt.expected is not None else None,
            "ttft": None, "latency": None, "tokens_per_second": None, "output_tokens": None}


def _temperature_groups(rows):
    grouped = defaultdict(list)
    for row in rows:
        grouped[row["model"], row["prompt"], row["temperature"]].append(row)
    result = []
    for (model, prompt, temperature), trials in grouped.items():
        outputs = [r["response"] for r in trials if r["success"]]
        data = summarize(trials)[0]
        result.append({"model": model, "prompt": prompt, "temperature": temperature,
                       "distinct_outputs": len(set(outputs)), "successful_repeats": len(outputs),
                       "pairwise_agreement": exact_agreement(outputs), "latency_mean": data["latency_mean"],
                       "output_tokens_mean": data["output_tokens_mean"], "schema_compliance": data["schema_compliance"]})
    return result


def _unload_and_confirm(client, model):
    client.unload(model)
    deadline = time.monotonic() + 10
    while any((entry.get("name") or entry.get("model")) == model
              for entry in client.request("/api/ps")["models"]):
        if time.monotonic() >= deadline:
            raise RuntimeError(f"Cannot confirm unload of {model}")
        time.sleep(.1)


def run_lab(config: LabConfig | dict, progress=None):
    config = LabConfig.model_validate(config)
    with inference_slot():
        client = OllamaClient()
        inventory = ModelRegistry().get_available_models()
        chat = {m.tag: m for m in inventory if m.kind == "chat"}
        requested = config.models or sorted(chat)
        missing = [name for name in requested if name not in chat]
        if missing:
            raise ValueError("Unavailable conversational model(s): " + ", ".join(missing))
        if not requested:
            raise ValueError("No local conversational models available")
        if config.kind == "comparison" and len(requested) < 2:
            raise ValueError("Comparison requires at least two installed conversational models")
        selected = [chat[tag] for tag in requested]
        report = _base_report(config, selected, client)
        if config.kind == "quantization":
            groups = matched_groups(selected)
            if len(groups) != 1:
                report["status"] = "pending"
                report["note"] = ("Select one matched checkpoint group." if groups else
                                  "Requires locally installed variants of the same identified checkpoint, "
                                  "parameter count, template and runtime parameters with different quantizations.")
                return save_report(report)
            requested = [m.tag for m in groups[0]]
            report["models"] = requested
        prompts = _prompts(config)
        temps = TEMPERATURES if config.kind == "temperature" else (config.temperature,)
        repeats = max(2, config.repetitions) if config.kind in {"temperature", "comparison", "quantization"} else config.repetitions
        total = len(requested) * len(prompts) * len(temps) * repeats
        if total > 2500:
            raise ValueError("Reduce the dataset, number of models or repetitions to at most 2500 trials per run")
        options = {"num_ctx": config.context_window, "num_predict": config.max_tokens, "num_gpu": config.num_gpu}
        report["settings"].update(effective_repetitions=repeats, prompt_count=len(prompts),
                                  temperatures=list(temps), resource_interval_seconds=.25)
        warn = report["warnings"]
        for repeat in range(repeats):
            shift = repeat % len(requested)
            for model in requested[shift:] + requested[:shift]:
                warm_error = None
                try:
                    if config.start_mode == "warm":
                        for _ in range(config.warmups):
                            client.warm_up(model, num_ctx=config.context_window, num_gpu=config.num_gpu)
                except RuntimeError as exc:
                    warm_error = exc
                try:
                    for temp in temps:
                        for prompt in prompts:
                            try:
                                if warm_error:
                                    raise warm_error
                                if config.start_mode == "cold":
                                    _unload_and_confirm(client, model)
                                row = run_trial(client, model, prompt, temp, options, repeat + 1,
                                                corrective=config.kind == "reliability")
                            except RuntimeError as exc:
                                row = _failure(model, prompt, temp, repeat + 1, exc)
                            report["rows"].append(row)
                            if progress:
                                progress({"completed": len(report["rows"]), "total": total, "model": model, "row": row})
                finally:
                    try:
                        _unload_and_confirm(client, model)
                    except RuntimeError as exc:
                        warn.append(f"Unload failed for {model}: {exc}")
                if warn:
                    # Preserve collected evidence before leaving the inference slot.
                    report.update(status="interrupted", total=len(report["rows"]), summary=summarize(report["rows"]),
                                  note=f"Stopped after {len(report['rows'])} of {total} trials. {warn[-1]}")
                    if config.kind == "temperature":
                        report["groups"] = _temperature_groups(report["rows"])
                    return save_report(report)
        report["total"] = len(report["rows"])
        report["summary"] = summarize(report["rows"])
        if config.kind == "temperature":
            report["groups"] = _temperature_groups(report["rows"])
        report["note"] = "Measured sequentially on this host. Sample sizes and failures appear alongside each group's statistics."
        if config.start_mode == "warm" and config.warmups == 0:
            report["note"] += " Warm-up disabled. Initial model residency was uncontrolled."
        return save_report(report)

