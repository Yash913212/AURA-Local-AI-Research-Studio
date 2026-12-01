"""Local CLI for AURA — Local AI Research Studio. All inference and experiments share the dashboard engine."""
from __future__ import annotations

from contextlib import closing
from functools import wraps
import json
from pathlib import Path
import sys

from rich.markdown import Markdown
from rich.progress import Progress
from rich.prompt import Prompt
from rich.text import Text
import typer

from config import DB_PATH, LOG_FILE, REPORTS_DIR
from models.client import OllamaClient, OllamaError
from models.registry import ModelRegistry
from persistence.chat_service import ChatService, ConversationMissing, HistoryError
from utils.display import console, create_table
from utils.logger import get_logger

app = typer.Typer(name="offline-agent", help="AURA — Local AI Research Studio",
                  no_args_is_help=True, add_completion=False, pretty_exceptions_enable=False)
_ERRORS = (OllamaError, HistoryError, ConversationMissing, ValueError, OSError)
logger = get_logger(__name__)


def handled(func):
    @wraps(func)
    def guarded(*args, **kwargs):
        try:
            return func(*args, **kwargs)
        except _ERRORS as exc:
            logger.warning("Command %s failed (%s)", func.__name__, type(exc).__name__)
            console.print(Text(str(exc), style="red"))
            raise typer.Exit(1) from exc
        except KeyboardInterrupt:
            console.print("Interrupted.")
            raise typer.Exit(130)
    return guarded


@app.command()
@handled
def models():
    """Inspect installed tags, capabilities, quantization and residency."""
    inventory = ModelRegistry().get_available_models()
    table = create_table("Installed local models", [
        ("Tag", "left"), ("Use", "left"), ("GiB", "right"),
        ("Parameters", "right"), ("Quantization", "left"), ("Loaded", "left"),
    ])
    for model in inventory:
        table.add_row(Text(model.tag), model.kind, f"{model.size_gb:.2f}", model.parameter_count,
                      model.quantization, {True: "yes", False: "no", None: "unknown"}[model.running])
    console.print(table)
    if not inventory:
        console.print("No installed local models found.")


@app.command()
@handled
def doctor():
    """Check the runtime, local Ollama, history database and file locations."""
    console.print(f"Python {sys.version.split()[0]}")
    console.print(f"Database {DB_PATH}")
    console.print(f"Reports {REPORTS_DIR}")
    console.print(f"Log {LOG_FILE}")
    console.print(f"Saved conversations {len(ChatService().list())}")
    console.print(f"Ollama {OllamaClient().version()}")
    models()


@app.command()
def setup():
    """Check installed models and storage before first use."""
    doctor()


def _select_model(tag=None):
    registry = ModelRegistry()
    choices = sorted((m for m in registry.get_available_models() if m.kind == "chat"), key=lambda m: m.size_gb)
    names = [m.tag for m in choices]
    if tag:
        if tag not in names:
            raise ValueError(f"Select an installed chat model. Available: {', '.join(names)}")
        return tag
    if not choices:
        raise ValueError("No installed conversational models are available.")
    if not sys.stdin.isatty():
        return names[0]
    console.print(Text("Installed chat models: " + ", ".join(names)))
    return Prompt.ask("Model", choices=names, default=names[0])


@app.command()
@handled
def chat(
    model: str | None = typer.Option(None, "--model", "-m"),
    temperature: float = typer.Option(0.7, "--temp", "-t", min=0, max=2),
    stream: bool = typer.Option(True, "--stream/--no-stream"),
    conversation: str | None = typer.Option(None, "--conversation", "-c", help="Resume a saved conversation ID."),
    context: int = typer.Option(2048, min=128, max=131072),
    max_tokens: int = typer.Option(256, min=1),
    history_turns: int = typer.Option(20, min=0, max=200),
    system: str = typer.Option("", help="System instructions."),
    gpu_layers: int | None = typer.Option(None, min=0, max=999, help="0 for CPU, omit for automatic placement."),
):
    """Start or resume a conversation. Every completed turn saves automatically."""
    from models.client import checked_options
    checked_options(temperature, context, max_tokens, gpu_layers)
    model = _select_model(model)
    service = ChatService()
    state = service.get(conversation) if conversation else service.create()
    ident = state["id"]
    console.print(Text(f"{model} | {state['title']} | {ident}", style="cyan"))
    for item in state["messages"]:
        console.print(Text(item["role"].capitalize(), style="bold"))
        console.print(Markdown(item["content"]))
    commands = ("/switch TAG, /models, /temp N, /info, /regenerate, /clear, /save TITLE, "
                "/load ID, /list, /new, /help, /quit")
    console.print("Enter /help for commands. Ctrl+C stops the current response.")
    while True:
        try:
            user_input = Prompt.ask("[bold cyan]You[/]").strip()
            if not user_input:
                continue
            cmd, _, arg = user_input.partition(" ")
            if cmd in {"/quit", "/exit"}:
                return
            if cmd.startswith("/") and cmd != "/regenerate":
                if cmd == "/help":
                    console.print(commands)
                elif cmd == "/models":
                    models()
                elif cmd == "/switch":
                    model = _select_model(arg.strip() or None)
                    console.print(Text(model))
                elif cmd == "/temp":
                    value = float(arg)
                    checked_options(value, context, max_tokens, gpu_layers)
                    temperature = value
                elif cmd == "/info":
                    console.print(Text(f"{model} | temperature {temperature:g} | context {context} | conversation {ident}"))
                elif cmd == "/save":
                    if arg.strip():
                        service.rename(ident, arg)
                    console.print(f"Saved conversation {ident}.")
                elif cmd == "/clear":
                    service.clear(ident)
                    console.print("Conversation cleared.")
                elif cmd == "/new":
                    ident = service.create()["id"]
                elif cmd == "/load":
                    loaded = service.get(arg.strip())
                    ident = loaded["id"]
                    console.print(Text(f"Loaded {loaded['title']} ({len(loaded['messages'])} messages)."))
                elif cmd == "/list":
                    for item in service.list():
                        console.print(Text(f"{item['id']}  {item['title']}"))
                else:
                    console.print(commands)
                continue
            with closing(service.stream(ident, model, prompt=user_input, regenerate=cmd == "/regenerate",
                                        temperature=temperature, system_prompt=system, num_ctx=context,
                                        num_predict=max_tokens, history_turns=history_turns, num_gpu=gpu_layers)) as events:
                output = []
                for event in events:
                    if event["type"] == "token":
                        output.append(event["text"])
                        if stream:
                            console.print(Text(event["text"]), end="", soft_wrap=True, highlight=False)
                    else:
                        if stream:
                            console.print()
                        else:
                            console.print(Markdown("".join(output)))
                        metrics = event["metrics"]
                        rate = metrics["tokens_per_sec"]
                        tps = f"{rate:.1f} tok/s" if rate is not None else "rate unavailable"
                        console.print(f"[dim]{metrics['tokens_generated']} output tokens | {tps} | {metrics['total_duration']:.2f}s[/]")
        except EOFError:
            return
        except KeyboardInterrupt:
            console.print("\nGeneration or input interrupted.")
        except _ERRORS as exc:
            logger.warning("Interactive chat operation failed (%s)", type(exc).__name__)
            console.print(Text(str(exc), style="red"))


def _run(kind, model_list, count=5, repetitions=1, warmups=1, temp=0.0, max_tokens=128,
         context=2048, cold=False, dataset=None, schema=None):
    from experiments.lab import LabConfig, run_lab
    selected = [v.strip() for v in model_list.split(",")] if model_list else ModelRegistry().list_available_names()
    if kind in {"temperature", "reliability"} and not model_list:
        selected = [_select_model()]
    prompts = []
    if dataset:
        if dataset.stat().st_size > 2_000_000:
            raise ValueError("Custom JSON dataset exceeds 2 MB.")
        prompts = json.loads(dataset.read_text(encoding="utf-8-sig"))
        if not isinstance(prompts, list) or not prompts or not all(isinstance(p,str) and p.strip() for p in prompts):
            raise ValueError("Dataset must be a non-empty JSON array of prompt strings.")
    settings = LabConfig(kind=kind, models=selected, count=count, repetitions=repetitions, warmups=warmups,
                         temperature=temp, max_tokens=max_tokens, context_window=context,
                         start_mode="cold" if cold else "warm", custom_prompts=prompts, schema_name=schema)
    with Progress(console=console) as progress:
        task = progress.add_task(kind.capitalize(), total=None)
        def update(event):
            progress.update(task, completed=event["completed"], total=event["total"],
                            description=str(event.get("model") or kind))
        result = run_lab(settings, progress=update)
    console.print(Text(f"{kind.capitalize()} report {result['id']}"))
    if result.get("status"):
        console.print(Text(str(result["status"])))
    if result.get("note"):
        console.print(Text(str(result["note"])))
    if result.get("summary"):
        console.print_json(data=result["summary"])
    return result


@app.command()
@handled
def benchmark(model_list: str | None = typer.Option(None, "--models", "-m"),
              count: int = typer.Option(5, "--count", "-c"),
              temperature: float = typer.Option(0.0, "--temp", "-t"),
              repetitions: int = 1, warmups: int = 1, max_tokens: int = 128, context: int = 2048,
              cold: bool = False, dataset: Path | None = None):
    """Measure the selected models sequentially. Dataset accepts a JSON array of prompts."""
    _run("benchmark", model_list, count, repetitions, warmups, temperature, max_tokens, context, cold, dataset)


@app.command()
@handled
def structured(model: str | None = typer.Option(None, "--model", "-m"),
               schema: str | None = typer.Option(None, "--schema", "-s"), repetitions: int = 1):
    """Check the Pydantic schema catalog and record corrective retries."""
    _run("reliability", model, repetitions=repetitions, schema=schema)


@app.command()
@handled
def temperature(model_list: str | None = typer.Option(None, "--models", "-m"),
                count: int = typer.Option(5, "--count", "-c"), repetitions: int = 2, max_tokens: int = 128):
    """Repeat matched prompts at five temperature settings."""
    _run("temperature", model_list, count, repetitions, max_tokens=max_tokens)


@app.command()
@handled
def compare(model_list: str | None = typer.Option(None, "--models", "-m"), repetitions: int = 2, max_tokens: int = 128):
    """Compare two or more installed models on scored tasks."""
    from experiments.comparison import COMPARISON_PROMPTS
    _run("comparison", model_list, count=len(COMPARISON_PROMPTS), repetitions=repetitions, max_tokens=max_tokens)


@app.command("quantize")
@app.command("quantization")
@handled
def quantization(model_list: str | None = typer.Option(None, "--models", "-m")):
    """Find comparable installed variants and record a study or pending reason."""
    _run("quantization", model_list)


@app.command()
@handled
def report(report_id: str | None = typer.Argument(None), fmt: str = typer.Option("md", "--format", "-f")):
    """List saved reports or display a report as Markdown, CSV or JSON."""
    from benchmark.reporter import list_reports, report_path
    if report_id is None:
        records = list_reports()
        if not records:
            console.print("No saved reports.")
        for item in records:
            console.print(Text(f"{item['id']}  {item['kind']}"))
        return
    if fmt not in {"md", "csv", "json"}:
        raise ValueError("Use md, csv, or json.")
    path = report_path(report_id, fmt)
    content = Path(path).read_text(encoding="utf-8-sig")
    if fmt == "md":
        console.print(Markdown(content))
    else:
        typer.echo(content)


if __name__ == "__main__":
    app()
