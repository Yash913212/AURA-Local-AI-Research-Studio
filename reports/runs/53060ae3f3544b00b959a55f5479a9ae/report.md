# Benchmark report

2026-11-21T11:08:23.166482+00:00

Status **complete**. 1 measured trials.

Measured sequentially on this host. Sample sizes and failures appear alongside each group's statistics.

| Model | Trials | Success | Mean latency (s) | P95 latency (s) | Mean tokens/s |
|---|---:|---:|---:|---:|---:|
| llama3.2:1b | 1 | 100.0% | 0.107 | 0.107 | 86.505 |

## Settings

```json
{
  "kind": "benchmark",
  "models": [
    "llama3.2:1b"
  ],
  "count": 5,
  "repetitions": 1,
  "warmups": 1,
  "temperature": 0.0,
  "max_tokens": 16,
  "context_window": 2048,
  "num_gpu": null,
  "start_mode": "warm",
  "custom_prompts": [
    "Return exactly the word amber."
  ],
  "schema_name": null,
  "effective_repetitions": 1,
  "prompt_count": 1,
  "temperatures": [
    0.0
  ],
  "resource_interval_seconds": 0.25
}
```

## Hardware

```json
{
  "os": "Windows-11-10.0.26300-SP0",
  "cpu": "Intel64 Family 6 Model 141 Stepping 1, GenuineIntel",
  "logical_cpus": 12,
  "ram_total_mib": 16121.296875,
  "gpu_name": "NVIDIA GeForce RTX 2050",
  "gpu_total_mib": 4096.0
}
```

## Model metadata

```json
[
  {
    "tag": "llama3.2:1b",
    "digest": "baf6a787fdffd633537aa2eb51cfd54cb93ff08e28040095462bb63daf552878",
    "parameter_count": "1.2B",
    "quantization": "Q8_0",
    "size_gib": 1.2303686970844865,
    "kind": "chat"
  }
]
```

## Trial records

```json
[
  {
    "model": "llama3.2:1b",
    "prompt": "Return exactly the word amber.",
    "category": "custom",
    "schema": null,
    "expected": null,
    "temperature": 0.0,
    "repetition": 1,
    "success": true,
    "response": "The word is \"amber\".",
    "error": null,
    "schema_valid": null,
    "latency": 0.10693730000275536,
    "ttft": 0.02584740000020247,
    "tokens_per_second": 86.50519031141869,
    "output_tokens": 7,
    "prompt_tokens": 31,
    "prompt_tokens_per_second": 654.7619047619048,
    "load_seconds": 0.0049215,
    "resource_samples": 1,
    "resource_errors": [],
    "system_cpu_mean_pct": null,
    "process_cpu_mean_pct": null,
    "ollama_cpu_mean_pct": null,
    "system_ram_peak_mib": 11999.56640625,
    "process_ram_peak_mib": 111.31640625,
    "ollama_ram_peak_mib": 75.14453125,
    "gpu_peak_mib": 1596.50390625
  }
]
```

## Detailed statistics

```json
[
  {
    "model": "llama3.2:1b",
    "trials": 1,
    "successful": 1,
    "success_rate": 1.0,
    "failure_rate": 0.0,
    "accuracy": null,
    "schema_compliance": null,
    "first_pass_compliance": null,
    "first_pass_raw_compliance": null,
    "exact_match_consistency": null,
    "latency_mean": 0.10693730000275536,
    "latency_median": 0.10693730000275536,
    "latency_std": null,
    "latency_p95": 0.10693730000275536,
    "latency_n": 1,
    "ttft_mean": 0.02584740000020247,
    "ttft_median": 0.02584740000020247,
    "ttft_std": null,
    "ttft_p95": 0.02584740000020247,
    "ttft_n": 1,
    "tokens_per_second_mean": 86.50519031141869,
    "tokens_per_second_median": 86.50519031141869,
    "tokens_per_second_std": null,
    "tokens_per_second_p95": 86.50519031141869,
    "tokens_per_second_n": 1,
    "prompt_tokens_per_second_mean": 654.7619047619048,
    "prompt_tokens_per_second_median": 654.7619047619048,
    "prompt_tokens_per_second_std": null,
    "prompt_tokens_per_second_p95": 654.7619047619048,
    "prompt_tokens_per_second_n": 1,
    "output_tokens_mean": 7,
    "output_tokens_median": 7,
    "output_tokens_std": null,
    "output_tokens_p95": 7,
    "output_tokens_n": 1,
    "load_seconds_mean": 0.0049215,
    "load_seconds_median": 0.0049215,
    "load_seconds_std": null,
    "load_seconds_p95": 0.0049215,
    "load_seconds_n": 1,
    "system_cpu_mean_pct_mean": null,
    "system_cpu_mean_pct_median": null,
    "system_cpu_mean_pct_std": null,
    "system_cpu_mean_pct_p95": null,
    "system_cpu_mean_pct_n": 0,
    "system_ram_peak_mib_mean": 11999.56640625,
    "system_ram_peak_mib_median": 11999.56640625,
    "system_ram_peak_mib_std": null,
    "system_ram_peak_mib_p95": 11999.56640625,
    "system_ram_peak_mib_n": 1,
    "process_cpu_mean_pct_mean": null,
    "process_cpu_mean_pct_median": null,
    "process_cpu_mean_pct_std": null,
    "process_cpu_mean_pct_p95": null,
    "process_cpu_mean_pct_n": 0,
    "process_ram_peak_mib_mean": 111.31640625,
    "process_ram_peak_mib_median": 111.31640625,
    "process_ram_peak_mib_std": null,
    "process_ram_peak_mib_p95": 111.31640625,
    "process_ram_peak_mib_n": 1,
    "ollama_ram_peak_mib_mean": 75.14453125,
    "ollama_ram_peak_mib_median": 75.14453125,
    "ollama_ram_peak_mib_std": null,
    "ollama_ram_peak_mib_p95": 75.14453125,
    "ollama_ram_peak_mib_n": 1,
    "ollama_cpu_mean_pct_mean": null,
    "ollama_cpu_mean_pct_median": null,
    "ollama_cpu_mean_pct_std": null,
    "ollama_cpu_mean_pct_p95": null,
    "ollama_cpu_mean_pct_n": 0,
    "gpu_peak_mib_mean": 1596.50390625,
    "gpu_peak_mib_median": 1596.50390625,
    "gpu_peak_mib_std": null,
    "gpu_peak_mib_p95": 1596.50390625,
    "gpu_peak_mib_n": 1
  }
]
```

## Temperature groups

```json
[]
```
