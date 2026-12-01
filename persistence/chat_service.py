"""SQLite chat history with atomic turn pairs and revision-checked regeneration."""
from __future__ import annotations

from contextlib import closing, contextmanager
from dataclasses import asdict
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
from uuid import uuid4

import config
from models.client import GenerationStopped, InferenceResult, OllamaClient, OllamaError, checked_options


class HistoryError(RuntimeError):
    pass


class ConversationMissing(KeyError):
    pass


def _now():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def _title(value):
    value = value.strip()
    if not 1 <= len(value) <= 160:
        raise ValueError("Title must contain 1 to 160 characters.")
    return value


def _message_cost(message):
    # Conservative byte-based budget with a per-message template allowance.
    return len(message["content"].encode("utf-8")) + 16


def _context(history, prompt, system_prompt, num_ctx, num_predict, history_turns):
    if not 0 <= history_turns <= 200:
        raise ValueError("History length must be between 0 and 200 turns.")
    if not prompt.strip():
        raise ValueError("Enter a non-empty prompt.")
    system = [{"role": "system", "content": system_prompt}] if system_prompt else []
    user = {"role": "user", "content": prompt}
    remaining = num_ctx - num_predict - 16 - sum(_message_cost(m) for m in [*system, user])
    if remaining < 0:
        raise ValueError("Prompt and system instructions exceed the context budget. Increase context or shorten the input.")
    retained = []
    for end in range(len(history), max(0, len(history) - 2 * history_turns), -2):
        pair = [{"role": m["role"], "content": m["content"]} for m in history[end - 2:end]]
        cost = sum(_message_cost(m) for m in pair)
        if cost > remaining:
            break
        remaining -= cost
        retained[0:0] = pair
    return [*system, *retained, user]


class ChatService:
    def __init__(self, db_path=None, client=None):
        self.path = Path(db_path or config.DB_PATH)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.client = client or OllamaClient()
        with self._db() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS conversations (
                    id TEXT PRIMARY KEY, title TEXT NOT NULL,
                    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS chat_turns (
                    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
                    position INTEGER NOT NULL, prompt TEXT NOT NULL, answer TEXT NOT NULL,
                    model TEXT NOT NULL, metrics TEXT NOT NULL, created_at TEXT NOT NULL,
                    PRIMARY KEY (conversation_id,position)
                );
            """)

    @contextmanager
    def _db(self):
        try:
            with closing(sqlite3.connect(self.path, timeout=5)) as db:
                db.row_factory = sqlite3.Row
                db.execute("PRAGMA foreign_keys=ON")
                with db:
                    yield db
        except sqlite3.DatabaseError as exc:
            raise HistoryError(f"Could not read or write chat history: {exc}") from exc

    def create(self, title="New conversation"):
        ident, stamp = uuid4().hex, _now()
        with self._db() as db:
            db.execute("INSERT INTO conversations(id,title,created_at,updated_at) VALUES(?,?,?,?)",
                       (ident, _title(title), stamp, stamp))
        return self.get(ident)

    def list(self):
        with self._db() as db:
            rows = db.execute("""
                SELECT c.id,c.title,c.created_at,c.updated_at,COUNT(t.position)*2 AS message_count
                FROM conversations c LEFT JOIN chat_turns t ON t.conversation_id=c.id
                GROUP BY c.id ORDER BY c.updated_at DESC
            """)
            return [dict(r) for r in rows]

    def get(self, ident):
        with self._db() as db:
            db.execute("BEGIN")
            row = db.execute("SELECT * FROM conversations WHERE id=?", (ident,)).fetchone()
            if row is None:
                raise ConversationMissing("Conversation not found.")
            conversation = dict(row)
            messages = []
            for turn in db.execute("SELECT * FROM chat_turns WHERE conversation_id=? ORDER BY position", (ident,)):
                try:
                    metrics = json.loads(turn["metrics"])
                    if not isinstance(metrics, dict) or not all(isinstance(turn[k], str) for k in ("prompt","answer","model")):
                        raise ValueError()
                except (TypeError, ValueError) as exc:
                    raise HistoryError("A saved turn contains unreadable data. The original record was preserved.") from exc
                messages.extend([
                    {"role": "user", "content": turn["prompt"], "model": turn["model"], "metrics": {}, "created_at": turn["created_at"]},
                    {"role": "assistant", "content": turn["answer"], "model": turn["model"], "metrics": metrics, "created_at": turn["created_at"]},
                ])
            return {**conversation, "messages": messages}

    @staticmethod
    def _existing(cursor):
        if cursor.rowcount == 0:
            raise ConversationMissing("Conversation not found.")

    def rename(self, ident, title):
        with self._db() as db:
            self._existing(db.execute("UPDATE conversations SET title=?, updated_at=? WHERE id=?",
                                      (_title(title), _now(), ident)))
        return self.get(ident)

    def delete(self, ident):
        with self._db() as db:
            self._existing(db.execute("DELETE FROM conversations WHERE id=?", (ident,)))

    def clear(self, ident):
        with self._db() as db:
            self._existing(db.execute("UPDATE conversations SET revision=revision+1,updated_at=? WHERE id=?", (_now(),ident)))
            db.execute("DELETE FROM chat_turns WHERE conversation_id=?", (ident,))
        return self.get(ident)

    def stream(self, ident, model, prompt="", *, regenerate=False, temperature=0.7, num_ctx=2048,
               num_predict=256, system_prompt="", history_turns=20, num_gpu=None, cancel=None, on_usage=None):
        options = checked_options(temperature, num_ctx, num_predict, num_gpu)
        state = self.get(ident)
        history = state["messages"]
        if regenerate:
            if not history:
                raise ValueError("Conversation has no complete answer to regenerate.")
            prompt = history[-2]["content"]
            history = history[:-2]
        messages = _context(history, prompt, system_prompt, num_ctx, num_predict, history_turns)
        if on_usage is not None:
            options['on_usage'] = on_usage
        with closing(self.client.stream(model, messages, cancel=cancel, **options)) as events:
            for event in events:
                if isinstance(event, str):
                    yield {"type": "token", "text": event}
                    continue
                if not isinstance(event, InferenceResult) or not event.content.strip():
                    raise OllamaError("Model produced no answer. Try increasing the output limit.")
                if cancel is not None and cancel.is_set():
                    raise GenerationStopped("Generation stopped.")
                metrics = asdict(event)
                del metrics["content"]
                metrics["history_turns_used"] = sum(m["role"] == "assistant" for m in messages)
                self._commit(ident, state["revision"], len(history) // 2, regenerate, prompt, event, metrics)
                yield {"type": "done", "metrics": metrics}
                return
        raise OllamaError("Generation ended before completion.")

    def _commit(self, ident, revision, position, regenerate, prompt, result, metrics):
        stamp = _now()
        with self._db() as db:
            cursor = db.execute("""
                UPDATE conversations SET revision=revision+1,updated_at=?,
                   title=CASE WHEN title='New conversation' THEN ? ELSE title END
                WHERE id=? AND revision=?
            """, (stamp, " ".join(prompt.split())[:72], ident, revision))
            if cursor.rowcount != 1:
                raise HistoryError("Conversation changed during generation. Reload to view the current history.")
            if regenerate:
                db.execute("DELETE FROM chat_turns WHERE conversation_id=? AND position=?", (ident,position))
            db.execute("""INSERT INTO chat_turns(conversation_id,position,prompt,answer,model,metrics,created_at)
                          VALUES(?,?,?,?,?,?,?)""",
                       (ident, position, prompt, result.content, result.model, json.dumps(metrics, allow_nan=False), stamp))
