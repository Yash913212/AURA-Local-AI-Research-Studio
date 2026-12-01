# Model comparison

Choose at least two installed conversational models in Model Arena or with the CLI compare command. Selection uses the tags and digests discovered from the local service. Every model receives the same tasks, per-task settings and at least two repetitions. Each repetition rotates model order. The full built-in study has seven tasks. A four-task study includes an instruction constraint, arithmetic reasoning, a Python code-reading question, and schema-constrained task extraction.

## Objective scoring

Short-answer tasks require an exact, case-sensitive answer after trimming surrounding whitespace. The dataset stores each expected answer alongside the prompt. For example, the sum of Python's `range(2, 9, 3)` is 15. The comparison scores the returned text directly. It never runs generated code. Structured task extraction goes through the same strict Pydantic validation as Reliability Center, with one attempt in the comparison. Its validity contributes to schema compliance. It is excluded from short-answer accuracy. Transport failures count as incorrect for attempted answer-key tasks.

Response stability is the fraction of matching pairs among successful repetitions of the same prompt, model and temperature, averaged over eligible groups. Timing and host resource measures follow [the benchmark methodology](BENCHMARK_METHODOLOGY.md). Code reading covers a narrow slice of programming ability. Inspect unscored custom answers side by side for qualitative judgments. No aggregate winner or subjective quality grade is calculated.

## Temperature Lab

The same prompts run at 0.0, 0.3, 0.5, 0.7 and 1.0 with a minimum of two repeats. The default dataset begins with structured task extraction and continues with open-ended tasks. Custom prompts without a schema have unavailable schema compliance. A group records distinct outputs, pairwise exact agreement, mean first-attempt latency, mean output tokens and schema compliance. Constrained JSON limits possible variation. A change in exact textual agreement is an observation about the sampled responses, not a creativity or correctness score.

