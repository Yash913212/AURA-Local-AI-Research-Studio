# AURA — Local AI Research Studio

AURA is a local AI application for chatting with language models, asking questions about your documents, and comparing model responses on your own computer. It uses **Ollama** to run models and provides a web dashboard and a command-line interface.

Use it to explore practical questions: Which model gives better answers? How much does temperature change its responses? How quickly does it respond, and how much memory does it use?

**No cloud API key is required.** After dependencies and model files are installed, AURA can run offline.

![AURA architectural walkthrough](docs/screenshots/overview-desktop.png)

[Quick start](#quick-start-windows) · [Features](#what-you-can-do) · [Study results](#four-model-study-results) · [Documentation](#documentation)

## What you can do

| Workspace | What it does |
|---|---|
| **Overview** | Explore the interactive introduction, see installed models, and monitor hardware usage. |
| **AI Playground** | Chat with a model, stream its answer, stop or regenerate responses, and reopen saved conversations. |
| **Benchmark Lab** | Measure response time, time to first text, generation speed, and resource usage. |
| **Model Arena** | Compare multiple models using the same questions and scoring rules. |
| **Temperature Lab** | Repeat prompts at different temperatures and inspect how the answers change. |
| **Reliability Center** | Test structured JSON output and whether a corrective retry helps. |
| **Quantization Studio** | Compare compatible variants of the same model with different weight precision, when installed. |
| **Document Intelligence** | Index local TXT or searchable PDF files and ask questions with supporting passage citations. |
| **Reports** | Review settings, prompts, answers, and measurements; export JSON, CSV, or Markdown. |
| **Settings** | Adjust context, output limits, history, GPU placement, and visual quality. |

The interface shares one charcoal, ivory, brass, and sage theme. The scroll walkthrough has five chapters: **Atrium → Vault → Gallery → Observatory → Studio**. It includes native scrolling, a guided tour, keyboard navigation, reduced motion, pause controls, and a fallback when WebGL is unavailable.

The architectural imagery was generated with AI. Depth projection, pointer movement, scene transitions, navigation, and research workflows are implemented in the application code.

## Quick start (Windows)

### 1. Install the prerequisites

- **Python 3.11 or newer**
- **Node.js 22.12 or newer**, including npm, to build the interface
- **Git** to clone this repository
- **Ollama** installed and running locally
- Enough RAM and disk space for your chosen model; start with a small model

The development machine has 16 GB RAM and an NVIDIA RTX 2050 with 4 GB VRAM. Requirements vary with model size and context length. Ollama can run models on the CPU, GPU, or both.

### 2. Clone the project

Open PowerShell and run:

```powershell
git clone https://github.com/Yash913212/AURA-Local-AI-Research-Studio.git
cd AURA-Local-AI-Research-Studio
```

### 3. Prepare a local model

Start the Ollama desktop application. If you use the command-line service instead, run `ollama serve` in a separate terminal.

Download a small chat model and confirm it appears in the inventory:

```powershell
ollama pull llama3.2:1b
ollama list
```

For document indexing, also download the embedding model:

```powershell
ollama pull nomic-embed-text:latest
```

These downloads need an internet connection. AURA discovers installed models; it does not download model weights itself. Other installed conversational models can be selected by their exact tags.

### 4. Install dependencies and build the interface

Run these commands from the project root:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe main.py doctor
```

The development requirements include the application, PDF support, and test tools. Calling the virtual environment's Python directly avoids PowerShell activation-policy changes. See [Installation](docs/INSTALLATION.md) for runtime-only dependencies, the verified Windows lockfile, and offline transfer instructions.

### 5. Start AURA

```powershell
.\.venv\Scripts\python.exe -m uvicorn service.api:app --host 127.0.0.1 --port 8000
```

Open **[http://127.0.0.1:8000/](http://127.0.0.1:8000/)** in your browser. Keep the terminal open while using AURA. Press **Ctrl+C** to stop the server.

If port 8000 is occupied, use `--port 5173` and open `http://127.0.0.1:5173/`. These are the two configured local browser ports.

For later launches, start Ollama and run the server command again from the project root. Reinstall dependencies or rebuild the interface when the relevant files change.

## Try your first workflow

1. Open **AI Playground**, select a model, and send a message. Ask a follow-up question to try conversation history.
2. Open **Model Arena**, select at least two installed conversational models, and run the same tasks against both.
3. Open **Temperature Lab** to compare repeated answers at different settings. Temperature controls sampling randomness; a higher value does not guarantee a better answer.
4. Open **Reports** to inspect raw answers and measurements, then export a result.
5. For document questions, open **Document Intelligence**, upload a TXT or searchable PDF, index it, and inspect the cited passages in the answer.

Quantization comparisons need matched variants of the same checkpoint. Otherwise, the workspace explains why a comparison is pending.

## Four-model study results

The repository includes a completed [study measured on 3 December 2026](reports/studies/2026-12-03/REPORT.md):

- **4 models:** `llama3.2:1b`, `llama3.2:3b`, `qwen3:4b`, and `mistral:latest`
- **5 temperatures:** 0.0, 0.3, 0.5, 0.7, and 1.0
- **7 tasks × 2 repetitions** per model and temperature, for **280 trials**
- Tasks covering instruction following, reasoning, Python code reading, and structured JSON extraction

| Model | Strict short-answer score | Valid JSON structure | Mean response latency* |
|---|---:|---:|---:|
| **Qwen3 4B** | **49/60** | 10/10 | 14.23 s |
| Llama 3.2 3B | 17/60 | 10/10 | 0.44 s |
| Llama 3.2 1B | 12/60 | 10/10 | **0.33 s** |
| Mistral (`latest`) | 0/60 | 10/10 | 7.57 s |

**Qwen achieved the highest strict-answer score on this task set; Llama 1B responded fastest.** Strict scoring requires the complete trimmed answer to match the answer key. JSON validity checks structure and types, so it does not establish that field values are correct. The full report also includes reviewed answer-extraction scores and results at each temperature.

*Latency is averaged over delivered answers. Qwen delivered 69 of 70 answers: one temperature-1.0 request reached the 1,024-token output limit without visible text. Including that failed attempt raises its mean latency to 14.62 seconds per trial.*

This is a small pilot on one laptop. Model sizes, quantization formats, templates, and defaults differ. The results compare the installed configurations and do not establish a universal model ranking.

Read the [full report and scoring method](reports/studies/2026-12-03/REPORT.md), inspect the [trial CSV](reports/studies/2026-12-03/trials.csv), or use the [machine-readable summary](reports/studies/2026-12-03/summary.json).

To regenerate the summary from saved trials without running inference:

```powershell
.\.venv\Scripts\python.exe -m experiments.study_report
```

To run the study yourself, install all four listed model tags and follow the report's reproduction instructions. The runner reuses completed blocks; archive the existing output folder before starting an independent run.

## Understanding the measurements

- **Time to first text (TTFT):** time from issuing a request until the first nonempty visible text arrives.
- **Response latency:** time spent completing a request.
- **Generation speed:** output tokens per second, calculated from Ollama's final evaluation metadata. Each model uses its own tokenizer.
- **Resource usage:** sampled system utilization, Python and Ollama memory usage, and device-wide GPU memory when available.

Missing measurements appear as unavailable. Experiments run sequentially, retain failures and raw outputs, and rotate model order across repetitions. See [Benchmark methodology](docs/BENCHMARK_METHODOLOGY.md) for details.

## How the project is built

```mermaid
flowchart LR
    UI[React web dashboard] --> API[FastAPI service]
    API --> Core[Shared Python services]
    CLI[Typer command-line interface] --> Core
    Core --> Ollama[Local Ollama models]
    Core --> DB[(SQLite storage)]
    Core --> Reports[Experiment reports]
```

| Area | Technologies |
|---|---|
| Interface | React, TypeScript, Vite, Tailwind CSS, Three.js, GSAP, Motion, Recharts |
| Backend and CLI | Python, FastAPI, Typer, Rich, Pydantic |
| Model runtime | Ollama over a local HTTP connection |
| Storage | SQLite for conversations, settings, document passages, and embeddings |
| Monitoring | psutil and optional NVIDIA driver readings |

The dashboard and CLI share inference, history, and experiment services. A shared inference lock prevents application workloads in the same workspace from competing for models.

## Local data and offline use

The server binds to your own computer at `127.0.0.1`. Inference runs through local Ollama. The built interface includes its fonts, scripts, icons, and charts.

| Location | Contents |
|---|---|
| `data/agent.sqlite3` | Conversations, settings, and indexed document data |
| `reports/runs/` | Experiment outputs |
| `reports/studies/2026-12-03/` | Included four-model research study |

Set `OFFLINE_AGENT_DATA` to an absolute directory before launch to move local storage. Use the same value for instances sharing a workspace. Stop the server and CLI before backing up the database. Exported reports include submitted prompts and generated answers.

Initial installation and model downloads require connectivity unless you provision them offline. After setup, normal use needs the local Python environment, built frontend, Ollama, and model files. Node.js and npm are needed for rebuilding or developing the interface.

## Command-line use

From the project root:

```powershell
.\.venv\Scripts\python.exe main.py --help
.\.venv\Scripts\python.exe main.py models
.\.venv\Scripts\python.exe main.py chat
.\.venv\Scripts\python.exe main.py benchmark --models llama3.2:1b --count 5
.\.venv\Scripts\python.exe main.py compare --models llama3.2:1b,llama3.2:3b
.\.venv\Scripts\python.exe main.py structured --schema WeatherInfo
.\.venv\Scripts\python.exe main.py report
```

The CLI works independently of the web server. Use exact model tags from `main.py models`. Chat commands include `/list`, `/load`, `/switch`, `/save`, `/regenerate`, and `/clear`. See [Chat and CLI](docs/CHAT.md).

## Development and tests

For frontend development, start the backend on port 8000, then run:

```powershell
npm.cmd --prefix frontend run dev
```

Vite serves the interface on port 5173 and proxies API requests to the backend.

Run deterministic backend tests, frontend unit tests, and the production build:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
```

Live model tests are excluded by default. To run integration tests that generate local responses and embeddings:

```powershell
.\.venv\Scripts\python.exe -m pytest -m live -q
```

Live tests require Ollama and suitable installed chat and embedding models. Let other inference jobs finish first. Browser checks are available in `frontend/test/dashboard.mjs` and `frontend/test/aura.mjs`. See the [project review](docs/PROJECT_REVIEW.md) for recorded verification and limitations.

## Current limitations

- The included study uses seven tasks on one machine. Broader quality claims need larger datasets and independent runs.
- PDF extraction requires searchable text. Scanned PDFs need OCR, which is future work.
- Document retrieval scans local vectors linearly, which limits scaling to large collections.
- Quantization experiments require compatible installed variants.
- Hardware measurements depend on operating-system and driver support. Memory use and speed vary with the model and context.

## Documentation

- [Installation and offline setup](docs/INSTALLATION.md)
- [User guide](docs/USER_GUIDE.md) and [troubleshooting](docs/TROUBLESHOOTING.md)
- [Architecture and data flow](docs/ARCHITECTURE.md)
- [Benchmark methodology](docs/BENCHMARK_METHODOLOGY.md) and [model comparison](docs/MODEL_COMPARISON.md)
- [Reliability testing](docs/RELIABILITY.md) and [quantization study](docs/QUANTIZATION_STUDY.md)
- [Portfolio and demo guide](docs/PORTFOLIO.md) and [project review](docs/PROJECT_REVIEW.md)

## License

This project is licensed under the [MIT License](LICENSE). Third-party packages and model weights retain their own licenses.
