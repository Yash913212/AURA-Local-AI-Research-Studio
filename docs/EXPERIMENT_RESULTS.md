# Local experiment results

Recorded on 21 November 2026 with Ollama 0.40.16, Windows 11, 12 logical CPU cores, 15.74 GiB system memory and a 4 GiB NVIDIA GeForce RTX 2050. Report timestamps are UTC. All requests used installed local model tags. The linked run directories contain JSON, CSV and Markdown exports, including prompts, outputs, settings, manifest digests and per-trial evidence.

## First-token and generation timings

The warm benchmark used five prompts across five categories, one warm-up, a 2,048-token context, temperature 0 and a 48-token output ceiling. All five requests succeeded on llama3.2:1b. Average visible first-chunk time was **29.4 ms**, mean server generation speed was **77.3 tokens/s**, mean client latency was **0.570 s** and nearest-rank P95 latency was **0.660 s**. Mean output length was 41.6 tokens. Sampled device-wide GPU memory peaked at 2,007 MiB. On a separate cold trial, eviction was confirmed before the request. First-chunk time was 1.662 s, server load time was 1.579 s, and total latency was 2.290 s. One cold observation cannot characterize a cold-start distribution. [Warm report](../reports/runs/6bbcb96d17eb4b678aacecb454d51227/report.json) · [Cold report](../reports/runs/c5d7d8245cb9404a95076789227548bf/report.json)

## Structured output

At temperature 0, llama3.2:1b produced valid, directly parseable JSON on the first attempt for all five prompts. The sample contained one weather record, movie review, code analysis, task extraction and sentiment record. There were zero corrective attempts. This run measures schema conformance. Field values can satisfy a schema and still contain factual errors. The deterministic test suite separately exercises a failed first attempt and corrective generation. [Reliability report](../reports/runs/bb3264c89f164de784472ae21b5ed37c/report.json)

## Temperature and repeatability

Llama3.2:1b completed all 20 trials. Each cell below describes one pair of outputs for the same prompt and temperature. All ten task-extraction outputs passed schema validation. The open-text photosynthesis question had no schema. The small number of repeats supports inspection of these individual responses only. [Temperature report with complete responses](../reports/runs/1f68f7ac65f64bc69e6f0e1babfa2cb5/report.json)

| Temperature | Task extraction, exact match | Photosynthesis, exact match |
|---:|:---:|:---:|
| 0.0 | Yes | Yes |
| 0.3 | Yes | No |
| 0.5 | Yes | No |
| 0.7 | Yes | No |
| 1.0 | No | No |

## Quantization

The inventory contains Llama 1.2B at Q8_0 and three distinct checkpoints at Q4_K_M (Llama 3.2B, Qwen 4.0B and Mistral 7.2B). The same-checkpoint, different-quantization requirement yielded zero eligible pairs. The Q4/Q5 experiment is pending. The inventory-only report has null GPU hardware metadata. Subsequent timed reports include NVML device measurements. [Quantization inventory](../reports/runs/fe42836da381479c95c0485124416efe/report.json)

## Conversation recall

Live tests established that SQLite preserved the user/assistant ordering and that the next request used the previous turn. A 3B run recalled the favorite animal, while earlier cabinet-code prompts produced incorrect answers on 1B and 3B models. A separate 1B trial recalled a color but answered “PINECONF” for the identifier “PINE42”. These observations concern the particular prompts and completions. They do not establish a general memory-accuracy rate. The integration suite also verified a local TXT question against a retrieved passage. [Live memory and retrieval test](../tests/test_live_inference.py) · [Streaming and cancellation check](../tests/test_live_chat.py)
## CPU and GPU placement

The same small prompt (“Return only the word READY.”) ran on llama3.2:1b after an Ollama eviction before each mode. Temperature was 0 and the output limit was 12. The client read model size and VRAM allocation from Ollama's process endpoint while the model was resident. Each run emitted READY and reported two output tokens.

| GPU layer setting | Model allocation, bytes | VRAM allocation, bytes | Placement observed |
|---|---:|---:|---|
| 0 | 1,454,291,025 | 0 | CPU |
| 4 | 1,751,205,804 | 557,936,803 | Mixed CPU/GPU |
| Automatic | 1,449,572,433 | 1,449,572,433 | GPU |

These byte values describe Ollama's model allocation. Device-wide NVML samples include other GPU consumers and appear separately in timed trial reports. Placement can change with available memory, model and context size.

## Four-model comparison

The original 32-trial run revealed inconsistent treatment of empty visible completions. Two Qwen schema calls returned final token metadata and empty response text. The original structured path classified them as delivered, while the ordinary-text path classified empty responses as failures. The implementation was corrected and covered by two regression tests. The original report is retained verbatim as a superseded record. [Superseded comparison](../reports/runs/7c0fb998b5b14e838cc38ed90fc844b8/report.json)

A fresh run used the corrected implementation. All four models received the same four prompts, repeated twice in rotating model order at temperature 0, a 2,048-token context and a 96-token output ceiling. The first three tasks scored instruction following, arithmetic and Python code reading against exact answer keys. The fourth tested schema validity. A delivered answer is a completed call with visible text. [Corrected comparison with all 32 trial records](../reports/runs/48f36c68a25243fcb68dc2543e4b6a38/report.json)

| Model | Delivered / attempted | Exact key matches | Schema valid | Mean TTFT (ms) | Mean latency (s) | Mean tokens/s | Mean sampled peak device VRAM (MiB) |
|---|---:|---:|---:|---:|---:|---:|---:|
| llama3.2:1b | 8/8 | 2/6 | 2/2 | 44.9 | 0.331 | 109.5 | 1597 |
| llama3.2:3b | 8/8 | 2/6 | 2/2 | 71.6 | 0.355 | 70.3 | 2431 |
| qwen3:4b | 2/8 | 2/6 | 0/2 | 2574.0 | 2.619 | 26.1 | 2449 |
| mistral:latest | 8/8 | 0/6 | 2/2 | 460.7 | 6.337 | 11.8 | 2452 |

All six failures occurred on Qwen. Each reached the output ceiling with no visible answer. The installed tag advertises thinking as required. Its successful timing means therefore represent only two instruction-following responses. Some short Llama trials finished inside one sampling interval and have unavailable interval CPU readings. Device-wide VRAM readings exist for all 32 trials. The table averages peak measurements and timings across delivered responses for each model. Failed trials retain their raw counters and samples.

The exact-match rubric penalizes extra prose even when the numeric result is correct. For example, an arithmetic explanation containing the expected number can still fail the instruction to return only an integer. Schema validity checks structure and types. Each prompt has only two repetitions, laptop power and background load were uncontrolled, and different tokenizers affect tokens/s. The pilot does not establish relative overall quality.

A separate browser-triggered job completed one additional Llama request and published all three export formats. [Browser job report](../reports/runs/53060ae3f3544b00b959a55f5479a9ae/report.json)
