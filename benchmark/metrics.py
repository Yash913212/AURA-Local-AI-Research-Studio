"""Descriptive statistics with explicit denominators and units."""
import math
from collections import defaultdict
from statistics import mean, median, stdev

from experiments.temperature import exact_agreement

METRICS = ("latency", "ttft", "tokens_per_second", "prompt_tokens_per_second", "output_tokens",
           "load_seconds", "system_cpu_mean_pct", "system_ram_peak_mib", "process_cpu_mean_pct",
           "process_ram_peak_mib", "ollama_ram_peak_mib", "ollama_cpu_mean_pct", "gpu_peak_mib")


def describe(values):
    values = sorted(x for x in values if x is not None and math.isfinite(x))
    return {"mean": mean(values) if values else None,
            "median": median(values) if values else None,
            "std": stdev(values) if len(values) > 1 else None,
            "p95": values[math.ceil(.95 * len(values)) - 1] if values else None,
            "n": len(values)}


def ratio(values):
    values = [v for v in values if v is not None]
    return mean(values) if values else None


def summarize(rows):
    groups = defaultdict(list)
    for row in rows:
        groups[row["model"]].append(row)
    summaries = []
    for model, trials in groups.items():
        successes = [r for r in trials if r["success"]]
        output_groups = defaultdict(list)
        for row in successes:
            output_groups[row["prompt"], row["temperature"]].append(row["response"])
        item = {"model": model, "trials": len(trials), "successful": len(successes),
                "success_rate": len(successes) / len(trials), "failure_rate": 1 - len(successes) / len(trials),
                "accuracy": ratio(r.get("correct") for r in trials),
                "schema_compliance": ratio(r.get("schema_valid") for r in trials),
                "first_pass_compliance": ratio(r.get("first_valid") for r in trials),
                "first_pass_raw_compliance": ratio(r.get("first_raw_valid") for r in trials),
                "exact_match_consistency": ratio(exact_agreement(outputs) for outputs in output_groups.values())}
        for metric in METRICS:
            for measure, value in describe(r.get(metric) for r in successes).items():
                item[f"{metric}_{measure}"] = value
        summaries.append(item)
    return summaries

