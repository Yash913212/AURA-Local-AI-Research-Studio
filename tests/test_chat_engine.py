import contextlib
import sqlite3
import threading
from types import SimpleNamespace

import pytest

import config
from models.client import (GenerationStopped, InferenceResult, OllamaBusy, OllamaClient,
                           OllamaError, _failure, inference_slot)
from models.registry import ModelRegistry
from persistence.chat_service import ChatService, ConversationMissing, HistoryError


class LocalStub(OllamaClient):
    def __init__(self, chunks=None):
        self.messages = []
        self.chunks = chunks if chunks is not None else [
            {"message": {"content": ""}},
            {"message": {"content": "Answer"}},
            {"done": True, "message": {}, "eval_count": 2, "eval_duration": 500_000_000,
             "prompt_eval_count": 8, "prompt_eval_duration": 100_000_000, "load_duration": 10_000_000}
        ]

    def request(self, path, payload=None):
        if path == "/api/tags":
            return {"models": [{"name":tag,"size":1000,"digest":tag} for tag in ["chat:a","embed:b","remote:cloud"]]}
        if path == "/api/ps":
            return {"models":[{"name":"chat:a"}]}
        if path == "/api/show":
            return {"capabilities":["embedding"] if payload["model"] == "embed:b" else ["completion"]}
        if path == "/api/embed":
            return {"embeddings":[[0.4, 0.2]]}
        raise AssertionError(path)

    def _chunks(self, payload, cancel):
        self.messages.append(payload["messages"])
        yield from self.chunks


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)


@pytest.fixture
def service(tmp_path):
    return ChatService(tmp_path / "test.sqlite", LocalStub())


def test_registry_and_measurements():
    client = LocalStub()
    registry = ModelRegistry(client)
    assert [(m.name,m.kind,m.running) for m in registry.get_available_models()] == [
        ("chat:a","chat",True),("embed:b","embedding",False)]
    assert registry.list_available_names() == ["chat:a"]
    result = client.chat("chat:a","Q")
    assert result.content == "Answer"
    assert 0 <= result.time_to_first <= result.total_duration
    assert (result.tokens_per_sec,result.prompt_tokens_per_sec,result.load_seconds) == (4,80,.01)
    assert list(client.chat_stream("chat:a","Q")) == ["Answer"]
    assert client.embed("embed:b",["sample"]) == [[0.4,0.2]]


@pytest.mark.parametrize("tag",["chat","unknown:1","embed:b","remote:cloud"])
def test_invalid_model_never_infers(tag):
    client = LocalStub()
    with pytest.raises(OllamaError):
        client.chat(tag,"hello")
    assert not client.messages


def test_missing_metadata_stays_unavailable():
    result = LocalStub([{"done":True,"message":{"content":"ok"}}]).chat("chat:a","Q")
    assert result.tokens_per_sec is result.prompt_tokens is result.load_seconds is None


def test_real_time_to_first_visible_text(monkeypatch):
    import models.client as module
    clock = iter([10.0,10.25,10.75])
    monkeypatch.setattr(module.time, "perf_counter", lambda: next(clock))
    result = LocalStub().chat("chat:a","Q")
    assert result.time_to_first == .25 and result.total_duration == .75


def test_saved_sequence_and_regenerate(service):
    ident = service.create()["id"]
    list(service.stream(ident,"chat:a","first",system_prompt="sys"))
    list(service.stream(ident,"chat:a","second",system_prompt="sys"))
    assert [m["content"] for m in service.client.messages[-1]] == ["sys","first","Answer","second"]
    service.client.chunks = [{"done":True,"message":{"content":"Replacement"}}]
    list(service.stream(ident,"chat:a",regenerate=True,system_prompt="sys"))
    restored = ChatService(service.path).get(ident)
    assert restored["title"] == "first"
    assert [m["content"] for m in restored["messages"]] == ["first","Answer","second","Replacement"]
    assert len(service.list()) == 1
    assert service.rename(ident,"Research")["title"] == "Research"
    assert not service.clear(ident)["messages"]
    assert service.list()[0]["message_count"] == 0
    service.delete(ident)
    with pytest.raises(ConversationMissing):
        service.get(ident)


@pytest.mark.parametrize("method",["close","cancel","broken"])
def test_stopped_generation_or_retry_keeps_last_pair(service, method):
    ident = service.create()["id"]
    list(service.stream(ident,"chat:a","first"))
    cancel = threading.Event()
    before = service.get(ident)
    if method == "broken":
        service.client.chunks = [{"message":{"content":"partial"}}]
    with contextlib.closing(service.stream(ident,"chat:a",regenerate=True,cancel=cancel)) as events:
        assert next(events)["type"] == "token"
        if method == "cancel":
            cancel.set()
            with pytest.raises(GenerationStopped):
                next(events)
        if method == "broken":
            with pytest.raises(OllamaError):
                next(events)
    assert service.get(ident) == before


def test_context_truncates_pairs_and_retains_database(service):
    ident = service.create()["id"]
    for prompt in ["a" * 50,"b" * 50,"c"]:
        list(service.stream(ident,"chat:a",prompt,num_ctx=128,num_predict=24,system_prompt="sys"))
    assert [m["content"] for m in service.client.messages[-1]] == ["sys","c"]
    assert len(service.get(ident)["messages"]) == 6
    with pytest.raises(ValueError):
        list(service.stream(ident,"chat:a","X" * 200,num_ctx=128,num_predict=24))
    list(service.stream(ident,"chat:a","last",history_turns=1))
    assert [m["content"] for m in service.client.messages[-1]] == ["c","Answer","last"]


def test_conflicting_history_edit_wins(service):
    ident = service.create()["id"]
    with contextlib.closing(service.stream(ident,"chat:a","question")) as events:
        next(events)
        service.clear(ident)
        with pytest.raises(HistoryError,match="changed"):
            next(events)
    assert service.get(ident)["messages"] == []


def test_corrupt_metrics_and_empty_input(service):
    ident = service.create()["id"]
    with pytest.raises(ValueError,match="non-empty"):
        list(service.stream(ident,"chat:a"," "))
    list(service.stream(ident,"chat:a","hello"))
    with sqlite3.connect(service.path) as db:
        db.execute("UPDATE chat_turns SET metrics='wrong'")
    with pytest.raises(HistoryError,match="unreadable"):
        service.get(ident)


def test_concurrent_slot(tmp_path):
    errors = []
    def another():
        try:
            with inference_slot():
                pytest.fail("busy slot acquired")
        except OllamaBusy as exc:
            errors.append(str(exc))
    with inference_slot(), inference_slot():
        t = threading.Thread(target=another)
        t.start()
        t.join()
    assert errors
    with sqlite3.connect(tmp_path / "inference-lock.sqlite3") as db:
        db.execute("BEGIN IMMEDIATE")
        with pytest.raises(OllamaBusy):
            with inference_slot():
                pass


def test_network_errors_and_oom(monkeypatch):
    import httpx
    def fail(*args,**kwargs):
        raise httpx.ConnectTimeout("offline")
    monkeypatch.setattr(httpx.Client,"get",fail)
    with pytest.raises(OllamaError,match="timed out"):
        OllamaClient().version()
    assert "Insufficient memory" in str(_failure("cuda error: out of memory"))

def test_cached_prompt_speed():
    client = LocalStub([{"done":True, "message":{"content":"OK"}, "prompt_eval_count":10,
                         "prompt_eval_cached_count":8, "prompt_eval_duration":100_000_000}])
    answer = client.chat("chat:a","Q")
    assert answer.prompt_tokens == 10 and answer.cached_prompt_tokens == 8
    assert answer.prompt_tokens_per_sec == 20


def test_cancel_interrupts_idle_socket_while_waiting_for_headers(monkeypatch):
    """A blocked read must wake when Stop is pressed even if no chunk arrives."""
    import http.client
    import socket
    shutdown = threading.Event()
    cancelled = threading.Event()
    class IdleConnection:
        def __init__(self,*args,**kwargs):
            self.sock = self
        def connect(self):
            pass
        def settimeout(self, value):
            pass
        def request(self, *args, **kwargs):
            pass
        def getresponse(self):
            cancelled.set()
            if not shutdown.wait(1):
                pytest.fail("Cancellation did not shut down the idle socket")
            raise http.client.RemoteDisconnected()
        def shutdown(self, mode):
            assert mode == socket.SHUT_RDWR
            shutdown.set()
        def close(self):
            pass
    monkeypatch.setattr(http.client,"HTTPConnection",IdleConnection)
    with pytest.raises(GenerationStopped):
        list(OllamaClient()._chunks({},cancelled))

def test_suspended_generator_keeps_model_slot_on_same_thread():
    client = LocalStub()
    with contextlib.closing(client.chat_stream("chat:a","first")) as active:
        assert next(active) == "Answer"
        with pytest.raises(OllamaBusy):
            client.chat("chat:a","second")
    assert client.chat("chat:a","second").content == "Answer"

def test_inference_exclusion_between_two_python_processes(tmp_path):
    import os
    import subprocess
    import sys
    worker = (
        "from models.client import inference_slot, OllamaBusy\n"
        "try:\n"
        "    with inference_slot(): pass\n"
        "except OllamaBusy:\n"
        "    print('busy')\n"
    )
    with inference_slot():
        result = subprocess.run([sys.executable,"-c",worker],check=True,capture_output=True,
                                text=True,timeout=10,env={**os.environ,"OFFLINE_AGENT_DATA":str(tmp_path)})
    assert result.stdout.strip() == "busy"

def test_live_progress_counts_only_reported_tokens():
    client = LocalStub([
        {"message":{"content":"many words in this chunk"}, "logprobs":[{"token":"x"}]},
        {"message":{"content":" with more text"}},
        {"done":True, "message":{}, "eval_count":3, "eval_duration":10000000},
    ])
    usage = []
    events = list(client.stream("chat:a", [{"role":"user","content":"hi"}], on_usage=usage.append))
    assert [item["tokens"] for item in usage] == [1]
    assert usage[0]["received_tokens_per_second"] > 0
    assert events[-1].tokens_generated == 3


def test_optional_logprobs_falls_back_before_output():
    class NoRecords(LocalStub):
        def _chunks(self, payload, cancel):
            if payload.get("logprobs"):
                raise OllamaError("model does not support logprobs")
            yield from super()._chunks(payload, cancel)
    events = list(NoRecords().stream("chat:a", [{"role":"user","content":"hi"}], on_usage=lambda _: pytest.fail()))
    assert events[-1].content == "Answer"
