# Offline Agent 3.0 — Aura Edition

## Frontend audit and scope

The 2.0 frontend used one React/Vite app, hash routes, a Rich/FastAPI companion CLI and local API, ten workspaces, shared report views, an NDJSON chat reader, and a standalone Three.js particle sphere. Styling was concentrated in one stylesheet. Motion, GSAP, Lucide, Recharts, Three.js, Inter and IBM Plex Mono were already bundled. This edition builds on those entry points and the existing saved conversations, documents and report formats.

## Rendering and interaction

- The navigation rail, edition mark, editorial overview, live status strip, telemetry readings, model inventory and research views share a dark navy palette with cyan, violet and restrained plasma-blue illumination.
- The top bar and Settings select Cinematic, Balanced or Performance. The mode is stored in this browser. Balanced is the initial choice. System reduced motion and the existing low-effects preference take precedence over animated presentation.
- The overview opens on a locally drawn landscape. Inference has an amber eclipse, Arena has two interlocking wire forms, and Benchmarks has a scanned contour stack. Select a scene, use the arrows, or drag the sky. Pause freezes the scene. The workspace menu and scene actions are available throughout. Hash-route navigation uses a shared active rail and Motion entry transitions.
- Ambient graphics and the neural core read a common visual state. A submitted chat enters thinking, visible text enters generating, and completion, cancellation and error drive separate transitions. Benchmark progress is the number of reported trials divided by the expected total. Workspaces share the current model tag with the visualization.
- The telemetry graphs use the overview endpoint's visible-tab polling samples. A new session initially has a single observation. A zero reading and an unavailable reading remain distinct. GPU and host memory are labeled in GiB.
- The Playground retains streaming, stop, regenerate, titles, saved history, model switching, Markdown and code highlighting. The document workspace uses an actual upload event for transfer progress and a separate indexing state while waiting for local extraction and embeddings.
- Model Arena uses detected conversational tags. The temperature sweep keeps the five existing experiment temperatures. Its single-temperature option submits a benchmark request at the chosen temperature. Research history and exported files identify the actual run type.

## Implementation map

| File or group | Responsibility |
|---|---|
| `frontend/src/App.tsx`, `aura.tsx` | Shell, navigation, shared phase, visual preferences and route transitions |
| `Overview.tsx`, `motion-kit.tsx`, `aura-shell.css` | Telemetry, counters, pointer feedback and common shell materials |
| `AuroraBackground.tsx`, `Core.tsx`, `coreScene.ts` | Atmosphere, cursor response and shader-based neural sculpture |
| `Chat.tsx`, `Documents.tsx`, `Settings.tsx` | Conversation, retrieval, appearance and inference controls |
| `Lab.tsx`, `ReportView.tsx`, `Reports.tsx`, `ResearchPlots.tsx` | Experiment control rooms, timelines, model selection, evidence inspection and export |

## Run and reproduce

From PowerShell in the project root:

```powershell
Push-Location frontend
npm.cmd ci
npm.cmd test
npm.cmd run build
Pop-Location
.\.venv\Scripts\python.exe -m uvicorn service.api:app --host 127.0.0.1 --port 8000
```

Open [the local dashboard](http://127.0.0.1:8000/). To reproduce browser checks with the production server running, use `node frontend/test/dashboard.mjs` for integration coverage and `node frontend/test/aura.mjs` for motion, viewports and screenshots. The live option on the dashboard test submits local model work and saves the resulting records. Browser tests find an installed Windows Edge or Chrome executable, or use `BROWSER_EXE`. [Installation](INSTALLATION.md)

## Verified on 22 November 2026

The production Vite build completed. Six frontend unit tests and 72 deterministic Python tests passed. The browser workflow visited all ten routes, submitted two real chat turns, ran a local benchmark, opened the saved report and downloaded its CSV. A real stop request produced the observed phase sequence thinking → generating → idle and committed no partial turn. Separate browser checks dropped a TXT file, obtained a cited local-model answer, removed the test document, and completed a benchmark using the temperature slider at 0.3.

The browser checks cover the three observatory scenes, pause and resume, scene actions, workspace navigation, reduced motion and horizontal overflow at 1440, 1280, 768 and 390 CSS pixels. The motion check compares decoded canvas pixels across time, and the pause check requires an identical canvas after a delay. Both browser suites also check that the dashboard issues no external requests. The JSON below records observations for the tested browser. Frame callback counts measure browser scheduling.

[Desktop](screenshots/aura/desktop.png) · [Laptop](screenshots/aura/laptop.png) · [Tablet](screenshots/aura/tablet.png) · [Mobile](screenshots/aura/mobile.png) · [Playground](screenshots/aura/playground.png) · [Arena](screenshots/aura/arena.png) · [Raw frame and viewport checks](screenshots/aura/verification.json)
