"""Local Ollama transport. Only complete streams produce an InferenceResult."""
from __future__ import annotations

import contextlib
from dataclasses import dataclass
import http.client
import json
import math
import socket
import threading
import time

import httpx

import config


class OllamaError(RuntimeError):
    """The local inference service could not complete a request."""


class OllamaBusy(OllamaError):
    """A local workload already owns the inference slot."""


class GenerationStopped(OllamaError):
    """Generation was cancelled before the turn was saved."""


@dataclass
class InferenceResult:
    content: str
    model: str
    tokens_generated: int | None = None
    total_duration: float | None = None
    time_to_first: float | None = None
    tokens_per_sec: float | None = None
    prompt_tokens: int | None = None
    prompt_tokens_per_sec: float | None = None
    load_seconds: float | None = None
    done_reason: str | None = None
    cached_prompt_tokens: int | None = None


_process_slot = threading.Lock()
_owner = threading.local()


@contextlib.contextmanager
def inference_slot():
    """Fail fast across threads and processes. A lab may nest calls on its worker."""
    if getattr(_owner, "active", False):
        yield
        return
    if not _process_slot.acquire(blocking=False):
        raise OllamaBusy("Another inference is running. Retry after it finishes.")
    try:
        config.DATA_DIR.mkdir(parents=True, exist_ok=True)
        # Separate SQLite file: experiment leases never block chat history reads/writes.
        import sqlite3
        with contextlib.closing(sqlite3.connect(config.DATA_DIR / "inference-lock.sqlite3", timeout=0)) as db:
            try:
                db.execute("BEGIN IMMEDIATE")
            except sqlite3.OperationalError as exc:
                if exc.sqlite_errorcode in (sqlite3.SQLITE_BUSY, sqlite3.SQLITE_LOCKED):
                    raise OllamaBusy("Another local workload owns the inference slot.") from exc
                raise
            _owner.active = True
            try:
                yield
            finally:
                _owner.active = False
                db.rollback()
    finally:
        _process_slot.release()


@contextlib.contextmanager
def _model_request():
    """A caller can own a whole lab while admitting only one active model call."""
    with inference_slot():
        if getattr(_owner, "generating", False):
            raise OllamaBusy("Finish or close the current inference before starting another.")
        _owner.generating = True
        try:
            yield
        finally:
            _owner.generating = False


def inference_busy():
    """Read local worker state without contending with inference for its lease."""
    return _process_slot.locked()


def _failure(message: str) -> OllamaError:
    message = str(message)[:500]
    if any(fragment in message.lower() for fragment in (
            "out of memory", "requires more system memory", "unable to allocate", "cuda error: out of memory")):
        return OllamaError(f"Insufficient memory. Reduce context, select CPU mode, or choose a smaller model. Ollama: {message}")
    return OllamaError(message)


def checked_options(temperature, num_ctx, num_predict, num_gpu=None):
    if not isinstance(temperature, (float, int)) or not 0 <= temperature <= 2:
        raise ValueError("Temperature must be between 0 and 2.")
    if type(num_ctx) is not int or not 128 <= num_ctx <= 131072:
        raise ValueError("Context must be between 128 and 131072 tokens.")
    if type(num_predict) is not int or not 1 <= num_predict < num_ctx:
        raise ValueError("Output token limit must be positive and smaller than context.")
    options = {"temperature": temperature, "num_ctx": num_ctx, "num_predict": num_predict}
    if num_gpu is not None:
        if type(num_gpu) is not int or not 0 <= num_gpu <= 999:
            raise ValueError("GPU layers must be between 0 and 999, or automatic.")
        options["num_gpu"] = num_gpu
    return options


def _rate(count, duration_ns):
    return count * 1e9 / duration_ns if count is not None and duration_ns and duration_ns > 0 else None


def _numbers(raw, key):
    value = raw.get(key)
    if value is None:
        return None
    if type(value) is not int or value < 0:
        raise OllamaError(f"Invalid Ollama metadata field: {key}")
    return value


class OllamaClient:
    def request(self, path, payload=None):
        """A fixed loopback host, disabled environment proxies, and no redirects."""
        try:
            with httpx.Client(base_url=config.OLLAMA_HOST, trust_env=False,
                              timeout=httpx.Timeout(config.OLLAMA_TIMEOUT, connect=3)) as http:
                response = http.get(path) if payload is None else http.post(path, json=payload)
                if response.is_error:
                    try:
                        detail = response.json().get("error", response.reason_phrase)
                    except (ValueError, AttributeError):
                        detail = response.reason_phrase
                    raise _failure(f"Ollama {response.status_code}: {detail}")
                data = response.json()
                if not isinstance(data, dict):
                    raise ValueError("Expected a JSON object.")
                if data.get("error"):
                    raise _failure(data["error"])
                return data
        except httpx.TimeoutException as exc:
            raise OllamaError("The local Ollama service timed out.") from exc
        except httpx.HTTPError as exc:
            raise OllamaError("Cannot reach local Ollama on port 11434. Start Ollama and retry.") from exc
        except ValueError as exc:
            raise OllamaError("Malformed JSON from local Ollama.") from exc

    def version(self):
        return self.request("/api/version")["version"]

    def require_model(self, tag, capability):
        from models.registry import checked_model
        info = checked_model(self, tag)
        also_embeds = (info.kind == "chat" and capability == "embedding"
                       and "embedding" in info.details["capabilities"])
        if info.kind != capability and not also_embeds:
            raise OllamaError(f"{tag} is unavailable for {capability} inference (kind: {info.kind}).")
        return info

    def _chunks(self, payload, cancel):
        # HTTPConnection exposes the active socket, allowing Stop to interrupt a
        # header wait (model loading) as well as a body read (token generation).
        connection = http.client.HTTPConnection("127.0.0.1", 11434, timeout=3)
        finished = threading.Event()
        watcher = None
        try:
            connection.connect()
            sock = connection.sock
            sock.settimeout(config.OLLAMA_TIMEOUT)
            if cancel is not None:
                def interrupt():
                    while not finished.wait(0.08):
                        if cancel.is_set():
                            with contextlib.suppress(OSError):
                                sock.shutdown(socket.SHUT_RDWR)
                            return
                watcher = threading.Thread(target=interrupt, daemon=True, name="ollama-stop")
                watcher.start()
            connection.request("POST", "/api/chat", json.dumps(payload).encode(), {"Content-Type": "application/json"})
            with connection.getresponse() as response:
                if response.status != 200:
                    body = response.read(8192)
                    try:
                        detail = json.loads(body).get("error", response.reason)
                    except (ValueError, AttributeError):
                        detail = response.reason
                    raise _failure(f"Ollama {response.status}: {detail}")
                for line in response:
                    if cancel is not None and cancel.is_set():
                        raise GenerationStopped("Generation stopped.")
                    if line.strip():
                        chunk = json.loads(line)
                        if not isinstance(chunk, dict):
                            raise ValueError("Expected an NDJSON object.")
                        if chunk.get("error"):
                            raise _failure(chunk["error"])
                        yield chunk
        except (OSError, http.client.HTTPException, ValueError) as exc:
            if cancel is not None and cancel.is_set():
                raise GenerationStopped("Generation stopped.") from exc
            if isinstance(exc, TimeoutError):
                raise OllamaError("Local model timed out during generation.") from exc
            raise OllamaError(f"Local Ollama stream failed: {exc}") from exc
        finally:
            finished.set()
            connection.close()
            if watcher is not None:
                watcher.join(timeout=0.5)

    def _chat_frames(self, payload, cancel, request_token_records):
        if not request_token_records:
            yield from self._chunks(payload, cancel)
            return
        received = False
        try:
            for frame in self._chunks({**payload, "logprobs": True}, cancel):
                received = True
                yield frame
        except OllamaError as exc:
            message = str(exc).lower()
            unsupported = "logprob" in message and any(
                word in message for word in ("support", "unknown", "unrecognized")
            )
            if received or not unsupported:
                raise
            yield from self._chunks(payload, cancel)

    def stream(self, model_tag, messages, *, temperature=0.7, num_ctx=2048, num_predict=256,
               num_gpu=None, format_schema=None, cancel=None, on_usage=None):
        """Yield content strings followed by exactly one terminal InferenceResult."""
        options = checked_options(temperature, num_ctx, num_predict, num_gpu)
        if cancel is not None and cancel.is_set():
            raise GenerationStopped("Generation stopped.")
        with _model_request():
            info = self.require_model(model_tag, "chat")
            payload = {"model": model_tag, "messages": messages, "stream": True, "options": options}
            thinking_values = (info.details.get("thinking") or {}).get("values")
            if "thinking" in info.details.get("capabilities", []) and (
                    thinking_values is None or False in thinking_values):
                payload["think"] = False
            if format_schema is not None:
                payload["format"] = format_schema
            first = None
            parts = []
            started = time.perf_counter()
            received_tokens = 0
            last_update = started
            with contextlib.closing(self._chat_frames(payload, cancel, on_usage is not None)) as chunks:
                for chunk in chunks:
                    ended = time.perf_counter() if chunk.get("done") is True else None
                    message = chunk.get("message", {})
                    if not isinstance(message, dict):
                        raise OllamaError("Malformed message in Ollama stream.")
                    content = message.get("content", "")
                    if not isinstance(content, str):
                        raise OllamaError("Malformed content in Ollama stream.")
                    if content:
                        if first is None:
                            first = (ended if ended is not None else time.perf_counter()) - started
                        parts.append(content)
                        yield content
                    records = chunk.get("logprobs")
                    if on_usage is not None and isinstance(records, list) and records:
                        received_tokens += sum(isinstance(record, dict) and isinstance(record.get("token"), str)
                                               for record in records)
                        now = ended if ended is not None else time.perf_counter()
                        if received_tokens and now > started and (now - last_update >= 0.12 or received_tokens == 1):
                            on_usage({"type": "usage", "tokens": received_tokens,
                                      "received_tokens_per_second": received_tokens / (now - started)})
                            last_update = now
                    if ended is not None:
                        if cancel is not None and cancel.is_set():
                            raise GenerationStopped("Generation stopped.")
                        tokens = _numbers(chunk, "eval_count")
                        prompt_tokens = _numbers(chunk, "prompt_eval_count")
                        cached = _numbers(chunk, "prompt_eval_cached_count")
                        uncached = max(0, prompt_tokens - (cached or 0)) if prompt_tokens is not None else None
                        load = _numbers(chunk, "load_duration")
                        yield InferenceResult(
                            content="".join(parts), model=model_tag,
                            tokens_generated=tokens, total_duration=ended - started,
                            time_to_first=first, tokens_per_sec=_rate(tokens, _numbers(chunk,"eval_duration")),
                            prompt_tokens=prompt_tokens,
                            prompt_tokens_per_sec=_rate(uncached, _numbers(chunk,"prompt_eval_duration")),
                            cached_prompt_tokens=cached,
                            load_seconds=load / 1e9 if load is not None else None,
                            done_reason=chunk.get("done_reason"),
                        )
                        return
            if cancel is not None and cancel.is_set():
                raise GenerationStopped("Generation stopped.")
            raise OllamaError("Ollama closed the stream before the final metrics arrived.")

    @staticmethod
    def _messages(prompt, system_prompt):
        if not prompt.strip():
            raise ValueError("Enter a non-empty prompt.")
        messages = [{"role": "system", "content": system_prompt}] if system_prompt else []
        return [*messages, {"role": "user", "content": prompt}]

    def chat(self, model_tag, prompt, temperature=0.7, system_prompt="", format_schema=None, **options):
        with contextlib.closing(self.stream(model_tag, self._messages(prompt, system_prompt),
                                           temperature=temperature, format_schema=format_schema, **options)) as events:
            for event in events:
                if isinstance(event, InferenceResult):
                    return event
        raise OllamaError("Ollama returned no result.")

    def chat_stream(self, model_tag, prompt, temperature=0.7, system_prompt="", **options):
        with contextlib.closing(self.stream(model_tag, self._messages(prompt, system_prompt),
                                           temperature=temperature, **options)) as events:
            for event in events:
                if isinstance(event, str):
                    yield event

    def warm_up(self, model_tag, **options):
        return self.chat(model_tag, "Hi", **{**options, "num_predict": 1})

    def unload(self, model_tag):
        with _model_request():
            self.require_model(model_tag, "chat")
            self.request("/api/generate", {"model": model_tag, "keep_alive": 0, "stream": False})

    def embed(self, model_tag, texts):
        if not texts or any(not isinstance(t,str) or not t.strip() for t in texts):
            raise ValueError("Provide non-empty passages for embedding.")
        with _model_request():
            self.require_model(model_tag, "embedding")
            vectors = self.request("/api/embed", {"model": model_tag, "input": texts, "truncate": False}).get("embeddings")
            if not isinstance(vectors, list) or len(vectors) != len(texts) or not vectors or not isinstance(vectors[0], list) or not vectors[0]:
                raise OllamaError("Ollama returned an incomplete embedding batch.")
            for vector in vectors:
                if not isinstance(vector, list) or len(vector) != len(vectors[0]) or any(
                        not isinstance(n, (int, float)) or not math.isfinite(n) for n in vector):
                    raise OllamaError("Ollama returned an invalid embedding vector.")
            return vectors
