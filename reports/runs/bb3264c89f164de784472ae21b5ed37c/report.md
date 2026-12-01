# Reliability report

2026-11-21T07:35:19.498295+00:00

Status **complete**. 5 measured trials.

Measured sequentially on this host. Sample sizes and failures appear alongside each group's statistics.

| Model | Trials | Success | Mean latency (s) | P95 latency (s) | Mean tokens/s |
|---|---:|---:|---:|---:|---:|
| llama3.2:1b | 5 | 100.0% | 0.803 | 1.404 | 73.251 |

## Settings

```json
{
  "kind": "reliability",
  "models": [
    "llama3.2:1b"
  ],
  "count": 5,
  "repetitions": 1,
  "warmups": 1,
  "temperature": 0,
  "max_tokens": 128,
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

```json
[
  {
    "model": "llama3.2:1b",
    "prompt": "What is the current typical weather in Hyderabad, India during summer?",
    "category": "structured",
    "schema": "WeatherInfo",
    "expected": null,
    "temperature": 0,
    "repetition": 1,
    "success": true,
    "response": "{ \"task\": \"weather\", \"location\": \"Hyderabad, India\", \"temperature\": \"35\\u00b0C\", \"conditions\": \"sunny\", \"humidity\": \"60%\" }",
    "error": null,
    "schema_valid": true,
    "latency": 0.64475130000028,
    "ttft": 0.07079599999997299,
    "tokens_per_second": 73.1994248616618,
    "output_tokens": 42,
    "attempts": 1,
    "evidence": [
      {
        "response": "{ \"task\": \"weather\", \"location\": \"Hyderabad, India\", \"temperature\": \"35\\u00b0C\", \"conditions\": \"sunny\", \"humidity\": \"60%\" }",
        "valid": true,
        "extracted": false,
        "errors": [],
        "latency": 0.64475130000028,
        "ttft": 0.07079599999997299,
        "tokens_per_second": 73.1994248616618,
        "output_tokens": 42,
        "prompt_tokens": 246,
        "prompt_tokens_per_second": 3795.596450870851,
        "load_seconds": 0.0045996
      }
    ],
    "first_valid": true,
    "first_raw_valid": true,
    "validation_errors": [],
    "prompt_tokens": 246,
    "load_seconds": 0.0045996,
    "prompt_tokens_per_second": 3795.596450870851,
    "all_attempts_latency": 0.64475130000028,
    "all_attempts_tokens": 42,
    "resource_samples": 3,
    "resource_errors": [],
    "system_cpu_mean_pct": 39.75,
    "process_cpu_mean_pct": 3.0,
    "ollama_cpu_mean_pct": 6.03977243298343,
    "system_ram_peak_mib": 11539.015625,
    "process_ram_peak_mib": 88.76171875,
    "ollama_ram_peak_mib": 97.11328125,
    "gpu_peak_mib": 2009.0078125
  },
  {
    "model": "llama3.2:1b",
    "prompt": "Write a review of the movie Inception by Christopher Nolan.",
    "category": "structured",
    "schema": "MovieReview",
    "expected": null,
    "temperature": 0,
    "repetition": 1,
    "success": true,
    "response": "{\n  \"title\": \"Inception\",\n  \"rating\": 9.5,\n  \"genre\": \"Science Fiction, Thriller\",\n  \"summary\": \"In a world where dreams are a shared experience, a team of thieves must plant an idea in someone's mind instead of stealing one. As they delve deeper into the world of dreams within dreams, they must confront their own personal demons and the true nature of reality.\",\n  \"recommendation\": \"watch\"\n}",
    "error": null,
    "schema_valid": true,
    "latency": 1.4035368000004382,
    "ttft": 0.07792599999993399,
    "tokens_per_second": 73.16480787826583,
    "output_tokens": 97,
    "attempts": 1,
    "evidence": [
      {
        "response": "{\n  \"title\": \"Inception\",\n  \"rating\": 9.5,\n  \"genre\": \"Science Fiction, Thriller\",\n  \"summary\": \"In a world where dreams are a shared experience, a team of thieves must plant an idea in someone's mind instead of stealing one. As they delve deeper into the world of dreams within dreams, they must confront their own personal demons and the true nature of reality.\",\n  \"recommendation\": \"watch\"\n}",
        "valid": true,
        "extracted": false,
        "errors": [],
        "latency": 1.4035368000004382,
        "ttft": 0.07792599999993399,
        "tokens_per_second": 73.16480787826583,
        "output_tokens": 97,
        "prompt_tokens": 252,
        "prompt_tokens_per_second": 4042.305775513594,
        "load_seconds": 0.0043036
      }
    ],
    "first_valid": true,
    "first_raw_valid": true,
    "validation_errors": [],
    "prompt_tokens": 252,
    "load_seconds": 0.0043036,
    "prompt_tokens_per_second": 4042.305775513594,
    "all_attempts_latency": 1.4035368000004382,
    "all_attempts_tokens": 97,
    "resource_samples": 6,
    "resource_errors": [],
    "system_cpu_mean_pct": 31.54,
    "process_cpu_mean_pct": 4.9,
    "ollama_cpu_mean_pct": 7.336617892445501,
    "system_ram_peak_mib": 11553.60546875,
    "process_ram_peak_mib": 89.51953125,
    "ollama_ram_peak_mib": 97.09765625,
    "gpu_peak_mib": 2009.0078125
  },
  {
    "model": "llama3.2:1b",
    "prompt": "Analyze this code: def add(a, b): return a + b",
    "category": "structured",
    "schema": "CodeAnalysis",
    "expected": null,
    "temperature": 0,
    "repetition": 1,
    "success": true,
    "response": "{\n  \"language\": \"Python\",\n  \"complexity\": \"simple\",\n  \"bugs\": [],\n  \"suggestions\": []\n}",
    "error": null,
    "schema_valid": true,
    "latency": 0.5077197999999044,
    "ttft": 0.07773819999965781,
    "tokens_per_second": 67.4426446819149,
    "output_tokens": 29,
    "attempts": 1,
    "evidence": [
      {
        "response": "{\n  \"language\": \"Python\",\n  \"complexity\": \"simple\",\n  \"bugs\": [],\n  \"suggestions\": []\n}",
        "valid": true,
        "extracted": false,
        "errors": [],
        "latency": 0.5077197999999044,
        "ttft": 0.07773819999965781,
        "tokens_per_second": 67.4426446819149,
        "output_tokens": 29,
        "prompt_tokens": 227,
        "prompt_tokens_per_second": 3743.7282902354304,
        "load_seconds": 0.0042763
      }
    ],
    "first_valid": true,
    "first_raw_valid": true,
    "validation_errors": [],
    "prompt_tokens": 227,
    "load_seconds": 0.0042763,
    "prompt_tokens_per_second": 3743.7282902354304,
    "all_attempts_latency": 0.5077197999999044,
    "all_attempts_tokens": 29,
    "resource_samples": 3,
    "resource_errors": [],
    "system_cpu_mean_pct": 25.049999999999997,
    "process_cpu_mean_pct": 6.05,
    "ollama_cpu_mean_pct": 12.021075541969486,
    "system_ram_peak_mib": 11538.3125,
    "process_ram_peak_mib": 90.1953125,
    "ollama_ram_peak_mib": 97.09765625,
    "gpu_peak_mib": 2009.0078125
  },
  {
    "model": "llama3.2:1b",
    "prompt": "Extract the task: 'John needs to finish the report by Friday, it is high priority.'",
    "category": "structured",
    "schema": "TaskExtraction",
    "expected": null,
    "temperature": 0,
    "repetition": 1,
    "success": true,
    "response": "{\n  \"task_name\": \"John needs to finish the report by Friday, it is high priority.\",\n  \"priority\": \"high\",\n  \"deadline\": \"Friday\",\n  \"assignee\": \"unassigned\"\n}",
    "error": null,
    "schema_valid": true,
    "latency": 0.6882273999999597,
    "ttft": 0.08611949999976787,
    "tokens_per_second": 76.43532242412964,
    "output_tokens": 46,
    "attempts": 1,
    "evidence": [
      {
        "response": "{\n  \"task_name\": \"John needs to finish the report by Friday, it is high priority.\",\n  \"priority\": \"high\",\n  \"deadline\": \"Friday\",\n  \"assignee\": \"unassigned\"\n}",
        "valid": true,
        "extracted": false,
        "errors": [],
        "latency": 0.6882273999999597,
        "ttft": 0.08611949999976787,
        "tokens_per_second": 76.43532242412964,
        "output_tokens": 46,
        "prompt_tokens": 229,
        "prompt_tokens_per_second": 3711.629140076126,
        "load_seconds": 0.0036887
      }
    ],
    "first_valid": true,
    "first_raw_valid": true,
    "validation_errors": [],
    "prompt_tokens": 229,
    "load_seconds": 0.0036887,
    "prompt_tokens_per_second": 3711.629140076126,
    "all_attempts_latency": 0.6882273999999597,
    "all_attempts_tokens": 46,
    "resource_samples": 3,
    "resource_errors": [],
    "system_cpu_mean_pct": 24.2,
    "process_cpu_mean_pct": 6.0,
    "ollama_cpu_mean_pct": 6.073433151436377,
    "system_ram_peak_mib": 11550.078125,
    "process_ram_peak_mib": 90.71875,
    "ollama_ram_peak_mib": 96.85546875,
    "gpu_peak_mib": 2009.0078125
  },
  {
    "model": "llama3.2:1b",
    "prompt": "Analyze the sentiment: 'This product is amazing! Best purchase I ever made.'",
    "category": "structured",
    "schema": "SentimentResult",
    "expected": null,
    "temperature": 0,
    "repetition": 1,
    "success": true,
    "response": "{\n\n  \"text\": \"This product is amazing! Best purchase I ever made.\",\n  \"sentiment\": \"positive\",\n  \"confidence\": 1.0,\n  \"keywords\": [\"amazing\", \"best\", \"purchase\", \"ever\"]\n}",
    "error": null,
    "schema_valid": true,
    "latency": 0.7716573999987304,
    "ttft": 0.0744699999995646,
    "tokens_per_second": 76.01378000751532,
    "output_tokens": 53,
    "attempts": 1,
    "evidence": [
      {
        "response": "{\n\n  \"text\": \"This product is amazing! Best purchase I ever made.\",\n  \"sentiment\": \"positive\",\n  \"confidence\": 1.0,\n  \"keywords\": [\"amazing\", \"best\", \"purchase\", \"ever\"]\n}",
        "valid": true,
        "extracted": false,
        "errors": [],
        "latency": 0.7716573999987304,
        "ttft": 0.0744699999995646,
        "tokens_per_second": 76.01378000751532,
        "output_tokens": 53,
        "prompt_tokens": 244,
        "prompt_tokens_per_second": 4031.333588077952,
        "load_seconds": 0.00364
      }
    ],
    "first_valid": true,
    "first_raw_valid": true,
    "validation_errors": [],
    "prompt_tokens": 244,
    "load_seconds": 0.00364,
    "prompt_tokens_per_second": 4031.333588077952,
    "all_attempts_latency": 0.7716573999987304,
    "all_attempts_tokens": 53,
    "resource_samples": 4,
    "resource_errors": [],
    "system_cpu_mean_pct": 23.4,
    "process_cpu_mean_pct": 0.0,
    "ollama_cpu_mean_pct": 7.9818134585127565,
    "system_ram_peak_mib": 11558.82421875,
    "process_ram_peak_mib": 91.109375,
    "ollama_ram_peak_mib": 96.89453125,
    "gpu_peak_mib": 2009.0078125
  }
]
```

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
    "schema_compliance": 1,
    "first_pass_compliance": 1,
    "first_pass_raw_compliance": 1,
    "exact_match_consistency": null,
    "latency_mean": 0.8031785399998626,
    "latency_median": 0.6882273999999597,
    "latency_std": 0.34893854925381035,
    "latency_p95": 1.4035368000004382,
    "latency_n": 5,
    "ttft_mean": 0.07740993999977945,
    "ttft_median": 0.07773819999965781,
    "ttft_std": 0.005670492868141645,
    "ttft_p95": 0.08611949999976787,
    "ttft_n": 5,
    "tokens_per_second_mean": 73.2511959706975,
    "tokens_per_second_median": 73.1994248616618,
    "tokens_per_second_std": 3.588869705652107,
    "tokens_per_second_p95": 76.43532242412964,
    "tokens_per_second_n": 5,
    "prompt_tokens_per_second_mean": 3864.9186489547906,
    "prompt_tokens_per_second_median": 3795.596450870851,
    "prompt_tokens_per_second_std": 159.8049344968208,
    "prompt_tokens_per_second_p95": 4042.305775513594,
    "prompt_tokens_per_second_n": 5,
    "output_tokens_mean": 53.4,
    "output_tokens_median": 46,
    "output_tokens_std": 25.89015256810975,
    "output_tokens_p95": 97,
    "output_tokens_n": 5,
    "load_seconds_mean": 0.00410164,
    "load_seconds_median": 0.0042763,
    "load_seconds_std": 0.0004191923937764138,
    "load_seconds_p95": 0.0045996,
    "load_seconds_n": 5,
    "system_cpu_mean_pct_mean": 28.788,
    "system_cpu_mean_pct_median": 25.049999999999997,
    "system_cpu_mean_pct_std": 6.924447270360286,
    "system_cpu_mean_pct_p95": 39.75,
    "system_cpu_mean_pct_n": 5,
    "system_ram_peak_mib_mean": 11547.9671875,
    "system_ram_peak_mib_median": 11550.078125,
    "system_ram_peak_mib_std": 9.047995110251591,
    "system_ram_peak_mib_p95": 11558.82421875,
    "system_ram_peak_mib_n": 5,
    "process_cpu_mean_pct_mean": 3.99,
    "process_cpu_mean_pct_median": 4.9,
    "process_cpu_mean_pct_std": 2.550098037331114,
    "process_cpu_mean_pct_p95": 6.05,
    "process_cpu_mean_pct_n": 5,
    "process_ram_peak_mib_mean": 90.0609375,
    "process_ram_peak_mib_median": 90.1953125,
    "process_ram_peak_mib_std": 0.9395590994022309,
    "process_ram_peak_mib_p95": 91.109375,
    "process_ram_peak_mib_n": 5,
    "ollama_ram_peak_mib_mean": 97.01171875,
    "ollama_ram_peak_mib_median": 97.09765625,
    "ollama_ram_peak_mib_std": 0.12573028858930532,
    "ollama_ram_peak_mib_p95": 97.11328125,
    "ollama_ram_peak_mib_n": 5,
    "ollama_cpu_mean_pct_mean": 7.89054249546951,
    "ollama_cpu_mean_pct_median": 7.336617892445501,
    "ollama_cpu_mean_pct_std": 2.454776074060818,
    "ollama_cpu_mean_pct_p95": 12.021075541969486,
    "ollama_cpu_mean_pct_n": 5,
    "gpu_peak_mib_mean": 2009.0078125,
    "gpu_peak_mib_median": 2009.0078125,
    "gpu_peak_mib_std": 0.0,
    "gpu_peak_mib_p95": 2009.0078125,
    "gpu_peak_mib_n": 5
  }
]
```

## Temperature groups

```json
[]
```
