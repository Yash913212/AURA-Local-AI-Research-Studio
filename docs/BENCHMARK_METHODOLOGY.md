# Benchmark methodology

Both interfaces call `experiments.lab.run_lab`. A run captures the exact model tag, manifest digest, parameter size, quantization, disk size, Ollama version, OS, CPU, memory, available NVIDIA device metadata, UTC time and settings. Each experiment takes the shared inference lock. Repeat rounds rotate the first model. Models run sequentially and the runner confirms unloads through Ollama's process list before changing models.

## Experimental controls

Choose 5, 10, 30 or 50 prompts, or a smaller explicit sample. Presets rotate through the existing QA, reasoning, coding, creative and summarization categories. A custom dataset is a list of nonempty prompt strings and takes precedence over the preset count. Models receive the same prompts, temperatures, context limit and output limit. Increase repetitions for distribution estimates. Keep other workloads and laptop power settings stable when comparing runs.

Warm runs issue the configured number of single-output-token warm-ups for each model block before measurement. Setting warm-ups to zero leaves initial residency uncontrolled. Cold runs request model eviction before **every** trial and confirm the tag has disappeared from `/api/ps`. The operating system may retain file pages. Results therefore describe Ollama model residency. They do not measure disk-cold boot time.

## Timings and counts

- **Time to first token (seconds)** is the client monotonic time from starting the streamed chat call to receiving the first nonempty visible content chunk. A chunk can contain multiple tokens. Connection setup, loading, prompt evaluation and transport contribute. Capability checks, chat history reads and resource sampler startup occur outside this timer.
- **Latency (seconds)** ends at the terminal stream frame. **Load time** comes from the server's nanosecond load duration.
- **Output tokens per second** divides the server's evaluation token count by its evaluation duration. **Prompt tokens per second** uses reported prompt evaluation count minus any explicitly reported cached prompt tokens, divided by prompt evaluation time. Missing durations yield null.
- **Output and prompt token counts** come from Ollama. Received chunks and word counts are never substituted for tokens. See the [Ollama chat reference](https://docs.ollama.com/api/chat).

## Resource measurement

A background thread samples every 250 ms plus the cost of each reading. CPU percentages measure intervals between readings. A very short run may finish before two samples and therefore have unavailable CPU readings. System CPU reports a percentage of whole-host capacity. Process CPU uses 100% per logical core. Ollama CPU aggregates visible processes named with the Ollama prefix and skips intervals whose membership changed. RSS sums can double-count shared pages. Separate peak readings track host memory in use (total minus available), Python client RSS and combined Ollama RSS. All memory fields use MiB. NVIDIA GPU 0 memory is device-wide and includes other applications. Driver or permission limitations produce nulls. The sampling interval may miss short peaks.

## Statistics and exports

Mean, median, sample standard deviation (at least two observations), nearest-rank P95 and valid sample count are calculated per metric from successful requests. Nulls are excluded. Success rate uses **all attempted trials**, including warm-up/preparation failures. Validation and answer-key correctness are separate fields. A successful trial requires a completed stream and a nonempty visible response. A successful stream may contain an incorrect answer or invalid JSON. Empty visible completions count as failures even when Ollama reports generated tokens. The trial retains the available timings and token count. Failed trials remain in every export. Retry evidence includes the first and corrective outputs. Throughput and latency statistics for a structured sample describe its first attempt. Totals across attempts are recorded separately.

The Reports page and CLI read the same local bundles. Each report ID maps to JSON with settings, inventory, readouts and full outputs, a spreadsheet-safe CSV of flat trial records, and a Markdown report with detailed evidence. IDs and export extensions are validated. A newly published bundle becomes visible only after all formats exist. Reports preserve the user's custom prompt text and model replies locally.

## Interpreting a result

Compare cohorts with the same settings, start mode, and prompt suite. Short capped responses, different tokenizers, cache reuse, thermal throttling and background applications affect results. A small smoke run verifies instrumentation and integration. More repetitions and independent prompt datasets are necessary to generalize to other sessions, models or hardware.


