# AURA 4.0 research and live inference evidence

## Reference visits

On November 22, 2026, each public home page was opened in an isolated Microsoft Edge session. The desktop viewport was 1280 × 790. A second session used a 390 × 844 touch viewport, a device scale factor of one and a synthetic touch swipe. The dedicated Browser skill was unavailable, so the review used Playwright with the installed browser. The layout and input emulation still used a desktop processor and graphics driver.

| Reference | Observed in the browser | Interpretation for AURA |
| --- | --- | --- |
| [Active Theory](https://activetheory.net/) | The entrance showed slash marks and a changing number. A viewport-sized canvas followed. A small iridescent emblem hung above two crossing strands, with scattered luminous points beneath it. The black surround left considerable space around this single object. Tiny Work and Contact controls shared a pill in the upper right. Its position remained fixed while the emblem turned and the highlights moved. After a wheel input, the frame changed while native scroll position stayed at zero. Clicking the rendered Work control brought up a dark numbered loading transition and populated a project index in the page. The narrow layout kept these controls and enlarged the emblem relative to the viewport. | Let a single neural form establish scale and focus. Keep a small, keyboard-operable route control in a predictable place. The wheel test included elapsed animation time, so it does not isolate the site's camera response or establish its implementation. |
| [Igloo Inc.](https://www.igloo.inc/) | A pale gray loading frame used a tiny centered row of changing glyphs. The landscape revealed a desaturated mountain basin. Blocks floated above an illuminated igloo, small annotations connected points on its surface, and snow crossed the frame. A heavy wordmark and small monospaced copy occupied opposite top corners. A lower-left instruction indicated scroll and sound. After the wheel input, the camera pulled back, the pieces closed together and more foreground appeared. On the narrow viewport the object occupied the central width, the top captions shared a row, and a swipe changed its apparent distance. | Direct the AURA camera, entity and typography together as a chapter changes. Use a few annotations tied to actual model and benchmark data. Layered lighting and interpolation are possible techniques. The images alone do not establish a renderer or shader implementation. |
| [AIM — AI Modernism of Kharkiv](https://aim.obys.agency/) | Both interactive visits returned the site's nginx 403 page. The public site's indexed primary page exposed an Index, Experiment, About and Gallery, a scroll invitation, an artist list and a six-work featured catalogue. Loading, background motion, cursor behavior, viewport composition, navigation transitions, and frame rate remain unverified. | Use the catalogue's editorial hierarchy as a reading cue. Give AURA's chapters names and its model actions ordinary links/buttons. Font treatment, timing and visual effects could not be established from the indexed text. |

The reference probe sampled browser animation callbacks for about 1.5 seconds after the first gesture. Active Theory delivered 144 callbacks/s in both emulated sizes. Igloo delivered 48 on desktop and 92 in the narrower viewport. These short measurements describe scheduling on this machine. They do not measure rendered scene frames, shader cost, network transfer or real phone performance. A moving scene and pointer movement were present together, so precise cursor displacement and magnetic behavior could not be attributed. No reference assets were incorporated in the application.

## Reproduce local Playground measurements

Start Ollama and FastAPI using the project README, with the intended frontend build served by FastAPI. From the repository root, run:

```powershell
node frontend/test/aura4-inference.mjs final
```

The probe requires the local `llama3.2:1b` tag. It uses Edge or Chrome and accepts `BROWSER_EXE` for another installed Chromium executable. Set `AURA_BASE` for an alternate loopback origin. The script opens a fresh browser profile at 1440 × 1000, selects the model, creates a new conversation, requests a long answer, waits for live generation and clicks Stop. It then requests a short answer, copies it and regenerates it. The per-conversation output limit is changed in the UI. The new test conversation remains in the local history. Images mask the list of existing conversation titles. The probe blocks and records any app request to another origin.

Each phase has a 2.2-second requestAnimationFrame sample. The probe also counts visible Playground WebGL draw frames independently of browser callbacks, captures used JavaScript heap through Chromium's Performance domain, computes host CPU activity from OS counter deltas, samples used host RAM and queries the discrete GPU using nvidia-smi. The console collector records warnings and errors, including WebGL diagnostics, and records uncaught page errors separately. Normal garbage collection stays enabled. These short runs cannot establish long-duration leak behavior.

### Starting build

The existing production build used the Intel UHD / Direct3D 11 graphics adapter for the web page and the NVIDIA RTX 2050 for the local inference workload. The CPU was an Intel Core i5-11400H with 16,105 MiB of visible RAM. The automatic renderer choice does not reproduce a setup where the browser and model use a single physical GPU.

| Starting-build measurement | Idle | Streaming | Recovered idle |
| --- | ---: | ---: | ---: |
| Browser callbacks/s | 114.9 | 142.7 | 111.3 |
| Actual Playground core frames/s | 27.3 | 12.3 | 27.7 |
| Browser p95 frame interval, ms | 13.9 | 7.1 | 20.8 |
| Whole-system CPU utilization, % | 56.2 | 98.8 | 38.2 |
| RTX 2050 utilization, % | 0 | 75–77 | 0 |
| RTX 2050 used memory, MiB | 0 | 1,463 | 1,463 |
| Renderer JS heap at end, MiB | 12.79 | 11.04 | 10.17 |

The initial chat switched from idle to thinking, then generating. The backend acknowledged cancellation and the core returned to idle. The next answer completed with 23 output tokens at 69.96 tokens/s. Regeneration returned 34 tokens at 66.73 tokens/s. Copy displayed its success icon. There were no console warnings, page errors, framework error overlays or off-origin requests. The RTX allocation persisted after generation while utilization returned to zero. [Raw baseline readings and phase timestamps](screenshots/aura4/inference/baseline/measurements.json)

### AURA 4.0 production build

On November 23, 2026, the final loopback-only run used FastAPI on port 8000, Ollama 0.40.17, Edge 158.0.4370.33, the Balanced preference and the installed Q8_0 model `llama3.2:1b`. The backend confirmed Stop while the long response was generating. The Playground returned to idle after the cancellation. A separate short answer produced 12 tokens at 62.71 tokens/s with a 56.9 ms first-token latency. Regenerate produced 13 tokens at 67.45 tokens/s. Copy placed the exact stored answer on the clipboard.

Submitting a prompt that exceeded the chosen 512-token context budget produced the backend's actual error message. The visualization turned amber, displayed Error and returned to idle about 2.2 seconds later. The terminal completion screenshot captures the pulse as the stream's done record arrives. The saved answer and final metrics appeared subsequently. The browser reported zero console warnings, console errors, uncaught page errors, framework overlays, or off-origin requests during the complete workflow. [Final measurements, request statuses and state timestamps](screenshots/aura4/inference/final/measurements.json)

| Final production measurement | Idle | Streaming | Recovered idle |
| --- | ---: | ---: | ---: |
| Browser animation callbacks/s | 143.6 | 143.6 | 138.6 |
| Actual Playground core frames/s | 29.1 | 11.8 | 28.6 |
| Browser p95 frame interval, ms | 7.0 | 7.0 | 7.1 |
| WebGL point vertices per core frame | 1,800 | 600 | 1,800 |
| Core drawing buffer, pixels | 285 × 149 | 213 × 111 | 285 × 149 |
| Whole-system CPU utilization, % | 68.2 | 70.2 | 93.0 |
| RTX 2050 utilization, % | 0 | 81–82 | 0 |
| RTX 2050 used memory, MiB | 0 | 1,463 | 1,463 |
| Used host RAM at sample end, MiB | 11,982 | 13,631 | 13,922 |
| Renderer JS heap at sample end, MiB | 9.50 | 10.60 | 9.92 |

During streaming the core drew a third as many particle vertices per frame and used 44% fewer drawing-buffer pixels. Its idle particle count and resolution returned after generation. The host CPU and RAM values include other processes. As on the starting build, the browser selected Intel UHD graphics and inference used the discrete NVIDIA GPU. The starting run used Edge 157 and a different day's host workload, which limits direct before-and-after frame-rate comparisons.

After a warm-up, the probe navigated from Playground to Settings and back five times, forcing garbage collection after each return. Retained JS heap increased from 8.59 to 8.85 MiB. The browser reported 653 DOM nodes, 225 event listeners and three documents at each checkpoint. Longer sessions and both workloads sharing a discrete GPU remain unmeasured.

| Playground screenshot | Verified visible state |
| --- | --- |
| [Idle](screenshots/aura4/inference/final/idle.png) | Empty conversation and idle neural core |
| [Generating](screenshots/aura4/inference/final/generating.png) | Live partial response, received-token count, generating indicator and Stop |
| [Stopped](screenshots/aura4/inference/final/stopped.png) | Idle indicator and server-confirmed cancellation notification |
| [Completed](screenshots/aura4/inference/final/completed.png) | Completion pulse as the terminal stream event arrives |
| [Error](screenshots/aura4/inference/final/error.png) | Amber core and the server's context-budget explanation |
