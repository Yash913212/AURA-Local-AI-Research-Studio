"""Discover exact local tags and cache immutable show metadata by Ollama digest."""
from dataclasses import dataclass, field
from functools import lru_cache

from models.client import OllamaClient, OllamaError


@dataclass
class ModelInfo:
    name: str
    tag: str
    size_gb: float
    parameter_count: str
    quantization: str
    is_available: bool
    details: dict = field(default_factory=dict)
    digest: str = ""
    kind: str = "unknown"
    running: bool | None = None


def _show_details(client, tag):
    result = client.request("/api/show", {"model": tag})
    metadata = result.get("model_info") or {}
    # Arrays of vocabulary tokens/merges in verbose show are unnecessary.
    model_info = {k: v for k, v in metadata.items() if isinstance(v, (str, int, float, bool))}
    return {**(result.get("details") or {}), "model_info": model_info,
            "capabilities": result.get("capabilities") or [],
            "thinking": result.get("thinking") or {},
            "remote": bool(result.get("remote_model") or result.get("remote_host") or
                           result.get("remote") or metadata.get("general.remote_host")),
            "template": result.get("template"), "parameters": result.get("parameters")}


@lru_cache(maxsize=100)
def _cached_show(tag, digest):
    return _show_details(OllamaClient(), tag)


def _model(client, item, running=None):
    tag = item.get("model") or item.get("name")
    if not isinstance(tag, str) or not tag:
        raise OllamaError("Installed model entry has no tag.")
    digest = item.get("digest", "")
    shown = (_cached_show(tag, digest) if type(client) is OllamaClient and digest
             else _show_details(client, tag))
    details = {**(item.get("details") or {}), **shown}
    capabilities = details["capabilities"]
    remote = details["remote"] or bool(item.get("remote_model") or item.get("remote_host")) or tag.endswith(":cloud")
    kind = "unknown"
    if not remote:
        if "completion" in capabilities:
            kind = "chat"
        elif "embedding" in capabilities:
            kind = "embedding"
    return ModelInfo(tag, tag, item.get("size", 0) / 1024**3,
                     details.get("parameter_size") or "unknown",
                     details.get("quantization_level") or "unknown", not remote, details,
                     digest, kind, tag in running if running is not None else None)


def checked_model(client, tag):
    for item in client.request("/api/tags").get("models", []):
        if tag == (item.get("model") or item.get("name")):
            return _model(client, item)
    raise OllamaError(f"Model '{tag}' is not installed. Select an exact tag from the Models list.")


class ModelRegistry:
    def __init__(self, client=None):
        client = client or OllamaClient()
        tags = client.request("/api/tags").get("models", [])
        try:
            running = {item.get("model") or item.get("name") for item in client.request("/api/ps").get("models", [])}
        except OllamaError:
            running = None
        self._models = {}
        for item in tags:
            model = _model(client, item, running)
            self._models[model.name] = model

    def get_available_models(self):
        return [m for m in self._models.values() if m.is_available]

    def get_model_info(self, name):
        return self._models.get(name)

    def get_model_tag(self, name):
        return name if self.is_available(name) else None

    def is_available(self, name):
        info = self.get_model_info(name)
        return bool(info and info.is_available)

    def list_names(self):
        return list(self._models)

    def list_available_names(self):
        return [m.name for m in self.get_available_models() if m.kind == "chat"]
