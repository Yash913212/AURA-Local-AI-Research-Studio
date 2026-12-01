# AURA — Local AI Research Studio

## Architecture

## Request flow

```text
Typer CLI ──────────────────┐
                           ├─ ChatService ── model client ── loopback Ollama API
React dashboard ── FastAPI ─┤      │
                           │      └─ SQLite turns and conversation revisions
                           ├─ run_lab ── resource sampler / validators / answer keys
                           │       └─ local JSON, CSV, Markdown and report index
                           └─ DocumentLibrary ── Ollama embeddings ── SQLite passages
```

The CLI and web server are independent entry points. They share the inference transport, installed-model registry, conversation schema and experiment runner. The browser talks to its own FastAPI origin. Vite proxies API calls during development. Local fonts, JavaScript and Three.js assets ship with the frontend build.

## Modules

| Directory | Responsibility |
|---|---|
| `models/` | Discover exact local tags through tags/show/ps. Cache metadata by digest. Classify conversational and embedding capabilities. Validate inference options. Read streamed chat and terminal metadata. |
| `persistence/` | Store conversations and atomic user/assistant pairs. Detect concurrent changes with a revision check. Build bounded history from complete turns. |
| `benchmark/`, `experiments/` | Select prompts, rotate models, control residency, sample resources, score trials, publish complete report bundles. |
| `structured/`, `prompts/` | Strict Pydantic schemas, answer extraction, validation evidence and corrective prompting. Built-in benchmark and reliability datasets. |
| `service/` | Loopback API, NDJSON streaming, bounded background job status, local settings, document extraction, vector search and citations. |
| `frontend/src/` | React workspaces, shared API adapter and NDJSON parser, Recharts results views and a lazy-loaded Three.js overview. |

## Generation and persistence

One worker owns each streamed request from start to finish. A bounded queue delivers its events to the browser. The stop endpoint or a browser disconnect signals the worker, which can interrupt its socket while waiting for a response. The service saves a turn after the terminal event. Regeneration replaces the last answer in one transaction. An interrupted regeneration leaves the previous complete answer available.

Inference uses a process lock and a separate SQLite transaction shared by CLI and API processes using the same data directory. A benchmark holds that lease for the entire run. Document ingestion and question answering each hold it across their stages. Acquisition fails promptly when busy. Ollama controls physical placement according to the selected GPU layer setting and available resources.

## Local data

By default, `data/agent.sqlite3` holds chat turns, settings, document metadata, passage text and normalized embedding vectors. `data/assistant.log` holds diagnostics. Each completed experiment publishes a directory under `reports/runs/<id>/`. Set `OFFLINE_AGENT_DATA` before launching either interface to select an alternate root for both data and reports. Job progress is process-local. Completed reports survive server restarts.

Uploaded files are processed locally. An index entry records the embedding digest. Query vectors search passages from that digest using exact cosine similarity. Results expose file name, page number, chunk index and source text. Original upload bytes are discarded. This approach fits a personal collection and performs a linear scan per question.

## Browser and network boundaries

Launch one server worker bound to 127.0.0.1. Host validation, explicit local origins, request size limits, typed inputs, parameterized SQLite statements, validated report IDs and content security headers restrict the interface. Model-produced HTML is skipped and remote Markdown images are suppressed. The app never executes generated code. Chat and document text reside in ordinary local storage accessible to the operating-system account. Protect backups accordingly.
