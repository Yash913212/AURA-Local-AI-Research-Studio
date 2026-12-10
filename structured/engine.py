"""Schema-constrained queries with one corrective prompt and per-attempt evidence."""
import json
from dataclasses import dataclass, field

from models.client import OllamaClient
from structured.schemas import SCHEMA_REGISTRY
from structured.validator import validate_json_response


@dataclass
class StructuredQueryResult:
    success: bool
    data: dict | None = None
    schema_name: str = ""
    model: str = ""
    attempts: int = 0
    errors: list[str] = field(default_factory=list)
    raw_response: str = ""
    evidence: list[dict] = field(default_factory=list)


class StructuredQueryEngine:
    def __init__(self, client=None):
        self.client = client or OllamaClient()

    def query(self, prompt, schema_name, model_tag, temperature=0, *, corrective=True, **options):
        result = StructuredQueryResult(False, schema_name=schema_name, model=model_tag)
        schema = SCHEMA_REGISTRY.get(schema_name)
        if schema is None:
            result.errors.append(f"Unknown schema {schema_name}")
            return result
        schema_dict = schema.model_json_schema()
        system = "Return one JSON object matching this schema. " + json.dumps(schema_dict)
        request = prompt
        for attempt in range(1, 3 if corrective else 2):
            result.attempts = attempt
            try:
                answer = self.client.chat(model_tag, request, temperature=temperature,
                                          system_prompt=system, format_schema=schema_dict, **options)
            except RuntimeError as exc:
                result.errors.append(str(exc))
                result.evidence.append({"error": str(exc), "valid": False})
                return result
            validation = validate_json_response(answer.content, schema)
            result.raw_response = answer.content
            result.evidence.append({
                "response": answer.content, "valid": validation.success, "extracted": validation.extracted,
                "errors": validation.errors or [], "latency": answer.total_duration,
                "ttft": answer.time_to_first, "tokens_per_second": answer.tokens_per_sec,
                "output_tokens": answer.tokens_generated, "prompt_tokens": answer.prompt_tokens,
                "prompt_tokens_per_second": answer.prompt_tokens_per_sec, "load_seconds": answer.load_seconds,
                "done_reason": getattr(answer, "done_reason", None),
            })
            if validation.success:
                result.success = True
                result.data = validation.data.model_dump()
                break
            result.errors.extend(validation.errors or [])
            request = (f"{prompt}\nPrevious answer:\n{answer.content}\n"
                       f"Fix these validation errors and return one complete JSON object:\n"
                       + "\n".join(validation.errors or []))
        return result

    def test_all_schemas(self, model_tag):
        from prompts.structured_prompts import STRUCTURED_PROMPTS
        return [self.query(p.text, p.schema_name, model_tag) for p in STRUCTURED_PROMPTS]

