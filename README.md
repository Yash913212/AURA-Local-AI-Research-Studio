# AURA — Local AI Research Studio

**Private by design. Powerful by engineering.**

A Windows-friendly local AI workbench for chatting with installed Ollama models and measuring how they behave on your hardware. The command line and ten-page dashboard share the same inference, history and experiment code. After installing dependencies, building the frontend and making model weights available locally, the application runs on loopback.

## Start here

From the project root in PowerShell, with Python 3.11+, Node.js 22.12+ and a running local Ollama service:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
Push-Location frontend
npm ci
npm run build
Pop-Location
.\.venv\Scripts\python.exe main.py doctor
.\.venv\Scripts\python.exe -m uvicorn service.api:app --host 127.0.0.1 --port 8000
```

Open [the local dashboard](http://127.0.0.1:8000/). If port 8000 is occupied, serve the production app on port 5173 instead. These are the two configured local browser ports. The CLI runs independently of the HTTP server. See [Installation](docs/INSTALLATION.md) for runtime-only dependencies, local PDF support, offline transfer and development mode.

## Workspaces

| Workspace | Question it answers |
|---|---|
| Overview | Which models are actually installed and resident? How much host RAM and device memory are in use? |
| AI Playground | Can this model carry context across turns? Stream, stop, regenerate, switch model or reopen a saved conversation. |
| Benchmark Lab | What are the first-content delay, generation rate, latency distribution and resource peaks for this workload? |
| Model Arena | How do selected models perform on the same answer-key tasks and schema exercises? |
| Temperature Lab | Which responses vary across repetitions and which remain identical? |
| Reliability Center | Was the raw answer schema-valid? Did extracting JSON or a corrective request help? |
| Quantization Studio | Are there equivalent local checkpoint variants with different quantization formats to compare? |
| Document Intelligence | Which passages in a local TXT or searchable PDF support the answer? |
| Reports | What prompts, outputs, hardware, settings and measurements produced this result? Export CSV, JSON or Markdown. |
| Settings | Which context, output, history, GPU and visual-effects limits should the playground use? |

## Architectural walkthrough

Scroll through the Atrium, Vault, Gallery, Observatory and Studio. The overview combines generated architectural images with a WebGL shader that simulates depth, pointer parallax and continuous scroll travel. A guided tour follows the same native scroll path. Keyboard navigation, reduced motion, a pause control and a WebGL fallback are available.

The Gallery reads installed model metadata. Playground, Benchmark and Compare carry the selected model into a workspace. The Observatory reads completed local benchmark results. The Studio opens a fresh conversation. Live telemetry and the model inventory follow the walkthrough.

All ten workspaces share one architectural theme: charcoal surfaces, ivory typography, brass actions and sage status indicators. The shared theme also covers charts, forms, reports, mobile layouts and the animated inference sculpture. Visual quality controls change motion and detail while keeping the same palette.

![AURA architectural entrance](docs/screenshots/overview-desktop.png)

The environment imagery was generated with AI. The application code implements the interactive projection, navigation, inference and research workflows. Historical UI studies remain in the documentation archive.

[Portfolio and demo guide](docs/PORTFOLIO.md) · [Current verification](docs/PROJECT_REVIEW.md)

## CLI

```powershell
.\.venv\Scripts\python.exe main.py models
.\.venv\Scripts\python.exe main.py chat
.\.venv\Scripts\python.exe main.py benchmark --models llama3.2:1b --count 5
.\.venv\Scripts\python.exe main.py compare --models llama3.2:1b,llama3.2:3b
.\.venv\Scripts\python.exe main.py structured --schema WeatherInfo
.\.venv\Scripts\python.exe main.py temperature --count 2
.\.venv\Scripts\python.exe main.py quantization
.\.venv\Scripts\python.exe main.py report
```

Use exact tags printed by the local inventory for your machine. The application never downloads models. Built-in chat commands include `/list`, `/load`, `/switch`, `/save`, `/regenerate` and `/clear`. See [Chat and CLI](docs/CHAT.md).

## Measurements

The [four-model temperature study](reports/studies/2026-12-03/REPORT.md) contains 280 measured trials across five temperatures, with complete prompts, outputs and scoring notes. Qwen3 4B achieved the highest strict-answer score on the seven-task pilot, while Llama 1B had the lowest mean latency. These results describe the installed configurations on the development laptop; they are not general model rankings. [Download trial data](reports/studies/2026-12-03/trials.csv).

TTFT starts just before issuing the local streaming request and ends at the first nonempty visible content chunk. Generation throughput uses Ollama's terminal token count and evaluation duration. Interval samples distinguish system utilization, Python process RSS, aggregate Ollama RSS and device-wide GPU memory. Unavailable values stay null. The experiment runner serializes workloads, records failures and rotates model order across repetitions.

The included warm five-prompt pilot for `llama3.2:1b` completed five trials with mean TTFT of approximately 29 ms and mean generation speed of 77 tokens/s. A separate single cold-residency trial took about 1.66 s to first content. These are observations on the development laptop. The measured workloads, model digests, settings and individual outputs are available in the [warm report](reports/runs/6bbcb96d17eb4b678aacecb454d51227/report.json) and [cold report](reports/runs/c5d7d8245cb9404a95076789227548bf/report.json).

## Architecture and hardware

A React/TypeScript/Vite interface calls FastAPI. Typer and Rich expose the same Python services in the terminal. SQLite persists completed conversation turns, preferences and document passages with their embeddings. Pydantic validates input and structured answers. psutil and optional NVIDIA driver readings supply host metrics. The frontend bundles Tailwind, Motion, GSAP, Three.js, Recharts, Lucide and local fonts.

The verification host has a 4 GB RTX 2050 and 16 GB installed system memory. Start with a small chat model and a 2,048-token context on comparable hardware. Memory requirements vary with model, prompt length and GPU offload. Automatic placement, CPU-only execution and explicit GPU layer counts are available. One shared inference lease prevents competing application workloads using the same workspace.

## Verification and limitations

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pytest -m live -q
Push-Location frontend
npm test
npm run build
Pop-Location
```

Mocked tests cover deterministic behavior. Opt-in live tests require local models, including the document embedding model for the full suite. The small workloads demonstrate instrumentation and application behavior. Larger datasets, thermal controls and independent repetitions would strengthen model comparisons. Chat displays received-token counters when the server supplies per-token records and uses terminal metadata for final throughput. Indexed PDFs need extractable text, and document search scans the local vectors linearly. Quantization results remain pending until the installed inventory contains matched variants.

## Documentation

- [Architecture and data flow](docs/ARCHITECTURE.md) · [User guide](docs/USER_GUIDE.md) · [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Benchmark methodology](docs/BENCHMARK_METHODOLOGY.md) · [Model comparison](docs/MODEL_COMPARISON.md) · [Quantization study](docs/QUANTIZATION_STUDY.md) · [Reliability](docs/RELIABILITY.md)
- [Baseline audit](docs/BASELINE_AUDIT.md) · [Measured results](docs/EXPERIMENT_RESULTS.md) · [Final project review](docs/PROJECT_REVIEW.md)

Future work includes more diverse answer-key datasets, hardware-controlled replication, local OCR and nearest-neighbor indexing for larger document collections.

## License

MIT. See [LICENSE](LICENSE). Third-party packages and model weights retain their own licenses.
