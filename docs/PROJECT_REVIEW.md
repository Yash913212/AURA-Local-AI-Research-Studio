# AURA — Local AI Research Studio

## Final verification

Reviewed on 1 December 2026 on the development Windows machine. This record describes the architectural walkthrough build and the local AI workbench.

## Results

| Check | Result |
|---|---|
| Deterministic backend | 72 passed, four live tests excluded. |
| Real Ollama integration | Four passed. Covered multi-turn recall, cancellation with intact history, embeddings, document retrieval, API experiment completion and JSON/CSV/Markdown export. |
| Frontend unit tests | Six passed. Covered metric formatting, split streaming records, interruption, validation errors and terminal usage metadata. |
| Production build | TypeScript checking and Vite bundling passed. |
| Dependency consistency | pip check reported no broken requirements. |
| Runtime inventory | Doctor reached Ollama 0.40.19 and discovered five conversational models and one embedding model. |
| Browser workflows | Ten desktop routes, selected-model handoffs, keyboard menu focus, CSV export, tablet/mobile navigation and viewport checks passed. |
| Live browser workflow | Two real chat turns retained the requested fact. A benchmark completed and opened its saved report. |
| Walkthrough and fallback | Five scroll chapters, guided tour, pointer response, pause, 1440/768/390 widths and WebGL fallback passed. Delayed room textures repainted in reduced-motion mode. |
| Browser network and errors | The workspace browser run recorded zero external page requests and zero browser exceptions. |

The live integration tests used temporary databases. The live browser workflow created a demonstration conversation and benchmark in the local workspace.

## Fixes and handoff

Updated the overview documentation for Atrium, Vault, Gallery, Observatory and Studio. Refreshed browser screenshots, supplied the MIT license already declared by the README, added local-secret ignore patterns and prepared resume wording and a five-minute demo guide.

Fixed asynchronous room-image loading when a paused or reduced-motion renderer has gone idle. Completing a texture load now triggers a render. The visual suite includes a delayed-image regression check.

## Reproduce

From the project root, with Ollama running and the required model weights installed locally:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pytest -m live -q
.\.venv\Scripts\python.exe -m pip check
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -m uvicorn service.api:app --host 127.0.0.1 --port 8000
```

In another terminal:

```powershell
node frontend/test/dashboard.mjs --live --screenshots
node frontend/test/aura.mjs
```

The browser tests use a locally installed Edge or Chrome. Set BROWSER_EXE to another Chromium executable if needed. The dashboard suite expects installed chat models and existing benchmark, temperature and quantization report examples. AURA_BASE controls the dashboard test origin. AURA_PREVIEW controls the walkthrough test origin. AURA_CAPTURE_DIR controls walkthrough screenshots and its JSON record.

## Scope and remaining limits

This is a verified local engineering demonstration. The source repository is https://github.com/Yash913212/AURA-Local-AI-Research-Studio.

Verification covered this Windows host with Python 3.14.7 and Node 24.19.0. Mobile checks used emulated viewport widths. Formal screen-reader qualification, physical mobile hardware and other operating systems remain unverified.

Model quality depends on model weights, prompts and settings. Historical benchmark numbers are development-laptop observations. Matched quantization comparison remains pending because the installed inventory lacks a qualifying pair. Scanned PDFs require OCR before import.

The interface bundles its assets locally. Tests checked application traffic, and did not physically disconnect the network adapter. Architectural images are AI-generated and use image-based WebGL depth projection.

Nonblocking warnings remain in upstream dependencies. Starlette's test harness uses a deprecated AnyIO alias, Three.js emits a Clock deprecation warning, and Vite reports a large lazy-loaded graphics chunk.

[Resume wording and demonstration guide](PORTFOLIO.md) · [Installation](INSTALLATION.md)
