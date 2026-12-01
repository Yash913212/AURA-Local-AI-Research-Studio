# Benchmark report

2026-11-21T07:34:56.518552+00:00

Status **complete**. 1 measured trials.

Measured sequentially on this host. Sample sizes and failures appear alongside each group's statistics.

| Model | Trials | Success | Mean latency (s) | P95 latency (s) | Mean tokens/s |
|---|---:|---:|---:|---:|---:|
| llama3.2:1b | 1 | 100.0% | 2.290 | 2.290 | 76.408 |

## Settings

```json
{
  "kind": "benchmark",
  "models": [
    "llama3.2:1b"
  ],
  "count": 1,
  "repetitions": 1,
  "warmups": 1,
  "temperature": 0,
  "max_tokens": 48,
  "context_window": 2048,
  "num_gpu": null,
  "start_mode": "cold",
  "custom_prompts": [],
  "schema_name": null,
  "effective_repetitions": 1,
  "prompt_count": 1,
  "temperatures": [
    0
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
    "prompt": "What is photosynthesis? Explain in one paragraph.",
    "category": "qa",
    "schema": null,
    "expected": null,
    "temperature": 0,
    "repetition": 1,
    "success": true,
    "response": "Photosynthesis is the process by which plants, algae, and some bacteria convert light energy from the sun into chemical energy in the form of glucose, a type of sugar. This process occurs in specialized organelles called chloroplasts, which",
    "error": null,
    "schema_valid": null,
    "latency": 2.290392199998678,
    "ttft": 1.6621076999999786,
    "tokens_per_second": 76.40830048837638,
    "output_tokens": 48,
    "prompt_tokens": 35,
    "prompt_tokens_per_second": 445.9678138657764,
    "load_seconds": 1.5790882,
    "resource_samples": 10,
    "resource_errors": [],
    "system_cpu_mean_pct": 44.51111111111111,
    "process_cpu_mean_pct": 1.3666666666666667,
    "ollama_cpu_mean_pct": 4.800653369157709,
    "system_ram_peak_mib": 11715.88671875,
    "process_ram_peak_mib": 89.8359375,
    "ollama_ram_peak_mib": 97.390625,
    "gpu_peak_mib": 2007.0078125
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
    "latency_mean": 2.290392199998678,
    "latency_median": 2.290392199998678,
    "latency_std": null,
    "latency_p95": 2.290392199998678,
    "latency_n": 1,
    "ttft_mean": 1.6621076999999786,
    "ttft_median": 1.6621076999999786,
    "ttft_std": null,
    "ttft_p95": 1.6621076999999786,
    "ttft_n": 1,
    "tokens_per_second_mean": 76.40830048837638,
    "tokens_per_second_median": 76.40830048837638,
    "tokens_per_second_std": null,
    "tokens_per_second_p95": 76.40830048837638,
    "tokens_per_second_n": 1,
    "prompt_tokens_per_second_mean": 445.9678138657764,
    "prompt_tokens_per_second_median": 445.9678138657764,
    "prompt_tokens_per_second_std": null,
    "prompt_tokens_per_second_p95": 445.9678138657764,
    "prompt_tokens_per_second_n": 1,
    "output_tokens_mean": 48,
    "output_tokens_median": 48,
    "output_tokens_std": null,
    "output_tokens_p95": 48,
    "output_tokens_n": 1,
    "load_seconds_mean": 1.5790882,
    "load_seconds_median": 1.5790882,
    "load_seconds_std": null,
    "load_seconds_p95": 1.5790882,
    "load_seconds_n": 1,
    "system_cpu_mean_pct_mean": 44.51111111111111,
    "system_cpu_mean_pct_median": 44.51111111111111,
    "system_cpu_mean_pct_std": null,
    "system_cpu_mean_pct_p95": 44.51111111111111,
    "system_cpu_mean_pct_n": 1,
    "system_ram_peak_mib_mean": 11715.88671875,
    "system_ram_peak_mib_median": 11715.88671875,
    "system_ram_peak_mib_std": null,
    "system_ram_peak_mib_p95": 11715.88671875,
    "system_ram_peak_mib_n": 1,
    "process_cpu_mean_pct_mean": 1.3666666666666667,
    "process_cpu_mean_pct_median": 1.3666666666666667,
    "process_cpu_mean_pct_std": null,
    "process_cpu_mean_pct_p95": 1.3666666666666667,
    "process_cpu_mean_pct_n": 1,
    "process_ram_peak_mib_mean": 89.8359375,
    "process_ram_peak_mib_median": 89.8359375,
    "process_ram_peak_mib_std": null,
    "process_ram_peak_mib_p95": 89.8359375,
    "process_ram_peak_mib_n": 1,
    "ollama_ram_peak_mib_mean": 97.390625,
    "ollama_ram_peak_mib_median": 97.390625,
    "ollama_ram_peak_mib_std": null,
    "ollama_ram_peak_mib_p95": 97.390625,
    "ollama_ram_peak_mib_n": 1,
    "ollama_cpu_mean_pct_mean": 4.800653369157709,
    "ollama_cpu_mean_pct_median": 4.800653369157709,
    "ollama_cpu_mean_pct_std": null,
    "ollama_cpu_mean_pct_p95": 4.800653369157709,
    "ollama_cpu_mean_pct_n": 1,
    "gpu_peak_mib_mean": 2007.0078125,
    "gpu_peak_mib_median": 2007.0078125,
    "gpu_peak_mib_std": null,
    "gpu_peak_mib_p95": 2007.0078125,
    "gpu_peak_mib_n": 1
  }
]
```

## Temperature groups

```json
[]
```
