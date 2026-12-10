"""Reproduce the four-model, five-temperature scored study on local Ollama."""
import json
from pathlib import Path

from experiments.lab import LabConfig, run_lab
from models.client import OllamaClient
from models.registry import ModelRegistry

MODELS = ['llama3.2:1b', 'llama3.2:3b', 'qwen3:4b', 'mistral:latest']
TEMPERATURES = [0.0, 0.3, 0.5, 0.7, 1.0]


def main():
    folder = Path('reports/studies/2026-12-03')
    folder.mkdir(parents=True, exist_ok=True)
    inventory = ModelRegistry().get_available_models()
    metadata = [{**m.__dict__} for m in inventory if m.tag in MODELS]
    if set(m['tag'] for m in metadata) != set(MODELS):
        raise RuntimeError('All four study models must be installed locally.')
    (folder / 'inventory.json').write_text(json.dumps(metadata, indent=2), encoding='utf-8')
    print('Ollama', OllamaClient().version(), flush=True)
    for index, temperature in enumerate(TEMPERATURES):
        path = folder / f'temperature-{temperature:.1f}.json'
        if path.exists():
            saved = json.loads(path.read_text())
            if saved['status'] == 'complete' and saved['total'] == 56:
                print('Already complete', temperature, flush=True)
                continue
        # Rotate the initial model across temperature blocks as well as repeats.
        models = MODELS[index % 4:] + MODELS[:index % 4]
        config = LabConfig(kind='comparison', models=models, count=7, repetitions=2,
                           warmups=1, temperature=temperature, max_tokens=1024,
                           context_window=4096)

        def progress(event):
            row = event['row']
            with (folder / 'progress.jsonl').open('a', encoding='utf-8') as stream:
                stream.write(json.dumps(row) + '\n')
            print(f"T={temperature:g} {event['completed']}/{event['total']} "
                  f"{event['model']} {row['category']} success={row['success']} "
                  f"correct={row.get('correct')} stop={row.get('done_reason')}", flush=True)

        report = run_lab(config, progress=progress)
        path.write_text(json.dumps(report, indent=2), encoding='utf-8')
        if report['status'] != 'complete':
            raise RuntimeError('Study interrupted. Inspect the saved report before continuing.')
    print('STUDY COMPLETE', flush=True)


if __name__ == '__main__':
    main()
