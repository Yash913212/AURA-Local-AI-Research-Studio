# AURA 4.0

## Entry points and data flow

The application starts in `frontend/src/main.tsx`. `App.tsx` maps the existing URL hashes to ten workspaces, polls the local FastAPI overview, and supplies the motion preferences and inference phase through `aura.tsx`. The 3.0 landing used a projected Canvas 2D landscape. Its separate Three.js inspector in the Playground and running experiments already listened to real application events. Version 4 adds a React Three Fiber renderer to the landing experience and keeps the inspector tied to those events.

| Source | Responsibility |
|---|---|
| `frontend/src/Observatory.tsx` | Scene controller, current chapter, installed inventory, benchmark samples, selected model and stage visibility |
| `frontend/src/universe/CinematicIntro.tsx` | GSAP clock shared by identity reveal, particle formation and camera approach |
| `frontend/src/universe/ScrollStory.ts` | Native sticky stage and ScrollTrigger progress across five chapters in either direction |
| `frontend/src/universe/ExperienceCanvas.tsx` | React Three Fiber world, pointer events, camera direction, render budget and fallback |
| `frontend/src/universe/plasma.ts` | GPU deformation, animated plasma surface, charged particles and background shader |
| `frontend/src/universe/ModelConstellation.tsx`, `frontend/src/modelHandoff.ts` | Accessible model selection, live metadata and handoff to chat, comparison or benchmark configuration |
| `frontend/src/SpatialNavigation.tsx`, `frontend/src/universe/MagneticCursor.tsx` | Full-screen menu, focus management, contextual pointer and magnetic controls |
| `frontend/src/Chat.tsx`, `Lab.tsx`, `Core.tsx` | Chat stream and job polling drive the engineering workspace's phase and measurements |

## How the sequence works

On a tab's first visit, a 3.6-second GSAP timeline drives the shared boot value from zero to one. The world reads this value to form the object. The identity and supporting type arrive about two seconds into the sequence. Skip and replay control the same state. The session flag takes effect for subsequent visits in that tab. Replay is available from the circular arrow in the scene toolbar.

Scrolling advances a continuous value from zero to four. ScrollTrigger measures the distance available to the sticky stage, including the masthead offset. WebGL receives the fractional value for camera interpolation and geometry transitions. The DOM uses the nearest chapter for titles and actions. Direct chapter buttons use the same native scroll position, so reverse scrolling, keyboard navigation and touch use one timeline.

## How the image is drawn

The main surface samples a closed parametric ribbon. Traveling waves change its radius, pleats and depth. Surface and particle shaders share the field so charged streams follow the folds as they deform. The cursor adds a local wave that decays with distance. The privacy chapter interpolates the surface toward a faceted shell. A separate full-screen fragment shader draws the atmospheric light, stars and boot grid from coordinates and uniforms. The application loads its geometry, shaders and fonts locally.

The model chapter is built from installed tags. It prioritizes the four requested model families when present, and exposes additional installed models. The Evidence chapter reads completed local benchmark summaries, keeping the latest recorded mean speed per model. Missing measurements leave the scene without sample bars. Embedding models lead to Document Intelligence. Conversational models lead to the Playground, Benchmark Lab and Model Arena.

## Reproduce the checks

Build the frontend and start the local API following the README, then run these commands from the project root. The browser scripts use the installed Microsoft Edge or Chrome. Set `BROWSER_EXE` to use another Chromium executable.

```powershell
npm.cmd --prefix frontend test
.\.venv\Scripts\python.exe -m pytest -q
node frontend/test/aura.mjs
node frontend/test/dashboard.mjs
```

The visual check saves the same WebGL region at zero, two and five seconds. It compares decoded RGB values with a four-level threshold and records the fraction of pixels that changed. A separate paused sample checks whether motion stops. Scroll checkpoints cover the entire sticky interval. The model handoff checks inspect the selected model in the destination workspace. Browser request and error listeners stay enabled throughout.

[Scene captures and verification data](screenshots/aura4/) · [Reference research and runtime measurements](AURA4_RESEARCH.md)

## Verified build

Edge captured the identity reveal, all five scroll stops, model hover and selection, scene pause, menu, desktop, tablet and phone layouts, and the no-WebGL fallback. The sampled entity region changed by 40.07% after two seconds and 42.41% after five seconds. The paused comparison was identical. Pointer movement changed the measured camera position. Clicking the projected Llama 3.2 3B label selected the tag, which carried into all three engineering destinations. The visual run recorded no runtime errors or off-origin requests. React Three Fiber emitted a Three.Clock deprecation notice.

The route suite passed all ten workspaces, keyboard navigation, CSV export, model handoffs and streaming UI checks. The final Playground test exercised real generation, cancellation, regeneration, copy and error recovery. The three-trial live benchmark completed with three successes. Test conversations and benchmark reports were saved to the ordinary local history. The frontend unit suite passed six tests. The Python suite passed 72 tests with four deselected.

The desktop neural stage delivered about 36 rendered frames/s in one Balanced sample. A 390 px emulated phone viewport delivered 24 rendered frames/s with 750 particle instances. The performance tests ran on a Windows machine with an Intel UHD browser adapter and an RTX 2050 running Ollama. Physical phone performance, extended thermal behavior and sharing one graphics adapter between the browser and Ollama were not measured.

[Animated walkthrough](screenshots/aura4/journey.webp) · [Timed motion and viewport results](screenshots/aura4/visual-verification.json) · [Three-trial benchmark](screenshots/aura4/workspace/benchmark.json) · [Inference measurements](screenshots/aura4/inference/final/measurements.json)
