# Baseline audit

Source discovered at D:\Laptop\Offline Agent. The requested Downloads workspace was empty. Source and configuration were copied into this workspace. The source has no Git metadata, the bundled virtual environment uses a Unix Python 3.13 layout, and the reports directories contain no saved results. The development host has Python 3.14, Node 24 and a running local Ollama with all five user-listed tags.

## Existing architecture

Typer and Rich in main.py call models/client.py and registry.py, benchmark runner/metrics/reporter, five structured schema exercises, experiment modules, and shared prompt and utility packages. The 50-prompt suite and schema catalog are reusable. Existing CSV and text writers support exploratory CLI work.

## Status and repair checklist

- Replace the fixed inventory and default tags with exact local discovery and capability checks.
- Preserve the CLI command surface, repair multi-turn memory, save turns atomically, and separate inference errors from text.
- Measure first streamed content, retain terminal counters, sample resources during generation, include failed trials and record settings.
- Make experiments repeatable, score answer-key tasks, and require matched variants for quantization comparisons.
- Add shared persistence, local-only HTTP API, optional document search, and the ten dashboard workspaces.
- Test mocked failures, run separate real integrations, render the dashboard, and document actual results and limitations.

No original automated tests or verified baseline benchmarks were found. The existing environment cannot be reused as a native Windows virtual environment.
