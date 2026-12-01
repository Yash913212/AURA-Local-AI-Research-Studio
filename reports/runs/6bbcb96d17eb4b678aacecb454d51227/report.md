# Benchmark report

2026-11-21T07:34:44.714915+00:00

Status **complete**. 5 measured trials.

Measured sequentially on this host. Sample sizes and failures appear alongside each group's statistics.

| Model | Trials | Success | Mean latency (s) | P95 latency (s) | Mean tokens/s |
|---|---:|---:|---:|---:|---:|
| llama3.2:1b | 5 | 100.0% | 0.570 | 0.660 | 77.318 |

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
  "temperature": 0,
  "max_tokens": 48,
  "context_window": 2048,
  "num_gpu": null,
  "start_mode": "warm",
  "custom_prompts": [],
  "schema_name": null,
  "effective_repetitions": 1,
  "prompt_count": 5,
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

````json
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
    "latency": 0.6597082000007504,
    "ttft": 0.0363761999997223,
    "tokens_per_second": 77.01477881515972,
    "output_tokens": 48,
    "prompt_tokens": 35,
    "prompt_tokens_per_second": 888.5203174979268,
    "load_seconds": 0.0047221,
    "resource_samples": 3,
    "resource_errors": [],
    "system_cpu_mean_pct": 32.55,
    "process_cpu_mean_pct": 8.899999999999999,
    "ollama_cpu_mean_pct": 9.191854144484388,
    "system_ram_peak_mib": 11538.76953125,
    "process_ram_peak_mib": 81.34765625,
    "ollama_ram_peak_mib": 95.99609375,
    "gpu_peak_mib": 2007.0078125
  },
  {
    "model": "llama3.2:1b",
    "prompt": "If A > B and B > C, what can we conclude about A and C? Explain your reasoning.",
    "category": "reasoning",
    "schema": null,
    "expected": null,
    "temperature": 0,
    "repetition": 1,
    "success": true,
    "response": "If A > B and B > C, we can conclude that A > C.\n\nThis is because the relationship of greater than (>) is a transitive property. In other words, if A is greater than B, and B is greater",
    "error": null,
    "schema_valid": null,
    "latency": 0.6526301000012609,
    "ttft": 0.028229200001078425,
    "tokens_per_second": 76.88204852218287,
    "output_tokens": 48,
    "prompt_tokens": 47,
    "prompt_tokens_per_second": 1551.6349635078443,
    "load_seconds": 0.0054457,
    "resource_samples": 3,
    "resource_errors": [],
    "system_cpu_mean_pct": 31.35,
    "process_cpu_mean_pct": 0.0,
    "ollama_cpu_mean_pct": 15.337776224202756,
    "system_ram_peak_mib": 11538.7578125,
    "process_ram_peak_mib": 81.4921875,
    "ollama_ram_peak_mib": 96.171875,
    "gpu_peak_mib": 2007.0078125
  },
  {
    "model": "llama3.2:1b",
    "prompt": "Write a Python function to reverse a string without using built-in reverse methods.",
    "category": "code",
    "schema": null,
    "expected": null,
    "temperature": 0,
    "repetition": 1,
    "success": true,
    "response": "**Reversing a String without Built-in Reverse Methods**\n=====================================================\n\nHere's a Python function that reverses a string without using built-in reverse methods. This function uses a simple iterative approach to build the reversed string.\n\n```python\n",
    "error": null,
    "schema_valid": null,
    "latency": 0.6561467000010452,
    "ttft": 0.026871600000959006,
    "tokens_per_second": 76.27207520426614,
    "output_tokens": 48,
    "prompt_tokens": 40,
    "prompt_tokens_per_second": 1184.6235858555945,
    "load_seconds": 0.0041852,
    "resource_samples": 3,
    "resource_errors": [],
    "system_cpu_mean_pct": 51.650000000000006,
    "process_cpu_mean_pct": 3.05,
    "ollama_cpu_mean_pct": 6.168689272933399,
    "system_ram_peak_mib": 11591.5859375,
    "process_ram_peak_mib": 81.80859375,
    "ollama_ram_peak_mib": 96.23046875,
    "gpu_peak_mib": 2007.0078125
  },
  {
    "model": "llama3.2:1b",
    "prompt": "Write a haiku about technology.",
    "category": "creative",
    "schema": null,
    "expected": null,
    "temperature": 0,
    "repetition": 1,
    "success": true,
    "response": "Glitches in the night\nPixels dance with anxious eyes\nDigital dreams fade",
    "error": null,
    "schema_valid": null,
    "latency": 0.2288155000005645,
    "ttft": 0.028546200001073885,
    "tokens_per_second": 79.72335994100472,
    "output_tokens": 16,
    "prompt_tokens": 32,
    "prompt_tokens_per_second": 604.9606775559589,
    "load_seconds": 0.0042356,
    "resource_samples": 2,
    "resource_errors": [],
    "system_cpu_mean_pct": 47.8,
    "process_cpu_mean_pct": 18.1,
    "ollama_cpu_mean_pct": 12.172245255422451,
    "system_ram_peak_mib": 11617.52734375,
    "process_ram_peak_mib": 82.1640625,
    "ollama_ram_peak_mib": 96.375,
    "gpu_peak_mib": 2007.0078125
  },
  {
    "model": "llama3.2:1b",
    "prompt": "Summarize the concept of machine learning in 3 sentences.",
    "category": "summarization",
    "schema": null,
    "expected": null,
    "temperature": 0,
    "repetition": 1,
    "success": true,
    "response": "Machine learning is a subfield of artificial intelligence that enables computers to learn from data without being explicitly programmed, allowing them to improve their performance on a task over time through experience and iteration. This is achieved through algorithms that analyze patterns and relationships in",
    "error": null,
    "schema_valid": null,
    "latency": 0.6527413999992859,
    "ttft": 0.026917400000456837,
    "tokens_per_second": 76.6959389500326,
    "output_tokens": 48,
    "prompt_tokens": 38,
    "prompt_tokens_per_second": 1060.4453870625662,
    "load_seconds": 0.0048236,
    "resource_samples": 3,
    "resource_errors": [],
    "system_cpu_mean_pct": 41.25,
    "process_cpu_mean_pct": 6.1,
    "ollama_cpu_mean_pct": 12.256942861878795,
    "system_ram_peak_mib": 11634.7265625,
    "process_ram_peak_mib": 82.8515625,
    "ollama_ram_peak_mib": 96.45703125,
    "gpu_peak_mib": 2007.0078125
  }
]
````

## Detailed statistics

```json
[
  {
    "model": "llama3.2:1b",
    "trials": 5,
    "successful": 5,
    "success_rate": 1.0,
    "failure_rate": 0.0,
    "accuracy": null,
    "schema_compliance": null,
    "first_pass_compliance": null,
    "first_pass_raw_compliance": null,
    "exact_match_consistency": null,
    "latency_mean": 0.5700083800005814,
    "latency_median": 0.6527413999992859,
    "latency_std": 0.19075478398800885,
    "latency_p95": 0.6597082000007504,
    "latency_n": 5,
    "ttft_mean": 0.029388120000658092,
    "ttft_median": 0.028229200001078425,
    "ttft_std": 0.003978772334298824,
    "ttft_p95": 0.0363761999997223,
    "ttft_n": 5,
    "tokens_per_second_mean": 77.31764028652921,
    "tokens_per_second_median": 76.88204852218287,
    "tokens_per_second_std": 1.373742261578354,
    "tokens_per_second_p95": 79.72335994100472,
    "tokens_per_second_n": 5,
    "prompt_tokens_per_second_mean": 1058.036986295978,
    "prompt_tokens_per_second_median": 1060.4453870625662,
    "prompt_tokens_per_second_std": 351.3128852005839,
    "prompt_tokens_per_second_p95": 1551.6349635078443,
    "prompt_tokens_per_second_n": 5,
    "output_tokens_mean": 41.6,
    "output_tokens_median": 48,
    "output_tokens_std": 14.310835055998654,
    "output_tokens_p95": 48,
    "output_tokens_n": 5,
    "load_seconds_mean": 0.00468244,
    "load_seconds_median": 0.0047221,
    "load_seconds_std": 0.0005125862103100317,
    "load_seconds_p95": 0.0054457,
    "load_seconds_n": 5,
    "system_cpu_mean_pct_mean": 40.92,
    "system_cpu_mean_pct_median": 41.25,
    "system_cpu_mean_pct_std": 9.003027268646921,
    "system_cpu_mean_pct_p95": 51.650000000000006,
    "system_cpu_mean_pct_n": 5,
    "system_ram_peak_mib_mean": 11584.2734375,
    "system_ram_peak_mib_median": 11591.5859375,
    "system_ram_peak_mib_std": 44.29190208872506,
    "system_ram_peak_mib_p95": 11634.7265625,
    "system_ram_peak_mib_n": 5,
    "process_cpu_mean_pct_mean": 7.2299999999999995,
    "process_cpu_mean_pct_median": 6.1,
    "process_cpu_mean_pct_std": 6.927625855948054,
    "process_cpu_mean_pct_p95": 18.1,
    "process_cpu_mean_pct_n": 5,
    "process_ram_peak_mib_mean": 81.9328125,
    "process_ram_peak_mib_median": 81.80859375,
    "process_ram_peak_mib_std": 0.6019897529008748,
    "process_ram_peak_mib_p95": 82.8515625,
    "process_ram_peak_mib_n": 5,
    "ollama_ram_peak_mib_mean": 96.24609375,
    "ollama_ram_peak_mib_median": 96.23046875,
    "ollama_ram_peak_mib_std": 0.17983604593620475,
    "ollama_ram_peak_mib_p95": 96.45703125,
    "ollama_ram_peak_mib_n": 5,
    "ollama_cpu_mean_pct_mean": 11.025501551784357,
    "ollama_cpu_mean_pct_median": 12.172245255422451,
    "ollama_cpu_mean_pct_std": 3.477717282885329,
    "ollama_cpu_mean_pct_p95": 15.337776224202756,
    "ollama_cpu_mean_pct_n": 5,
    "gpu_peak_mib_mean": 2007.0078125,
    "gpu_peak_mib_median": 2007.0078125,
    "gpu_peak_mib_std": 0.0,
    "gpu_peak_mib_p95": 2007.0078125,
    "gpu_peak_mib_n": 5
  }
]
```

## Temperature groups

```json
[]
```
