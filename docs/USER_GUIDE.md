# User guide

## Start a session

Run the local dashboard and open its loopback URL as described in [Installation](INSTALLATION.md). Overview shows the connection to Ollama, exact installed tags, current hardware measurements, recent conversations and reports. Expand a model row for its details. A dash means the source supplied no measurement. Resource charts acquire new points while the page is visible.

In AI Playground, choose an installed conversational model, enter a prompt and send it. Use Stop during generation, or regenerate the last complete response. Completed conversations save automatically and can be reopened. Clear removes the turns. Rename keeps the same conversation ID. The equivalent terminal workflow and slash commands are in [Chat and CLI](CHAT.md).

Settings controls dashboard defaults, context size, maximum generated tokens, bounded conversation history, system instructions, logging and low-effects mode. GPU layers can be left blank for automatic placement, set to zero for CPU, or set to a positive count for partial or full offload. The effective placement depends on model size and available memory. Shorter context and output limits help on a 4 GB GPU.

## Research workspaces

| Workspace | How to use it | What to inspect |
|---|---|---|
| Benchmark Lab | Select tags, prompt count or custom prompts, repetitions, temperature, warm-ups and output limit. Run once and follow trial progress. | TTFT, throughput, latency distribution, failure counts, sampled memory and CPU. |
| Model Arena | Select two or more chat models and run the same scored tasks. | Exact answer-key scores, compliance on structured tasks, repeated-output agreement and individual outputs. |
| Temperature Lab | Select a model and repeat a prompt across five temperatures. | Compare responses for the same task. Examine exact matches and the settings used. |
| Reliability Center | Select a schema and model. Run validation. | Inspect per-attempt output, errors, initial validity and results after correction. |
| Quantization Studio | Select local candidate variants. | Read the matching requirements when the report is pending. |
| Reports | Select a completed experiment and export JSON, CSV or Markdown. | JSON preserves all settings, hardware, raw responses and per-attempt evidence. |

A CLI example for a user-created UTF-8 dataset is `python main.py benchmark --models llama3.2:1b --dataset prompts.json`. The file contains a JSON array such as `["Name two uses of SQLite.", "Return the number of bits in a byte."]`. Use a tag printed by `python main.py models`. Consult [Benchmark methodology](BENCHMARK_METHODOLOGY.md) and [Model comparison](MODEL_COMPARISON.md) before interpreting a small run.

## Local documents

Install the document extra to read PDFs. Document Intelligence also accepts UTF-8 text. Upload a document of at most 8 MiB, wait for local indexing, select the documents to search, then ask a question using an installed conversational model. The indexer requires the installed tag `nomic-embed-text:latest`. TXT passages use page 1. PDF citations retain the physical one-based page number. Consult the retrieved passages to check the generated answer. Deleting a document cascades to its vectors and text.

Text extraction currently covers searchable PDFs. Image-only scans need local OCR before ingestion. Limits of 250 PDF pages and 600,000 extracted characters bound work per upload.

## Back up or move a workspace

Close the web server and CLI before copying the data database and reports directory. Set the same `OFFLINE_AGENT_DATA` path for both interfaces when moving to a new local workspace. Use the report exports for sharing individual experiments. A report includes submitted prompts and generated replies.
