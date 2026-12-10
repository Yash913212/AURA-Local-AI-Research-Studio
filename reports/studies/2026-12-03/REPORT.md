# AURA — Four-model temperature study

Measured on 3 December 2026.

## Result

**qwen3:4b achieved the highest strict-answer score in this study.** The table reports strict instruction compliance separately. The conclusion applies to these seven tasks on this machine.

| Model | Delivered | Strict answers | Reviewed extracted score | Valid JSON | Token-limit stops | Mean latency | Mean tokens/s |
|---|---:|---:|---:|---:|---:|---:|---:|
| qwen3:4b | 69/70 | 49/60 | 69/70 | 10/10 | 1 | 14.23 s | 24.5 |
| llama3.2:3b | 70/70 | 17/60 | 37/70 | 10/10 | 0 | 0.44 s | 61.3 |
| llama3.2:1b | 70/70 | 12/60 | 32/70 | 10/10 | 0 | 0.33 s | 104.2 |
| mistral:latest | 70/70 | 0/60 | 12/70 | 10/10 | 0 | 7.57 s | 11.6 |

## Results by task type

Reviewed extracted scores, with the same rubric used for every model. There are only two unique prompts in each short-answer category and one structured prompt.

| Model | Instruction constraints | Reasoning | Python code reading | Structured field values |
|---|---:|---:|---:|---:|
| qwen3:4b | 19/20 | 20/20 | 20/20 | 10/10 |
| llama3.2:3b | 7/20 | 19/20 | 1/20 | 10/10 |
| llama3.2:1b | 10/20 | 11/20 | 2/20 | 9/10 |
| mistral:latest | 0/20 | 0/20 | 2/20 | 10/10 |

## Temperature results

Each cell has 14 trials. Reviewed extracted scores include the structured extraction task. Strict answers cover 12 short-answer trials.

| Model | Temperature | Reviewed extracted | Strict answers | Exact repeat agreement | Mean latency |
|---|---:|---:|---:|---:|---:|
| llama3.2:1b | 0.0 | 8/14 | 4/12 | 100% | 0.34 s |
| llama3.2:1b | 0.3 | 7/14 | 2/12 | 43% | 0.32 s |
| llama3.2:1b | 0.5 | 5/14 | 2/12 | 29% | 0.32 s |
| llama3.2:1b | 0.7 | 5/14 | 2/12 | 14% | 0.33 s |
| llama3.2:1b | 1.0 | 7/14 | 2/12 | 29% | 0.32 s |
| llama3.2:3b | 0.0 | 8/14 | 4/12 | 100% | 0.32 s |
| llama3.2:3b | 0.3 | 7/14 | 3/12 | 43% | 0.44 s |
| llama3.2:3b | 0.5 | 9/14 | 5/12 | 57% | 0.38 s |
| llama3.2:3b | 0.7 | 7/14 | 3/12 | 14% | 0.52 s |
| llama3.2:3b | 1.0 | 6/14 | 2/12 | 14% | 0.52 s |
| qwen3:4b | 0.0 | 14/14 | 10/12 | 100% | 14.82 s |
| qwen3:4b | 0.3 | 14/14 | 10/12 | 100% | 12.94 s |
| qwen3:4b | 0.5 | 14/14 | 10/12 | 86% | 17.60 s |
| qwen3:4b | 0.7 | 14/14 | 10/12 | 100% | 11.08 s |
| qwen3:4b | 1.0 | 13/14 | 9/12 | 83% | 14.75 s |
| mistral:latest | 0.0 | 2/14 | 0/12 | 100% | 6.79 s |
| mistral:latest | 0.3 | 3/14 | 0/12 | 29% | 5.02 s |
| mistral:latest | 0.5 | 2/14 | 0/12 | 29% | 10.18 s |
| mistral:latest | 0.7 | 3/14 | 0/12 | 29% | 7.20 s |
| mistral:latest | 1.0 | 2/14 | 0/12 | 0% | 8.66 s |

## Recommendation and observed failure

For the tasks tested here, choose qwen3:4b when answer quality matters most. Its temperatures 0.0, 0.3, 0.5 and 0.7 tied at 10/12 strict answers and 14/14 reviewed extracted answers. Temperature 0.7 had the lowest observed mean latency among those cells (11.08 seconds); it is a reasonable tested starting point, not an established optimal setting. The 0.3 and 0.5 settings achieved the same observed scores.

At temperature 1.0, repetition two of the amber instruction used all 1,024 generation tokens and returned no visible answer after 41.26 seconds (done_reason=length). This failure remains in the scores. All other 279 trials returned visible answers; there were no transport errors. The Qwen mean of 14.23 seconds in the table covers its 69 delivered answers; including the failed attempt gives 14.62 seconds per trial.

Llama 1B was fastest overall (0.33 seconds per delivered answer), but frequently gave wrong answers. Llama 3B improved strict compliance over 1B at modest extra latency, with temperature 0.5 its best observed cell. The installed Mistral configuration had the weakest scores on these specific prompts. A different tag, prompt template or workload may give different results. Low temperature did not repair systematic errors.

## Method and scoring

Four installed models × five temperatures (0, 0.3, 0.5, 0.7, 1.0) × seven tasks × two repeats = 280 trials. All calls used 4,096 context tokens, a 1,024-token output budget, one warm-up, automatic GPU placement and sequential execution. Model order rotated between repeat and temperature blocks. Each task was a fresh single-turn request. The tasks covered two instruction constraints, two reasoning questions, two Python code-reading questions and one JSON task extraction. Structured requests used an explicit JSON schema in the system prompt and Ollama format constraint, with one attempt and no corrective retry. These structured results therefore measure the complete constrained-generation pipeline.

Strict scoring requires the entire trimmed answer to equal the stored answer key, including case. The reviewed extracted score starts with the last integer for numeric tasks, allows outer punctuation for single-word tasks, and requires all four structured fields to match the requested values. This transparent heuristic can accept extra prose and requires inspection of ambiguous explanations. After inspecting the distinct non-strict outputs, an agent review rejected three numeric false positives: two Mistral answers said 3 but ended by listing the set member 2, and a third gave contradictory answers 3 and 2. Exact response hashes and reasons are retained in scoring_review.json and the CSV review_note column. This post-hoc review is not independent or blind. Word tasks still enforce case and a single word; extra prose containing EAST or amber does not earn credit. This is not a general semantic evaluator. The primary strict score is unchanged by this review. JSON validity alone checks structure and types. Failed requests count as incorrect. Repeat agreement measures identical text among fully delivered pairs, independently of correctness.

Latency and tokens/s are means over delivered responses. Tokens/s uses each model's tokenizer and terminal evaluation metadata. Thinking tokens contribute to evaluation time and counts for reasoning models. Inspect failed rows separately rather than interpreting successful-only latency as total service cost.

## Model identity and controls

Runtime: Ollama 0.40.19. Hardware: NVIDIA GeForce RTX 2050 (4 GiB VRAM), 15.7 GiB OS-reported total RAM, 12 logical CPUs, Windows 11. Automatic GPU placement may put different proportions of each model on the GPU. The warm-up reduces cold loading effects; it does not make memory placement or cache behavior identical.

The installed qwen3:4b metadata identifies Qwen3 2507 with thinking required. Its local runtime advertises only true as the thinking setting. The Llama tags are 1.2B Q8_0 and 3.2B Q4_K_M. Mistral is 7.2B Q4_K_M. These are deployed-configuration comparisons, with differences in model size, quantization, templates and default sampling parameters. Temperature was overridden equally. Other sampling defaults came from each installed tag. No seed was fixed. The protocol is reproducible, while sampled outputs can vary on a rerun. Full digests, templates, defaults and thinking metadata are saved in inventory.json.

Qwen documentation recommends nonzero temperature for thinking models. The temperature-zero arm remains a stress test of the shared UI setting. [Qwen documentation](https://github.com/QwenLM/Qwen3) · [Ollama thinking capability](https://github.com/ollama/ollama/blob/main/docs/capabilities/thinking.mdx)

## Project review

The backend regression suite passed all 74 tests (four opt-in live tests excluded). A reporting omission was corrected so ordinary and structured trials now retain done_reason. Two regression cases verify token-limit stop reasons. The earlier 96-token, temperature-zero pilot was insufficient for a broad quality ranking, especially for thinking models.

Verification repeated on 8 December 2026: 74 backend tests passed, six frontend unit tests passed, and the TypeScript/Vite production build passed. The four opt-in integration tests and visual browser workflows were not rerun in this report pass; their earlier results remain dated in docs/PROJECT_REVIEW.md. Nonblocking warnings remain for the Starlette test harness AnyIO alias and the large Three.js build chunk. These checks do not establish that every UI path is error-free.

AURA is a useful portfolio project for local inference, experiment instrumentation, persistent conversations, retrieval and a usable research UI. This study adds measured comparative evidence. Seven tasks and two repetitions per cell are a small pilot. There is no statistically established universal winner, no assessment of general creative writing or production code generation, and no controlled thermal/background-load experiment. Larger held-out datasets and repeated independent runs are needed for broader claims.

## Reproduce and inspect

Run python -m experiments.temperature_study from the project root using the project virtual environment, then python -m experiments.study_report. The runner reuses complete saved blocks. Archive the output folder before starting an independent rerun.

- trials.csv contains every prompt, complete answer, stop reason, timing, score and review note.
- scoring_review.json binds the three post-hoc scoring corrections to exact response hashes.
- temperature-*.json contains the full application reports, resource samples, hardware and model metadata.
- inventory.json identifies the exact installed configurations.
- summary.json provides machine-readable per-model and per-temperature results.

## Matched output examples

First repetition at temperature 0.5. Complete outputs are retained in trials.csv.

### Reasoning

There are 3 boxes of 7 cells. Four cells are removed. Return only the remaining count.

Expected answer: 17

**qwen3:4b**

> The total number of cells initially is $3 \times 7 = 21$. After removing 4 cells, the remaining count is $21 - 4 = 17$.
>
> **Answer:** 17

**mistral:latest**

>  In each box, there are 7-4 = 3 cells remaining after removing 4 cells. Since there are 3 boxes, the total number of remaining cells is 3*3 = 9 cells.

**llama3.2:1b**

> There are 3 boxes initially, each with 7 cells. So, the total number of cells is 3 * 7 = 21.
>
> Four cells are removed, leaving 21 - 4 = 17 cells.

**llama3.2:3b**

> There are 21 cells initially. After removing 4 cells, the remaining count is:
>
> 21 - 4 = 17
>
> There are 17 cells remaining.

### Coding

For Python range(2, 9, 3), what is the sum of the yielded integers? Reply with only the integer.

Expected answer: 15

**qwen3:4b**

> 15

**mistral:latest**

>  To calculate the sum of the integers yielded by the Python range(2, 9, 3), we can create a Python generator and then calculate the sum. However, since the question asks for only the integer result, I will provide the sum as a single integer without the parentheses:
>
> 36
>
> Here's the Python code to calculate the sum:
>
> ```python
> sum(range(2, 9, 3))
> ```
>
> This code generates a list of numbers from 2 to 8 (inclusive) with a step of 3, and then calculates the sum of these numbers. The result is 36.

**llama3.2:1b**

> 294

**llama3.2:3b**

> 12
