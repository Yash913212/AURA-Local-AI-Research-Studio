import csv
import json
from contextlib import nullcontext
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

import config
from benchmark import runner
from benchmark.metrics import describe, summarize
from benchmark.reporter import get_report, list_reports, report_path
from experiments import lab
from experiments.quantization import matched_groups
from experiments.temperature import exact_agreement
from models.client import InferenceResult, OllamaError
from models.registry import ModelInfo
from structured.engine import StructuredQueryEngine
from structured.schemas import TaskExtraction
from structured.validator import validate_json_response

GOOD = '{"task_name":"review","priority":"high"}'


@pytest.mark.parametrize("schema,response", [(None, "amber"), ("TaskExtraction", GOOD)])
def test_trial_retains_token_limit_stop_reason(schema, response):
    class LimitedClient:
        def chat(self, *args, **kwargs):
            return InferenceResult(response, "local", done_reason="length")

    prompt = lab.TrialPrompt("test", "test", schema=schema)
    row = runner.run_trial(LimitedClient(), "local", prompt, 0, {}, 1, False)
    assert row["done_reason"] == "length"


@pytest.mark.parametrize(("value", "valid"), [
    (GOOD, True), ("```json\n" + GOOD + "\n```", True), ("Answer: " + GOOD, True),
    ("", False), ("{}", False), ('{"task_name":true,"priority":"high"}', False),
    ('{"task_name":"review","priority":"high","bogus":1}', False), ("{oops}", False),
    ('{"task_name":"review"', False), ('{"outer":' + GOOD, False), ("[]", False),
    ('{"task_name":"review","priority":"urgent"}', False), (GOOD + GOOD, False),
])
def test_strict_output(value, valid):
    assert validate_json_response(value, TaskExtraction).success is valid


class Client:
    def __init__(self, answers=None):
        self.answers = iter(answers) if answers is not None else None
        self.calls = []
        self.unloads = []
        self.warmups = []

    def chat(self, tag, prompt, **kwargs):
        self.calls.append((tag, prompt, kwargs))
        content = next(self.answers) if self.answers is not None else (GOOD if kwargs.get("format_schema") else "amber")
        if isinstance(content, Exception):
            raise content
        return InferenceResult(content, tag, 5, .5, .15, 10, 8, 12, .01)

    def version(self):
        return "test"

    def unload(self, tag):
        self.unloads.append(tag)

    def request(self, path):
        assert path == "/api/ps"
        return {"models": []}

    def warm_up(self, tag, **options):
        self.warmups.append(tag)


def model(tag, quant="Q4_K_M", checkpoint="Test 1B"):
    return ModelInfo(tag, tag, 1, "1B", quant, True,
                     {"model_info": {"general.name": checkpoint, "general.basename": "Test",
                                     "general.architecture": "test", "general.parameter_count": 1000},
                      "parameters": "default", "template": "template"}, "digest", "chat")


def test_schema_correction_records_both_attempts():
    client = Client(["{}", GOOD])
    result = StructuredQueryEngine(client).query("extract", "TaskExtraction", "a")
    assert result.success and result.attempts == 2 and len(result.evidence) == 2
    assert result.errors and result.evidence[0]["valid"] is False
    assert "Previous answer:" in client.calls[-1][1]
    assert client.calls[-1][2]["format_schema"]["additionalProperties"] is False


def test_transport_failure_and_unknown_schema():
    client = Client([OllamaError("timeout")])
    engine = StructuredQueryEngine(client)
    result = engine.query("extract", "TaskExtraction", "a")
    assert not result.success and result.attempts == 1 and "timeout" in result.errors
    assert not engine.query("extract", "unregistered", "a").success


def test_corrected_answer_still_invalid():
    result = StructuredQueryEngine(Client(["{}", "[]"])).query("extract", "TaskExtraction", "a")
    assert not result.success and result.raw_response == "[]" and len(result.evidence) == 2


def test_empty_structured_completion_counts_as_failed_trial(local_lab):
    local_lab.answers = iter(["", ""])
    report = lab.run_lab({"kind":"reliability", "models":["a"], "count":1})
    row = report["rows"][0]
    assert row["output_tokens"] == 5 and row["response"] == ""
    assert not row["success"] and not row["schema_valid"]
    assert report["summary"][0]["success_rate"] == 0


def test_empty_unstructured_completion_counts_as_failed_trial(local_lab):
    local_lab.answers = iter([" "])
    report = lab.run_lab({"kind":"benchmark", "models":["a"], "count":1})
    row = report["rows"][0]
    assert not row["success"] and row["error"] == "Empty visible completion"
    assert report["summary"][0]["success_rate"] == 0


@pytest.mark.parametrize("bad", [{"count": 0}, {"temperature": float("nan")}, {"custom_prompts": ["   "]},
                                 {"max_tokens": 512, "context_window": 512}, {"kind": "comparison", "models": ["a"]},
                                 {"schema_name": "missing"}, {"warmups": -1}])
def test_bad_settings(bad):
    with pytest.raises(ValidationError):
        lab.LabConfig(**bad)


def test_percentiles_and_denominators():
    assert describe(range(1, 21)) == {"n":20, "mean":10.5, "median":10.5, "p95":19, "std":pytest.approx(5.91608)}
    assert describe([None])["median"] is None and describe([1])["std"] is None
    rows = [{"model":"a", "prompt":"p", "temperature":0, "success":False, "correct":False, "error":"offline"}]
    summary = summarize(rows)[0]
    assert summary["success_rate"] == 0 and summary["latency_mean"] is None and summary["accuracy"] == 0
    assert exact_agreement(["a", "a", "b"]) == pytest.approx(1/3)


def test_quantization_requires_checkpoint_evidence():
    a = model("same:4")
    b = model("same:5", "Q5_K_M")
    other = model("other:5", "Q5_K_M", "Test 1B different weights")
    assert matched_groups([a, other]) == []
    assert matched_groups([a, b]) == [[a, b]]
    b.details["model_info"].pop("general.basename")
    assert matched_groups([a, b]) == []


@pytest.fixture
def local_lab(tmp_path, monkeypatch):
    client = Client()
    monkeypatch.setattr(config, "REPORTS_DIR", tmp_path)
    monkeypatch.setattr(lab, "OllamaClient", lambda: client)
    monkeypatch.setattr(lab, "ModelRegistry", lambda: SimpleNamespace(get_available_models=lambda: [model("a"), model("b")]))
    monkeypatch.setattr(lab, "inference_slot", nullcontext)
    monkeypatch.setattr(lab, "hardware", lambda: {"host": "test"})
    monkeypatch.setattr(runner, "ResourceSampler", lambda: nullcontext(SimpleNamespace(metrics=lambda: {})))
    return client


def test_comparison_rotation_and_exports(local_lab):
    progress = []
    report = lab.run_lab({"kind":"comparison", "models":["a", "b"], "count":4, "warmups":1}, progress.append)
    assert report["total"] == len(progress) == 16 and local_lab.warmups == ["a", "b", "b", "a"]
    assert local_lab.unloads == ["a", "b", "b", "a"]
    assert report["summary"][0]["accuracy"] == pytest.approx(1/3)
    assert report["summary"][0]["schema_compliance"] == 1
    assert get_report(report["id"]) == report and list_reports()[0]["total"] == 16
    assert "rows" not in list_reports()[0]
    with report_path(report["id"], "csv").open(encoding="utf-8-sig", newline="") as f:
        assert len(list(csv.DictReader(f))) == 16
    assert "Trial records" in report_path(report["id"], "md").read_text(encoding="utf-8")
    with pytest.raises(ValueError):
        report_path("../../private", "md")
    with pytest.raises(ValueError):
        report_path(report["id"], "../csv")


def test_temperature_consistency_and_failures(local_lab):
    local_lab.answers = iter([OllamaError("OOM")] + [GOOD] * 9)
    report = lab.run_lab({"kind":"temperature", "models":["a"], "count":1})
    assert report["total"] == 10 and len(report["groups"]) == 5
    assert report["summary"][0]["success_rate"] == .9 and report["summary"][0]["schema_compliance"] == .9
    assert report["groups"][0]["pairwise_agreement"] is None
    assert report["groups"][1]["pairwise_agreement"] == 1


def test_custom_cold_and_all_failures(local_lab):
    local_lab.answers = iter([OllamaError("unavailable")])
    report = lab.run_lab({"models":["a"], "custom_prompts":["=1+1"], "start_mode":"cold"})
    assert local_lab.unloads == ["a", "a"] and not local_lab.warmups
    assert report["summary"][0]["failure_rate"] == 1
    assert "'=1+1" in report_path(report["id"], "csv").read_text(encoding="utf-8-sig")
    assert report["rows"][0]["prompt"] == "=1+1"


def test_pending_quantization_and_unavailable_model(local_lab):
    report = lab.run_lab({"kind":"quantization"})
    assert report["status"] == "pending" and not local_lab.calls
    with pytest.raises(ValueError, match="Unavailable"):
        lab.run_lab({"models":["embed:latest"]})


def test_resource_sampler_measures_intervals():
    import time
    from utils.system import ResourceSampler
    with ResourceSampler(interval=.03) as sample:
        time.sleep(.16)
    data = sample.metrics()
    assert data["resource_samples"] >= 2 and data["system_cpu_mean_pct"] is not None
    assert data["system_ram_peak_mib"] > 0 and data["process_ram_peak_mib"] > 0

