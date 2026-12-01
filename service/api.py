"""Loopback-only FastAPI application and the production dashboard entry point."""
import asyncio
from contextlib import asynccontextmanager
import json
from pathlib import Path
from queue import Empty, Full, Queue
import sqlite3
from threading import Event, Lock, Thread
from typing import Literal

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from benchmark.reporter import get_report, list_reports, report_path
from config import DATA_DIR, DB_PATH
from experiments.lab import LabConfig, run_lab
from models.client import OllamaBusy, OllamaClient, OllamaError, inference_busy, inference_slot
from models.registry import ModelRegistry
from persistence.chat_service import ChatService, HistoryError
from service.documents import DocumentLibrary, UPLOAD_LIMIT
from service.jobs import JobManager
from service.settings import Generate, NewConversation, Preferences, Question, Rename, Settings
from utils import system
from utils.logger import get_logger

logger = get_logger(__name__)
ORIGINS = [f"http://{host}:{port}" for host in ("localhost", "127.0.0.1") for port in (8000, 5173)]
DIST = Path(__file__).resolve().parents[1] / "frontend" / "dist"


def create_app(data_dir=None):
    folder = Path(data_dir or DATA_DIR)
    active = {}
    guard = Lock()
    jobs = JobManager(run_lab)

    @asynccontextmanager
    async def lifespan(app):
        folder.mkdir(parents=True, exist_ok=True)
        path = folder / "agent.sqlite3" if data_dir else DB_PATH
        app.state.chats = ChatService(db_path=path)
        app.state.prefs = Preferences(path)
        app.state.docs = DocumentLibrary(path, OllamaClient, ModelRegistry)
        yield
        with guard:
            for stop in active.values():
                stop.set()

    app = FastAPI(title="AURA — Local AI Research Studio", lifespan=lifespan, docs_url=None, redoc_url=None)
    app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["GET", "POST", "DELETE", "PATCH"],
                       allow_headers=["Content-Type"])
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "[::1]"])

    @app.middleware("http")
    async def local_browser(request: Request, call_next):
        origin = request.headers.get("origin")
        if origin and origin not in ORIGINS:
            return JSONResponse({"detail": "This workspace accepts local browser origins only."}, status_code=403)
        if request.method in {"POST", "PATCH"}:
            upload = request.url.path == "/api/documents"
            limit = UPLOAD_LIMIT + 65536 if upload else 1_048_576
            size = request.headers.get("content-length", "")
            if not size.isdecimal():
                return JSONResponse({"detail": "Content-Length required."}, status_code=411)
            if int(size) > limit:
                return JSONResponse({"detail": "Request exceeds the size limit."}, status_code=413)
        result = await call_next(request)
        result.headers["X-Content-Type-Options"] = "nosniff"
        result.headers["Referrer-Policy"] = "no-referrer"
        result.headers["X-Frame-Options"] = "DENY"
        result.headers["Content-Security-Policy"] = ("default-src 'self'; connect-src 'self'; script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; worker-src 'self' blob:; "
            "frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
        return result

    @app.exception_handler(KeyError)
    @app.exception_handler(FileNotFoundError)
    async def missing(request, exc):
        return JSONResponse({"detail": "Requested local record does not exist."}, status_code=404)

    @app.exception_handler(ValueError)
    async def invalid(request, exc):
        return JSONResponse({"detail": str(exc)}, status_code=422)

    @app.exception_handler(OllamaError)
    async def unavailable(request, exc):
        return JSONResponse({"detail": str(exc)}, status_code=409 if isinstance(exc, OllamaBusy) else 503)

    @app.exception_handler(HistoryError)
    async def history_error(request, exc):
        return JSONResponse({"detail": str(exc)}, status_code=409 if "changed during generation" in str(exc) else 500)

    @app.exception_handler(sqlite3.DatabaseError)
    async def database_error(request, exc):
        logger.exception("Local database error")
        return JSONResponse({"detail": "Local database error. Inspect the diagnostic log and restore a backup if needed."}, status_code=500)

    @app.get("/api/overview")
    def overview():
        metrics = system.telemetry()
        hardware = system.hardware()
        inventory = []
        problem = None
        try:
            for m in ModelRegistry().get_available_models():
                inventory.append(dict(name=m.tag, kind=m.kind, parameters=m.parameter_count,
                                      quantization=m.quantization, size_bytes=round(m.size_gb * 1024**3),
                                      digest=m.digest, running=m.running))
        except OllamaError as exc:
            problem = str(exc)
        total = metrics.get("ram_total_mib")
        used = metrics.get("ram_used_mib")
        with guard:
            generating = bool(active)
        return dict(connected=problem is None, error=problem, models=inventory,
                    hardware=dict(cpu=hardware.get("cpu"), ram_total_gb=total / 1024 if total else None,
                                  gpu=metrics.get("gpu_name"), os=hardware.get("os")),
                    metrics=dict(cpu_percent=metrics.get("cpu_percent"),
                                 ram_percent=100 * used / total if total and used is not None else None,
                                 gpu_used_mb=metrics.get("gpu_used_mib"), gpu_total_mb=metrics.get("gpu_total_mib")),
                    conversations=app.state.chats.list()[:5], reports=list_reports()[:5],
                    busy=generating or jobs.busy() or inference_busy())

    @app.get("/api/settings")
    def settings():
        return app.state.prefs.get()

    @app.patch("/api/settings")
    def update_settings(patch: Settings):
        return app.state.prefs.update(patch)

    @app.get("/api/conversations")
    def conversations():
        return app.state.chats.list()

    @app.post("/api/conversations", status_code=201)
    def new(body: NewConversation):
        return app.state.chats.create(body.title)

    @app.get("/api/conversations/{identifier}")
    def get(identifier: str):
        return app.state.chats.get(identifier)

    @app.patch("/api/conversations/{identifier}")
    def rename(identifier: str, body: Rename):
        app.state.chats.rename(identifier, body.title)
        return app.state.chats.get(identifier)

    @app.post("/api/conversations/{identifier}/clear")
    def clear(identifier: str):
        app.state.chats.clear(identifier)
        return app.state.chats.get(identifier)

    @app.delete("/api/conversations/{identifier}", status_code=204)
    def delete(identifier: str):
        app.state.chats.delete(identifier)

    @app.post("/api/conversations/{identifier}/stop")
    def stop(identifier: str):
        with guard:
            event = active.get(identifier)
            if event:
                event.set()
        return {"stopped": bool(event)}

    @app.post("/api/conversations/{identifier}/generate")
    async def generate(identifier: str, body: Generate):
        await asyncio.to_thread(app.state.chats.get, identifier)
        options = app.state.prefs.get().model_dump(exclude={"log_level", "low_effects"})
        options.update(body.model_dump(exclude_unset=True))
        if not body.regenerate and not body.prompt.strip():
            raise HTTPException(422, "Enter a prompt.")
        cancel = Event()
        with guard:
            if active or jobs.busy():
                raise HTTPException(409, "An inference task is already running.")
            active[identifier] = cancel
        queue = Queue(maxsize=32)
        finished = Event()

        def publish(item):
            while not cancel.is_set():
                try:
                    queue.put(item, timeout=.1)
                    return
                except Full:
                    continue

        def produce():
            try:
                for item in app.state.chats.stream(identifier, **options, cancel=cancel, on_usage=publish):
                    if item["type"] == "token":
                        item = {"type": "text", "text": item["text"]}
                    publish(item)
                    if cancel.is_set():
                        break
            except Exception as exc:
                logger.warning("Chat generation ended: %s", type(exc).__name__)
                publish({"type": "error", "error": str(exc)})
            finally:
                finished.set()
                with guard:
                    active.pop(identifier, None)

        async def consume():
            Thread(target=produce, name="local-chat", daemon=True).start()
            try:
                while True:
                    try:
                        event = await asyncio.to_thread(queue.get, True, .15)
                    except Empty:
                        if finished.is_set():
                            break
                        continue
                    yield json.dumps(event, ensure_ascii=False) + "\n"
            finally:
                cancel.set()

        return StreamingResponse(consume(), media_type="application/x-ndjson",
                                 headers={"Cache-Control": "no-store"})

    @app.post("/api/jobs", status_code=202)
    def start(config: LabConfig):
        with guard:
            if active:
                raise HTTPException(409, "A conversation is generating.")
            try:
                return jobs.start(config)
            except RuntimeError as exc:
                raise HTTPException(409, str(exc)) from exc

    @app.get("/api/jobs/{identifier}")
    def job(identifier: str):
        return jobs.get(identifier)

    @app.get("/api/reports")
    def reports():
        return list_reports()

    @app.get("/api/reports/{identifier}")
    def report(identifier: str):
        return get_report(identifier)

    @app.get("/api/reports/{identifier}/export/{extension}")
    def export(identifier: str, extension: Literal["json", "md", "csv"]):
        path = report_path(identifier, extension)
        if not path.is_file():
            raise HTTPException(404, "Report file unavailable.")
        return FileResponse(path, filename=path.name)

    @app.get("/api/documents")
    def documents():
        return app.state.docs.list()

    @app.post("/api/documents", status_code=201)
    def upload(file: UploadFile = File()):
        with inference_slot():
            return app.state.docs.add(file.filename or "", file.file.read(UPLOAD_LIMIT + 1))

    @app.delete("/api/documents/{identifier}", status_code=204)
    def remove_document(identifier: str):
        app.state.docs.remove(identifier)

    @app.post("/api/documents/ask")
    def ask(body: Question):
        with inference_slot():
            return app.state.docs.ask(body.model, body.question, body.document_ids)

    if DIST.is_dir():
        app.mount("/", StaticFiles(directory=DIST, html=True), name="dashboard")
    else:
        @app.get("/")
        def setup():
            return {"detail": "Build the dashboard in frontend with npm ci and npm run build, then restart the backend."}
    return app


app = create_app()

