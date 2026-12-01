from threading import Event
import config

import pytest
from fastapi.testclient import TestClient

from service import api
from models.client import InferenceResult, OllamaError


@pytest.fixture
def web(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)
    monkeypatch.setattr(api, "list_reports", lambda: [])
    monkeypatch.setattr(api.system, "telemetry", lambda: {"cpu_percent": 5, "ram_used_mib": 1024, "ram_total_mib": 4096})
    monkeypatch.setattr(api.system, "hardware", lambda: {"cpu": "test cpu"})
    app = api.create_app(tmp_path)
    with TestClient(app, base_url="http://127.0.0.1:8000") as client:
        yield client


def test_offline_overview_and_local_origins(web, monkeypatch):
    def down():
        raise OllamaError("Ollama offline")
    monkeypatch.setattr(api, "ModelRegistry", down)
    data = web.get("/api/overview").json()
    assert data["connected"] is False and "offline" in data["error"]
    assert data["metrics"]["ram_percent"] == 25 and data["models"] == []
    assert web.post("/api/conversations", headers={"Origin":"https://elsewhere.invalid"}, json={}).status_code == 403
    assert web.get("/api/settings", headers={"Host":"elsewhere.invalid"}).status_code == 400
    response = web.options("/api/conversations", headers={"Origin":"http://localhost:5173", "Access-Control-Request-Method":"POST"})
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_chat_ndjson_lifecycle(web):
    class Client:
        def stream(self, model, messages, **kwargs):
            yield "hello"
            yield InferenceResult("hello", model, tokens_generated=1, time_to_first=.1)
    web.app.state.chats.client = Client()
    record = web.post("/api/conversations", json={}).json()
    endpoint = "/api/conversations/" + record["id"]
    events = web.post(endpoint + "/generate", json={"model":"local","prompt":"Hi"}).text.splitlines()
    import json
    assert [json.loads(line)["type"] for line in events] == ["text","done"]
    assert web.get(endpoint).json()["messages"][-1]["content"] == "hello"
    assert web.patch(endpoint, json={"title":"Saved"}).json()["title"] == "Saved"
    assert web.post(endpoint + "/generate", json={"model":"local","prompt":" "}).status_code == 422
    assert web.post(endpoint + "/clear", json={}).json()["messages"] == []
    assert web.delete(endpoint).status_code == 204
    assert web.get(endpoint).status_code == 404


def test_settings_and_upload_validation(web):
    assert web.patch("/api/settings", json={"temperature":.45}).json()["temperature"] == .45
    assert web.patch("/api/settings", json={"low_effects": True}).json()["temperature"] == .45
    assert web.patch("/api/settings", json={"log_level":"BAD"}).status_code == 422
    assert web.post("/api/documents", files={"file":("x.html", b"<p>no</p>")}).status_code == 422
    assert web.post("/api/jobs", json={"count":-1}).status_code == 422
    assert web.get("/api/reports/invalid").status_code == 422


def test_job_progress_and_busy_guard():
    from service.jobs import JobManager
    from time import monotonic, sleep
    started, finish = Event(), Event()
    def run(config, progress):
        progress({"completed":1, "total":2, "model":"fixture", "row":{"latency":.2}})
        started.set()
        assert finish.wait(5)
        return {"id":"saved"}
    manager = JobManager(run)
    job = manager.start({})["id"]
    assert started.wait(5) and manager.get(job)["completed"] == 1
    with pytest.raises(RuntimeError):
        manager.start({})
    finish.set()
    deadline = monotonic() + 5
    while manager.busy() and monotonic() < deadline:
        sleep(.01)
    assert manager.get(job)["report_id"] == "saved"

