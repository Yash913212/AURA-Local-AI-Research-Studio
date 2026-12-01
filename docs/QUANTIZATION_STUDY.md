# Quantization study

The studio reads Ollama's local model metadata. Quantized formats use lower-precision weight representations. Q4 and Q5 designate families using approximately four or five bits per weight, with implementation-specific overhead and mixtures of tensor types. Q8 uses higher-precision quantized weights. K variants use grouped quantization. Disk bytes, working memory, accuracy and generation speed depend on the particular model, format, runtime and hardware.

The study examines **one checkpoint at a time**. Its eligibility check compares model name with a trailing format suffix removed, declared basename, architecture, parameter count, fine-tune identifier, template and runtime parameters. It requires at least two different reported quantizations. A differing family, parameter count or fine-tuned checkpoint makes a comparison confounded. Metadata-based grouping is evidence of a candidate match. Strong causal claims require independent verification of identical source weights and conversion settings.

When exactly one eligible group is selected, identical answer-key, schema and timing trials run across it. Multiple eligible groups require selecting one. If there is no eligible group, the report has status `pending`, an explanation, the available inventory and zero measured trials. No networking or model downloads are involved in acquiring variants.

The actual study status and inventory can be inspected in the corresponding saved report and Reports page.

