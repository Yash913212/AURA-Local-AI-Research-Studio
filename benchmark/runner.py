"""Measure one inference request or one structured exercise with its correction."""
from experiments.comparison import TrialPrompt
from structured.engine import StructuredQueryEngine
from utils.system import ResourceSampler


def run_trial(client, model, prompt: TrialPrompt, temperature, options, repetition, corrective):
    row = {"model": model, "prompt": prompt.text, "category": prompt.category, "schema": prompt.schema,
           "expected": prompt.expected, "temperature": temperature, "repetition": repetition,
           "success": False, "response": "", "error": None, "schema_valid": None, "latency": None,
           "ttft": None, "tokens_per_second": None, "output_tokens": None}
    with ResourceSampler() as sampler:
        try:
            if prompt.schema:
                answer = StructuredQueryEngine(client).query(prompt.text, prompt.schema, model, temperature,
                                                            corrective=corrective, **options)
                evidence = answer.evidence
                first = evidence[0] if evidence else {}
                delivered = bool(answer.raw_response.strip()) and all("error" not in a for a in evidence)
                row.update(response=answer.raw_response, success=delivered,
                           attempts=answer.attempts, evidence=evidence, schema_valid=answer.success,
                           first_valid=bool(first.get("valid")),
                           first_raw_valid=bool(first.get("valid") and not first.get("extracted")),
                           validation_errors=answer.errors)
                if not row["success"]:
                    row["error"] = ("; ".join(answer.errors) if any("error" in a for a in evidence)
                                    else "Empty visible completion")
                # Individual invocation statistics refer to attempt one.
                # end-to-end service cost and each correction remain available.
                for key in ("latency", "ttft", "tokens_per_second", "output_tokens", "prompt_tokens",
                            "load_seconds", "prompt_tokens_per_second", "done_reason"):
                    row[key] = first.get(key)
                for source, dest in (("latency", "all_attempts_latency"), ("output_tokens", "all_attempts_tokens")):
                    values = [a.get(source) for a in evidence]
                    row[dest] = sum(values) if values and None not in values else None
            else:
                answer = client.chat(model, prompt.text, temperature=temperature, **options)
                row.update(success=bool(answer.content.strip()), response=answer.content,
                           error=None if answer.content.strip() else "Empty visible completion",
                           latency=answer.total_duration, ttft=answer.time_to_first,
                           tokens_per_second=answer.tokens_per_sec, prompt_tokens=answer.prompt_tokens,
                           prompt_tokens_per_second=answer.prompt_tokens_per_sec, output_tokens=answer.tokens_generated,
                           load_seconds=answer.load_seconds, done_reason=getattr(answer, "done_reason", None))
        except RuntimeError as exc:
            row["error"] = str(exc)
    if prompt.expected is not None:
        row["correct"] = row["success"] and row["response"].strip() == prompt.expected
    row.update(sampler.metrics())
    return row

