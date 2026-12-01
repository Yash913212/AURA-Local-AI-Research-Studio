# AURA — Local AI Research Studio

A full-stack portfolio project combining a local LLM application, reproducible experiment tools and an architectural WebGL interface.

## Resume entry

**AURA — Local AI Research Studio**  
Python, FastAPI, React, TypeScript, SQLite, Ollama, Three.js, GSAP

- Built a local AI workbench with ten React workspaces backed by shared FastAPI and CLI services, supporting streamed conversations, cancellation and persistent multi-turn history.
- Implemented document retrieval with local embeddings, cosine-similarity search and page-level source references for TXT and searchable PDF files.
- Developed experiment tools for inference latency, throughput, temperature variation and schema reliability, with recorded configurations and CSV, JSON and Markdown exports.
- Created a scroll-controlled architectural interface with WebGL depth projection, model-to-workspace navigation, responsive layouts and reduced-motion support.

For a shorter resume, use the first three bullets. Explain your own contribution and AI-assisted development process accurately in interviews. The architectural imagery is AI-generated.

## Five-minute demonstration

1. Open the overview and scroll through the five rooms. Explain how the shader projects images into a shallow volume and how scroll controls transitions.
2. In Gallery, choose a small installed conversational model and open Playground. Send a short request, then a follow-up referring to the first answer.
3. Show saved history and the Stop and Regenerate controls. Explain that completed turns are persisted transactionally.
4. In Document Intelligence, upload a small sample TXT file you created for the demo. Ask a question answered in it and inspect the retrieved source passage.
5. Run a short benchmark with one installed model and a small output limit. Open its saved report and export CSV. Explain first-token delay versus generation throughput.

Install dependencies and model weights before a demonstration. Run the doctor command from the README. Keep a small model available for machines with limited GPU memory.

## Evidence to discuss

- The Python suite covers API and CLI behavior, conversation consistency, busy inference leases, schema validation, measurement calculations and document retrieval.
- Frontend tests cover streaming records and error propagation.
- Browser checks cover ten routes, selected-model handoffs, keyboard menu focus, report exports, three viewport widths and local-only page assets.
- Live integration tests exercise actual Ollama inference and embeddings. Consult the dated project review for the most recent results.

## Engineering tradeoffs

The app binds to loopback and serves a single user's local workspace. It has no hosted multi-user authentication or deployment tier. Documents and conversations use local SQLite storage and operating-system account protections.

Retrieval uses a linear cosine-similarity scan. This is straightforward for small libraries. Scanned PDFs need OCR before import. Source references expose retrieved evidence, and generated answers can still be wrong.

One shared inference lease serializes application workloads. Completed reports persist, while active job status lives in the server process. Model measurements depend on hardware, model residency, context length and sampling settings.

The walkthrough uses image-based depth projection. Its generated environments and custom GLSL effects should be described accurately when discussing graphics work.

## Sharing the repository

The project repository is https://github.com/Yash913212/AURA-Local-AI-Research-Studio. Before publishing, review files to exclude personal conversations, document text, logs, credentials and experimental outputs containing private prompts. Runtime storage under data/ and local QA files are already ignored.

Include the source, dependency files, LICENSE, README and selected screenshots. Publish only experiment reports you intend to share. Check the licenses of any model weights distributed separately.

A reviewer can build and launch the project using the README. The supplied installation guide explains offline preparation and model prerequisites. The dashboard browser suite expects installed chat models and a report archive with benchmark, temperature and quantization examples. The default Python suite runs independently of installed models.
