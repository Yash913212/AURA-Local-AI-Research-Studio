# Chat and CLI

From the project root, activate the project environment and run `python main.py doctor` and `python main.py models`. Doctor checks the database and local Ollama version and displays log and report locations. The original `setup` command now performs the same diagnostic check. Every model tag comes from the running service. Launching chat at a terminal offers an interactive selection and defaults to the smallest available conversational model.

## Chat

```powershell
python main.py chat
python main.py chat --model llama3.2:1b --temp 0.3 --context 2048 --max-tokens 128
python main.py chat --conversation SAVED_ID --gpu-layers 0 --no-stream
```

Use an exact tag listed on your machine. Ollama chooses layer placement automatically when `--gpu-layers` is omitted. Zero requests CPU inference. A positive number requests GPU offload for that number of layers, subject to the available backend and memory. The `--system` and `--history-turns` flags control the system message and maximum historical pairs sent. The engine holds its inference slot across the full model call. CLI and HTTP workers using the same data directory share this slot. Independent Ollama clients and copies configured with another data directory can still affect resource usage.

Within chat, use `/models`, `/switch TAG`, `/temp N`, `/info`, `/help` and `/quit`. Ctrl+C interrupts a response. Every completed user/assistant pair saves automatically. `/save TITLE` renames the current conversation. `/list` shows IDs, `/load ID` resumes one, `/new` starts another, `/regenerate` replaces the last answer and `/clear` clears the current history. The dashboard provides the same saved conversations.

An SQLite transaction commits the prompt and final answer together. A failed retry leaves the prior answer in place. Generation checks the conversation revision before writing, so a concurrent clear prevents a stale answer from reappearing. Ctrl+C, the Stop control, an HTTP disconnect, or an incomplete Ollama stream discards an unfinished turn. Logs record diagnostics locally.

The context builder walks completed pairs from newest to oldest, retaining their original order. It reserves the configured output allowance plus a template margin, then budgets input by UTF-8 bytes and message overhead. This is a conservative estimate across tokenizers. Increase context, shorten the system prompt, or lower the output limit when a single input exceeds the budget. Full history stays available in SQLite.

## Experiments and reports

```powershell
python main.py benchmark --models llama3.2:1b --count 5 --repetitions 2 --warmups 1
python main.py benchmark --models llama3.2:1b --dataset prompts.json --cold
python main.py structured --model llama3.2:1b --schema TaskExtraction
python main.py temperature --models llama3.2:1b --count 1 --repetitions 2
python main.py compare --models llama3.2:1b,llama3.2:3b
python main.py quantization
python main.py report
python main.py report REPORT_ID --format md
```

The dataset option takes a UTF-8 JSON array of prompt strings. Use `--help` on a command for its full options. The old `quantize` spelling also works. A quantization study records the prerequisites when matching variants are unavailable.

## Counters and verification

Assistant messages retain the exact tag, wall time, first-visible-text time, final evaluation counts, generation throughput and number of historical pairs submitted. The client observes the first non-empty content chunk with a monotonic clock. Ollama supplies token counts and nanosecond durations at the end of a stream. A text chunk may contain several tokens. Servers reporting a prompt cache count have those tokens excluded from prompt processing throughput. The Ollama API describes these fields in its [chat endpoint reference](https://docs.ollama.com/api/chat).

Run deterministic tests with `python -m pytest tests/test_chat_engine.py tests/test_cli.py -q`. For installed-model checks, run `python -m pytest -m live tests/test_live_chat.py -q`. Live tests save history to a temporary database and acquire the shared inference lock. The smallest installed chat model is tested for a second-turn color recall task and stopping a real stream. A separate test checks the shape and distinction of two real local embeddings.

The dashboard also requests optional per-token records during chat. When Ollama provides them, the live count reflects received token records, and the live rate divides that count by elapsed request time, including startup. The final generation rate uses Ollama's evaluation duration. Servers without token records still stream text and report the available terminal counters. Benchmark requests do not request token records.
