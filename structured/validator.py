"""Strict Pydantic validation with explicit recovery of a single JSON payload."""
import json
import re
from dataclasses import dataclass

from pydantic import BaseModel, ValidationError

from utils.logger import get_logger

logger = get_logger(__name__)


@dataclass
class ValidationResult:
    success: bool
    data: BaseModel | None = None
    raw_json: str = ""
    errors: list[str] | None = None
    extracted: bool = False


def extract_json_from_text(text: str) -> str:
    stripped = text.strip()
    fenced = re.fullmatch(r"```(?:json)?\s*(.*?)\s*```", stripped, re.S | re.I)
    if fenced:
        return fenced.group(1).strip()
    if stripped.startswith(("{", "[")):
        return stripped
    # Read exactly one top-level object. Never salvage a nested fragment of
    # a truncated response or choose arbitrarily between multiple objects.
    start = stripped.find("{")
    if start < 0:
        return stripped
    try:
        _, length = json.JSONDecoder().raw_decode(stripped[start:])
    except ValueError:
        return stripped
    suffix = stripped[start + length:]
    if any(ch in suffix for ch in "{}[]"):
        return stripped
    return stripped[start:start + length]


def validate_json_response(raw_text: str, schema_class: type[BaseModel]) -> ValidationResult:
    candidate = extract_json_from_text(raw_text)
    try:
        instance = schema_class.model_validate_json(candidate, strict=True)
        return ValidationResult(True, instance, candidate, extracted=candidate != raw_text.strip())
    except ValidationError as exc:
        errors = [f"{'.'.join(map(str, e['loc'])) or 'JSON'}: {e['msg']}"
                  for e in exc.errors(include_input=False, include_url=False)]
        logger.warning("JSON validation failed: %s", errors)
        return ValidationResult(False, raw_json=candidate, errors=errors)

