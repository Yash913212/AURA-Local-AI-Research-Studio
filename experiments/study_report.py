"""Summarize the saved local temperature study without running inference."""
import csv
import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path
from statistics import mean

from experiments.temperature import exact_agreement
from experiments.temperature_study import MODELS, TEMPERATURES

FOLDER = Path('reports/studies/2026-12-03')

# Post-hoc agent review of numeric explanations in this saved study, not a
# general model judge. Hashes bind each correction to the exact original text.
REVIEWED_REJECTIONS = {
    '21fa1164825314e703cde02c64f15ec36fe229e8666bcc5f6f74d99aa7e764ae':
        'Claims the length is 3. The trailing 2 is a listed set member, not the answer.',
    '21c5adc21b669a3897e12563f262df146d28a0555e08b0a529039b51f0fdbc68':
        'Claims the length is 3. The trailing 2 is a listed set member, not the answer.',
    'd022e0e30a61541fa8c413425362a5811a71f9997a5eeca5d830b6d18d7ee8c5':
        'Starts with answer 3 and later concludes 2; contradictory answers are rejected.',
}


def review_note(row):
    return REVIEWED_REJECTIONS.get(hashlib.sha256(row['response'].encode()).hexdigest(), '')


def recovered_answer(row):
    """A declared, inspectable extraction rule; strict accuracy stays separate."""
    text = row['response'].strip()
    expected = row.get('expected')
    if not row['success']:
        return False
    if review_note(row):
        return False
    if row.get('schema'):
        try:
            data = json.loads(text)
        except (ValueError, TypeError):
            return False
        fields = {'task_name': 'review logs', 'priority': 'high',
                  'deadline': 'friday', 'assignee': 'alex'}
        return row['schema_valid'] and all(
            str(data.get(key, '')).strip().lower() == value for key, value in fields.items())
    if expected.isdigit():
        integers = re.findall(r'(?<![\w.])-?\d+(?![\w.]\d)', text)
        return bool(integers) and integers[-1] == expected
    return text.strip(' .!\n\t*`"\'') == expected


def summarize(rows):
    delivered = [r for r in rows if r['success']]
    keyed = [r for r in rows if r.get('expected') is not None]
    structured = [r for r in rows if r.get('schema')]
    groups = defaultdict(list)
    for row in rows:
        groups[row['prompt'], row['temperature']].append(row)
    pairs = [exact_agreement([r['response'] for r in group]) for group in groups.values()
             if len(group) > 1 and all(r['success'] for r in group)]
    latencies = [r['latency'] for r in delivered if r.get('latency') is not None]
    rates = [r['tokens_per_second'] for r in delivered if r.get('tokens_per_second') is not None]
    return dict(trials=len(rows), delivered=len(delivered), strict=sum(r['correct'] for r in keyed),
                keyed=len(keyed), content=sum(recovered_answer(r) for r in rows),
                schema=sum(bool(r['schema_valid']) for r in structured), structured=len(structured),
                limited=sum(r.get('done_reason') == 'length' for r in rows),
                latency=mean(latencies) if latencies else 0, rate=mean(rates) if rates else 0,
                agreement=mean(pairs) if pairs else None)


def main():
    reports = [json.loads((FOLDER / f'temperature-{t:.1f}.json').read_text()) for t in TEMPERATURES]
    rows = [r for report in reports for r in report['rows']]
    assert len(rows) == 280 and all(report['status'] == 'complete' for report in reports)
    summary = {model: summarize([r for r in rows if r['model'] == model]) for model in MODELS}
    cells = {(model, t): summarize([r for r in rows if r['model'] == model and r['temperature'] == t])
             for model in MODELS for t in TEMPERATURES}
    ranked = sorted(MODELS, key=lambda m: (-summary[m]['strict'], -summary[m]['content'], summary[m]['latency']))
    lines = ['# AURA — Four-model temperature study', '', 'Measured on 3 December 2026.', '',
             '## Result', '',
             f"**{ranked[0]} achieved the highest strict-answer score in this study.** "
             'The table reports strict instruction compliance separately. The conclusion applies to these seven tasks on this machine.', '',
             '| Model | Delivered | Strict answers | Reviewed extracted score | Valid JSON | Token-limit stops | Mean latency | Mean tokens/s |',
             '|---|---:|---:|---:|---:|---:|---:|---:|']
    for model in ranked:
        s = summary[model]
        lines.append(f"| {model} | {s['delivered']}/{s['trials']} | {s['strict']}/{s['keyed']} | "
                     f"{s['content']}/{s['trials']} | {s['schema']}/{s['structured']} | {s['limited']} | "
                     f"{s['latency']:.2f} s | {s['rate']:.1f} |")
    lines += ['', '## Results by task type', '',
              'Reviewed extracted scores, with the same rubric used for every model. There are only two unique prompts in each short-answer category and one structured prompt.', '',
              '| Model | Instruction constraints | Reasoning | Python code reading | Structured field values |',
              '|---|---:|---:|---:|---:|']
    for model in ranked:
        scores = []
        for category in ['instruction', 'reasoning', 'coding', 'structured']:
            selected = [r for r in rows if r['model'] == model and r['category'] == category]
            scores.append(f'{sum(recovered_answer(r) for r in selected)}/{len(selected)}')
        lines.append('| ' + model + ' | ' + ' | '.join(scores) + ' |')
    lines += ['', '## Temperature results', '',
              'Each cell has 14 trials. Reviewed extracted scores include the structured extraction task. Strict answers cover 12 short-answer trials.', '',
              '| Model | Temperature | Reviewed extracted | Strict answers | Exact repeat agreement | Mean latency |',
              '|---|---:|---:|---:|---:|---:|']
    for model in MODELS:
        for t in TEMPERATURES:
            s = cells[model, t]
            agreement = 'unavailable' if s['agreement'] is None else f"{s['agreement']:.0%}"
            lines.append(f"| {model} | {t:.1f} | {s['content']}/14 | {s['strict']}/12 | {agreement} | {s['latency']:.2f} s |")
    lines += ['', '## Recommendation and observed failure', '',
              'For the tasks tested here, choose qwen3:4b when answer quality matters most. '
              'Its temperatures 0.0, 0.3, 0.5 and 0.7 tied at 10/12 strict answers and 14/14 reviewed extracted answers. '
              'Temperature 0.7 had the lowest observed mean latency among those cells (11.08 seconds); it is a reasonable tested starting point, '
              'not an established optimal setting. The 0.3 and 0.5 settings achieved the same observed scores.', '',
              'At temperature 1.0, repetition two of the amber instruction used all 1,024 generation tokens '
              'and returned no visible answer after 41.26 seconds (done_reason=length). '
              'This failure remains in the scores. All other 279 trials returned visible answers; there were no transport errors. '
              'The Qwen mean of 14.23 seconds in the table covers its 69 delivered answers; including the failed attempt gives 14.62 seconds per trial.', '',
              'Llama 1B was fastest overall (0.33 seconds per delivered answer), but frequently gave wrong answers. '
              'Llama 3B improved strict compliance over 1B at modest extra latency, with temperature 0.5 its best observed cell. '
              'The installed Mistral configuration had the weakest scores on these specific prompts. '
              'A different tag, prompt template or workload may give different results. Low temperature did not repair systematic errors.', '',
              '## Method and scoring', '',
              'Four installed models × five temperatures (0, 0.3, 0.5, 0.7, 1.0) × seven tasks × two repeats = 280 trials. '
              'All calls used 4,096 context tokens, a 1,024-token output budget, one warm-up, automatic GPU placement and sequential execution. '
              'Model order rotated between repeat and temperature blocks. Each task was a fresh single-turn request. '
              'The tasks covered two instruction constraints, two reasoning questions, two Python code-reading questions and one JSON task extraction. '
              'Structured requests used an explicit JSON schema in the system prompt and Ollama format constraint, with one attempt and no corrective retry. '
              'These structured results therefore measure the complete constrained-generation pipeline.', '',
              'Strict scoring requires the entire trimmed answer to equal the stored answer key, including case. '
              'The reviewed extracted score starts with the last integer for numeric tasks, allows outer punctuation for single-word tasks, '
              'and requires all four structured fields to match the requested values. This transparent heuristic can accept extra prose '
              'and requires inspection of ambiguous explanations. After inspecting the distinct non-strict outputs, '
              'an agent review rejected three numeric false positives: two Mistral answers said 3 but ended by listing the set member 2, '
              'and a third gave contradictory answers 3 and 2. Exact response hashes and reasons are retained in scoring_review.json '
              'and the CSV review_note column. This post-hoc review is not independent or blind. '
              'Word tasks still enforce case and a single word; extra prose containing EAST or amber does not earn credit. '
              'This is not a general semantic evaluator. The primary strict score is unchanged by this review. '
              'JSON validity alone checks structure and types. Failed requests count as incorrect. '
              'Repeat agreement measures identical text among fully delivered pairs, independently of correctness.', '',
              'Latency and tokens/s are means over delivered responses. Tokens/s uses each model\'s tokenizer and terminal evaluation metadata. '
              'Thinking tokens contribute to evaluation time and counts for reasoning models. '
              'Inspect failed rows separately rather than interpreting successful-only latency as total service cost.', '',
              '## Model identity and controls', '',
              f"Runtime: Ollama {reports[0]['ollama_version']}. Hardware: {reports[0]['hardware']['gpu_name']} "
              f"({reports[0]['hardware']['gpu_total_mib'] / 1024:.0f} GiB VRAM), "
              f"{reports[0]['hardware']['ram_total_mib'] / 1024:.1f} GiB OS-reported total RAM, "
              f"{reports[0]['hardware']['logical_cpus']} logical CPUs, Windows 11. "
              'Automatic GPU placement may put different proportions of each model on the GPU. '
              'The warm-up reduces cold loading effects; it does not make memory placement or cache behavior identical.', '',
              'The installed qwen3:4b metadata identifies Qwen3 2507 with thinking required. Its local runtime advertises only true as the thinking setting. '
              'The Llama tags are 1.2B Q8_0 and 3.2B Q4_K_M. Mistral is 7.2B Q4_K_M. '
              'These are deployed-configuration comparisons, with differences in model size, quantization, templates and default sampling parameters. '
              'Temperature was overridden equally. Other sampling defaults came from each installed tag. No seed was fixed. '
              'The protocol is reproducible, while sampled outputs can vary on a rerun. Full digests, templates, defaults and thinking metadata are saved in inventory.json.', '',
              'Qwen documentation recommends nonzero temperature for thinking models. The temperature-zero arm remains a stress test of the shared UI setting. '
              '[Qwen documentation](https://github.com/QwenLM/Qwen3) · '
              '[Ollama thinking capability](https://github.com/ollama/ollama/blob/main/docs/capabilities/thinking.mdx)', '',
              '## Project review', '',
              'The backend regression suite passed all 74 tests (four opt-in live tests excluded). A reporting omission was corrected so ordinary and structured trials now retain done_reason. '
              'Two regression cases verify token-limit stop reasons. '
              'The earlier 96-token, temperature-zero pilot was insufficient for a broad quality ranking, especially for thinking models.', '',
              'Verification repeated on 8 December 2026: 74 backend tests passed, six frontend unit tests passed, '
              'and the TypeScript/Vite production build passed. The four opt-in integration tests and visual browser workflows '
              'were not rerun in this report pass; their earlier results remain dated in docs/PROJECT_REVIEW.md. '
              'Nonblocking warnings remain for the Starlette test harness AnyIO alias and the large Three.js build chunk. '
              'These checks do not establish that every UI path is error-free.', '',
              'AURA is a useful portfolio project for local inference, experiment instrumentation, persistent conversations, retrieval and a usable research UI. '
              'This study adds measured comparative evidence. Seven tasks and two repetitions per cell are a small pilot. '
              'There is no statistically established universal winner, no assessment of general creative writing or production code generation, '
              'and no controlled thermal/background-load experiment. Larger held-out datasets and repeated independent runs are needed for broader claims.', '',
              '## Reproduce and inspect', '',
              'Run python -m experiments.temperature_study from the project root using the project virtual environment, then python -m experiments.study_report. '
              'The runner reuses complete saved blocks. Archive the output folder before starting an independent rerun.', '',
              '- trials.csv contains every prompt, complete answer, stop reason, timing, score and review note.',
              '- scoring_review.json binds the three post-hoc scoring corrections to exact response hashes.',
              '- temperature-*.json contains the full application reports, resource samples, hardware and model metadata.',
              '- inventory.json identifies the exact installed configurations.',
              '- summary.json provides machine-readable per-model and per-temperature results.', '']
    lines += ['## Matched output examples', '',
              'First repetition at temperature 0.5. Complete outputs are retained in trials.csv.', '']
    for category in ['reasoning', 'coding']:
        examples = [r for r in rows if r['temperature'] == .5 and r['repetition'] == 1
                    and r['category'] == category]
        prompt = examples[0]['prompt']
        lines += [f'### {category.title()}', '', prompt, '',
                  f"Expected answer: {examples[0]['expected']}", '']
        for row in examples:
            if row['prompt'] != prompt:
                continue
            lines += [f"**{row['model']}**", '',
                      '\n'.join(('> ' + line).rstrip() for line in row['response'].split('\n')), '']
    (FOLDER / 'REPORT.md').write_text('\n'.join(lines), encoding='utf-8')
    fields = ['model', 'temperature', 'repetition', 'category', 'prompt', 'expected', 'response',
              'success', 'correct', 'content_correct', 'review_note', 'schema_valid', 'done_reason', 'error',
              'latency', 'ttft', 'tokens_per_second', 'output_tokens']
    with (FOLDER / 'trials.csv').open('w', newline='', encoding='utf-8-sig') as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, extrasaction='ignore')
        writer.writeheader()
        for row in rows:
            writer.writerow({**row, 'content_correct': recovered_answer(row), 'review_note': review_note(row)})
    (FOLDER / 'scoring_review.json').write_text(json.dumps(REVIEWED_REJECTIONS, indent=2), encoding='utf-8')
    (FOLDER / 'summary.json').write_text(json.dumps({'models': summary, 'temperatures': [
        {'model': m, 'temperature': t, **s} for (m, t), s in cells.items()]}, indent=2), encoding='utf-8')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
