"""Opt-in local Ollama integration, deliberately using a temporary database."""


import pytest

import config
from models.client import OllamaClient
from models.registry import ModelRegistry
from persistence.chat_service import ChatService
from service.documents import DocumentLibrary

pytestmark = pytest.mark.live


def test_live_multiturn_and_retrieval(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)
    inventory = ModelRegistry().get_available_models()
    chat_models = sorted((m for m in inventory if m.kind == "chat"), key=lambda m: m.size_gb)
    assert chat_models, "Install a local conversational model first."
    model = next((m.tag for m in chat_models if m.tag == "llama3.2:3b"), chat_models[0].tag)
    chats = ChatService(tmp_path / "chat.db")
    identifier = chats.create()["id"]
    fact = "wombat"
    for prompt in [f"My favorite animal is the {fact}. What is my favorite animal?", "What was my favorite animal in the previous message?"]:
        events = list(chats.stream(identifier, model, prompt, temperature=0, num_predict=64))
        assert events[-1]["type"] == "done"
        assert events[-1]["metrics"]["tokens_generated"] > 0
        assert events[-1]["metrics"]["time_to_first"] > 0
    messages = chats.get(identifier)["messages"]
    assert [m["role"] for m in messages] == ["user", "assistant"] * 2
    assert fact in messages[-1]["content"].lower(), messages[-1]["content"]
    assert messages[-1]["metrics"]["history_turns_used"] == 1

    library = DocumentLibrary(tmp_path / "rag.db", OllamaClient, ModelRegistry)
    document = library.add("fixture.txt", b"The optics cart is stored in room Indigo. Its owner is Mika.")
    result = library.ask(model, "In which room is the optics cart stored?", [document["id"]])
    assert "indigo" in result["answer"].lower(), result["answer"]
    assert result["sources"][0]["name"] == "fixture.txt"
    library.remove(document["id"])
    assert not library.list()




def test_live_api_job_and_exports(tmp_path, monkeypatch):
    import time
    from fastapi.testclient import TestClient
    from service.api import create_app

    monkeypatch.setattr(config, "REPORTS_DIR", tmp_path / "reports")
    # Keep the shared inference lease in its regular workspace for this live test.
    with TestClient(create_app(tmp_path), base_url="http://127.0.0.1:8000") as client:
        view = client.get("/api/overview").json()
        assert view["connected"]
        tag = min((m for m in view["models"] if m["kind"] == "chat"), key=lambda m: m["size_bytes"])["name"]
        result = client.post("/api/jobs", json={"kind":"benchmark", "models":[tag], "warmups":0,
                            "max_tokens":16, "custom_prompts":["Respond with the word blue."]})
        assert result.status_code == 202, result.text
        deadline = time.monotonic() + 120
        while time.monotonic() < deadline:
            job = client.get("/api/jobs/" + result.json()["id"]).json()
            if job["status"] != "running":
                break
            time.sleep(.2)
        assert job["status"] == "completed", job
        link = "/api/reports/" + job["report_id"]
        report = client.get(link).json()
        assert report["total"] == 1 and report["rows"][0]["success"], report
        for fmt in ("json","md","csv"):
            download = client.get(link + "/export/" + fmt)
            assert download.status_code == 200 and "attachment;" in download.headers["content-disposition"]
        assert client.get("/api/reports").json()[0]["id"] == report["id"]
