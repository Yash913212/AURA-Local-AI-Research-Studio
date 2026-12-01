"""Explicit opt-in checks using only models already installed on this machine."""
from contextlib import closing

import threading

import pytest

from models.client import GenerationStopped, OllamaClient
from models.registry import ModelRegistry
from persistence.chat_service import ChatService

pytestmark = pytest.mark.live


def test_real_chat_memory_metrics_and_stop(tmp_path):
    registry = ModelRegistry()
    candidates = [m for m in registry.get_available_models() if m.kind == "chat"]
    if not candidates:
        pytest.skip("No installed chat models")
    tag = min(candidates, key=lambda m:m.size_gb).tag
    service = ChatService(tmp_path / "live.sqlite")
    ident = service.create()["id"]
    first = list(service.stream(ident,tag,"My favorite color is purple. Remember that and reply OK.",
                                temperature=0,num_predict=20))
    second = list(service.stream(ident,tag,"What is my favorite color? Give the color in one word.",
                                 temperature=0,num_predict=32))
    state = service.get(ident)
    assert len(state["messages"]) == 4
    assert "PURPLE" in state["messages"][-1]["content"].upper()
    for done in (first[-1],second[-1]):
        assert done["type"] == "done" and done["metrics"]["tokens_generated"] > 0
        assert done["metrics"]["tokens_per_sec"] > 0
        assert 0 < done["metrics"]["time_to_first"] <= done["metrics"]["total_duration"]
    stop = threading.Event()
    with closing(service.stream(ident,tag,"Write 500 numbered lines.",cancel=stop)) as events:
        assert next(events)["type"] == "token"
        stop.set()
        with pytest.raises(GenerationStopped):
            list(events)
    assert service.get(ident) == state


def test_real_embedding_shape():
    inventory = ModelRegistry().get_available_models()
    model = next((m for m in inventory if m.kind == "embedding"),None)
    if model is None:
        pytest.skip("No installed embedding model")
    vectors = OllamaClient().embed(model.tag,["A local test document.", "An unrelated local passage."])
    assert len(vectors) == 2 and len(vectors[0]) > 1 and vectors[0] != vectors[1]


