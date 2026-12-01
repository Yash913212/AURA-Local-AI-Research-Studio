# Quantization report

2026-11-21T07:34:29.127312+00:00

Status **pending**. 0 measured trials.

Requires locally installed variants of the same identified checkpoint, parameter count, template and runtime parameters with different quantizations.

| Model | Trials | Success | Mean latency (s) | P95 latency (s) | Mean tokens/s |
|---|---:|---:|---:|---:|---:|

## Settings

```json
{
  "kind": "quantization",
  "models": [],
  "count": 5,
  "repetitions": 1,
  "warmups": 1,
  "temperature": 0,
  "max_tokens": 128,
  "context_window": 2048,
  "num_gpu": null,
  "start_mode": "warm",
  "custom_prompts": [],
  "schema_name": null
}
```

## Hardware

```json
{
  "os": "Windows-11-10.0.26300-SP0",
  "cpu": "Intel64 Family 6 Model 141 Stepping 1, GenuineIntel",
  "logical_cpus": 12,
  "ram_total_mib": 16121.296875,
  "gpu_name": null,
  "gpu_total_mib": null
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
  },
  {
    "tag": "llama3.2:3b",
    "digest": "a80c4f17acd55265feec403c7aef86be0c25983ab279d83f3bcd3abbcb5b8b72",
    "parameter_count": "3.2B",
    "quantization": "Q4_K_M",
    "size_gib": 1.8807064639404416,
    "kind": "chat"
  },
  {
    "tag": "mistral:latest",
    "digest": "6577803aa9a036369e481d648a2baebb381ebc6e897f2bb9a766a2aa7bfbc1cf",
    "parameter_count": "7.2B",
    "quantization": "Q4_K_M",
    "size_gib": 4.072510063648224,
    "kind": "chat"
  },
  {
    "tag": "qwen3:4b",
    "digest": "359d7dd4bcdab3d86b87d73ac27966f4dbb9f5efdfcc75d34a8764a09474fae7",
    "parameter_count": "4.0B",
    "quantization": "Q4_K_M",
    "size_gib": 2.325786213390529,
    "kind": "chat"
  }
]
```

## Trial records

```json
[]
```

## Detailed statistics

```json
[]
```

## Temperature groups

```json
[]
```
