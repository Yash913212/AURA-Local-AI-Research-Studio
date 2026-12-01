"""Validated dashboard preferences. SQLite serializes concurrent partial updates."""
from contextlib import closing
import json
import logging
from pathlib import Path
import sqlite3
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
Prompt = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=24000)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class Parameters(Input):
    temperature: float = Field(0.7, ge=0, le=2)
    num_ctx: int = Field(2048, ge=512, le=32768)
    num_predict: int = Field(256, ge=1, le=4096)
    history_turns: int = Field(20, ge=0, le=100)
    system_prompt: str = Field("", max_length=8000)
    num_gpu: int | None = Field(None, ge=0, le=256)


class Settings(Parameters):
    low_effects: bool = False
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"


class Generate(Parameters):
    model: ShortText
    prompt: str = Field("", max_length=24000)
    regenerate: bool = False


class NewConversation(Input):
    title: ShortText = "New conversation"


class Rename(Input):
    title: ShortText


class Question(Input):
    model: ShortText
    question: Prompt
    document_ids: list[ShortText] | None = Field(None, max_length=100)


class Preferences:
    def __init__(self, path: Path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(path)) as db:
            db.execute("CREATE TABLE IF NOT EXISTS preferences (id INTEGER PRIMARY KEY, body TEXT NOT NULL)")
        self.apply_logging(self.get())

    @staticmethod
    def apply_logging(settings):
        for name in ("offline_agent",):
            logging.getLogger(name).setLevel(settings.log_level)

    def get(self):
        with closing(sqlite3.connect(self.path)) as db:
            row = db.execute("SELECT body FROM preferences WHERE id=1").fetchone()
        return Settings.model_validate_json(row[0]) if row else Settings()

    def update(self, patch: Settings):
        with closing(sqlite3.connect(self.path, timeout=10)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT body FROM preferences WHERE id=1").fetchone()
            values = json.loads(row[0]) if row else {}
            values.update(patch.model_dump(exclude_unset=True))
            result = Settings.model_validate(values)
            if result.num_predict >= result.num_ctx:
                raise ValueError("Output limit must be smaller than the context window.")
            db.execute("INSERT OR REPLACE INTO preferences VALUES (1,?)", (result.model_dump_json(),))
        self.apply_logging(result)
        return result



