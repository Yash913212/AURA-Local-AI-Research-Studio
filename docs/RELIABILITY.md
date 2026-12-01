# Structured output reliability

The original schema catalog covers weather, movie review, code analysis, task extraction and sentiment. Required fields, literal labels, numeric bounds, strict types and an explicit extra-field prohibition are enforced by Pydantic. Defaulted optional fields can be omitted. The prompt catalog cycles through schema types before choosing a second exercise for any one type.

The local client submits each schema using Ollama's `format` option and includes the schema in the system prompt. The validator first accepts a JSON object directly, and can recover a single JSON Markdown fence or an object following a prose prefix. It rejects ambiguous multiple objects, truncated objects, malformed JSON, and missing or mistyped fields. Every attempt records whether extraction was needed. See [Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs).

Reliability Center issues one corrective re-prompt after a validation failure. The prompt includes the original request, previous answer and field-level errors. An Ollama transport failure ends the trial immediately. Each report retains the original and corrected answers, validation errors and attempt count in local storage. The local diagnostic log records field errors. Model comparison and temperature experiments use a single attempt so correction does not change their comparisons.

First-pass compliance measures accepted responses on the initial attempt including recovery. First-pass **raw** compliance requires direct JSON. Final schema compliance allows the single correction when enabled. All schema trials, including transport failures, enter the denominator. A valid response can still contain a factually wrong answer. Domain accuracy needs separate answer keys.

