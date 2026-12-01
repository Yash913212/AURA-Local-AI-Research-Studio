# Installation

## Windows prerequisites

Use a 64-bit Python 3.11 or newer interpreter and a running local Ollama installation. Building the dashboard requires Node.js 22.12+ and npm. The Windows verification environment used Python 3.14.7 and Node 24.19.0. The evaluation machine has 16 GB RAM and an RTX 2050 with 4 GB of VRAM. Choose a small installed conversational model first. Ollama can place layers on the CPU, GPU or both.

Open PowerShell at the project root and inspect the available tags.

```powershell
python --version
node --version
ollama list
```

If the service is stopped, launch the Ollama desktop app or run `ollama serve` in a separate terminal. The application discovers exact installed names from the local service. Document indexing uses `nomic-embed-text:latest`. The rest of the application works independently of the document index.

## Python environment

Create the environment once. Using its interpreter explicitly works in PowerShell without changing execution policy.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe main.py doctor
```

Choose `requirements.txt` for a runtime-only installation, or `requirements-documents.txt` to include local PDF extraction. The development requirements include the PDF reader, pytest and the HTTP client for FastAPI's test harness. Core inference talks directly to Ollama over loopback. No API credentials are required.

For the verified Windows x64 / CPython 3.14 environment, the lockfile pins each package and its wheel hash. Use this command in place of the development requirements install command above.

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-lock-win-py314.txt
```

Use the general requirements files on other platforms or Python versions so pip can select compatible wheels. Hardware telemetry needs a compatible NVIDIA driver to read device memory. Unavailable measurements appear as unavailable.

## Build and start the dashboard

From the project root, run the following in PowerShell. npm installs the frontend libraries and bundled fonts from the checked-in lockfile. The build emits the local assets in `frontend/dist`.

```powershell
Push-Location frontend
npm.cmd ci
npm.cmd run build
Pop-Location
.\.venv\Scripts\python.exe -m uvicorn service.api:app --host 127.0.0.1 --port 8000
```

Open the [local dashboard](http://127.0.0.1:8000/). Start the server after building the frontend so FastAPI can mount the static files. If port 8000 is occupied, the production server can use port 5173 instead. Open the corresponding local URL. Both ports are allowed by the browser-origin checks. Ctrl+C stops the server. The CLI works from another terminal using the same interpreter and local storage.

For frontend development, run the backend on port 8000, then run `npm.cmd run dev` in `frontend`. The Vite server uses port 5173 and proxies API requests to the backend.

## Offline operation

Package installation and the initial frontend build can be completed while connected. Later launches only need the local Python environment, the built dashboard, Ollama and the selected model files. Node and npm are only needed when rebuilding or developing the UI.

To prepare a matching Windows x64 / CPython 3.14 machine for offline installation, collect the Python wheels in advance and transfer them with the source tree, including `frontend/dist`.

```powershell
.\.venv\Scripts\python.exe -m pip download --only-binary=:all: --dest wheelhouse -r requirements-lock-win-py314.txt
```

On the destination machine, create its virtual environment and install from the transferred directory.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --no-index --find-links=wheelhouse -r requirements-lock-win-py314.txt
.\.venv\Scripts\python.exe main.py models
.\.venv\Scripts\python.exe -m uvicorn service.api:app --host 127.0.0.1 --port 8000
```

Ollama and its local model files must already be provisioned on the destination. The dashboard's production bundle includes its fonts, scripts, icons and charts.

## Verification

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pytest -m live -q
Push-Location frontend
npm.cmd test
npm.cmd run build
Pop-Location
```

The first pytest command runs deterministic tests with external connections blocked. The live suite generates responses and embeddings using the discovered local models. Allow other experiments to finish before running it. The frontend suite and build check the stream parser, metric formatting, TypeScript and production bundling.

## Local state

The default database is `data/agent.sqlite3`. Raw outputs and export bundles are under `reports/runs`. Set `OFFLINE_AGENT_DATA` to an absolute directory before starting both processes to keep the database, log, inference lock and reports together elsewhere. Use the same setting for all instances that share the models. Stop the application before copying its database for backup.

