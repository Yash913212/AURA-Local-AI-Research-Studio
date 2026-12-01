# Troubleshooting

| Symptom | Check | Recovery |
|---|---|---|
| Overview shows Ollama offline | Run `ollama list` and `python main.py doctor` in a terminal. | Start the locally installed Ollama application. The API expects 127.0.0.1 on port 11434. Refresh Overview. |
| Model missing from chat selector | Inspect tag and capabilities in Overview or `python main.py models`. | Use an exact conversational tag supplied by the local service. Embedding models belong in Document Intelligence. |
| Busy or memory error | Check for an active chat, experiment or document indexing operation using the same data directory. Inspect Ollama's process list with `ollama ps`. | Wait for the task to finish, stop your current response, reduce context or choose a smaller model. Use zero GPU layers for CPU inference. |
| Response interrupted or times out | Reopen the conversation and inspect `data/assistant.log`. | Retry from the last saved turn. For a slow large model, shorten the prompt and lower output limits. |
| Invalid JSON | Open the reliability report and inspect raw output, validation errors and correction evidence. | Increase the output cap if truncated. Check that the schema represents the desired answer. |
| Empty PDF text | Check whether text can be selected in a local PDF reader. | Run local OCR on scans or import a UTF-8 TXT export. Decrypt password-protected files before upload. |
| GPU metric unavailable | Check the NVIDIA driver and whether the NVML binding is installed. | Restore local driver access and restart the process. Other metrics can still be collected. |
| Database unreadable | Stop the CLI and API. Preserve a copy of the database and any SQLite sidecar files. | Restore a known-good backup or select a different data root. Keep the original file for recovery. |
| Dashboard shows build instructions | Check for `frontend/dist/index.html`. | Run `npm ci` and `npm run build` inside frontend, then restart FastAPI. |
| Browser origin denied | Use the default production address or the Vite dev origin on port 5173. | Open the app on 127.0.0.1 or localhost. The local service intentionally restricts cross-origin access. |
| Pending quantization report | Check metadata for checkpoint identity, architecture, parameter count and differing quantizations. | Keep the result pending until matching local variants exist. |

For reproduction, retain the exact report ID, model digest, Python and Ollama versions, settings and hardware record. In reports, missing measurements remain null. A CPU sample can be unavailable when a request finishes before a second sample arrives.
