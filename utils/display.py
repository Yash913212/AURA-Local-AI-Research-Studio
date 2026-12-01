"""
utils/display.py — Rich Console Display Helpers
=================================================

WHY THIS EXISTS:
    A CLI tool needs to look good. Nobody enjoys staring at plain monospace
    text when working with AI models. Rich gives us:
    - Colored output (model names, status messages)
    - Formatted tables (benchmark results)
    - Progress bars and spinners (during long-running operations)
    - Panels and headers (visual organization)

DESIGN DECISION:
    We create a single Console instance (singleton pattern) so all output
    goes through the same console and doesn't interleave badly.

USAGE:
    from utils.display import console, print_header, print_response
    print_header("Benchmark Results")
    print_response("llama3.2", "The answer is 42.")
"""

from rich.console import Console
from rich.panel import Panel
from rich.table import Table
from rich.text import Text
from rich.theme import Theme

# ---------------------------------------------------------------------------
# CUSTOM THEME
# ---------------------------------------------------------------------------
# Define colors for different semantic elements. This keeps the color scheme
# consistent across the entire application.

CUSTOM_THEME = Theme({
    "info": "cyan",
    "success": "bold green",
    "warning": "bold yellow",
    "error": "bold red",
    "model": "bold magenta",
    "prompt": "bold blue",
    "response": "white",
    "metric": "bold cyan",
    "header": "bold white on blue",
})

# Singleton console — all display functions use this instance
console = Console(theme=CUSTOM_THEME)


def print_header(title: str, subtitle: str = "") -> None:
    """
    Print a prominent section header.

    Args:
        title:    Main header text (displayed large and bold).
        subtitle: Optional description below the title.

    Example:
        >>> print_header("Phase 2", "Running Benchmarks")
        ╭─────────────────────────────╮
        │        Phase 2              │
        │    Running Benchmarks       │
        ╰─────────────────────────────╯
    """
    content = f"[bold]{title}[/bold]"
    if subtitle:
        content += f"\n[dim]{subtitle}[/dim]"

    console.print()
    console.print(Panel(
        content,
        border_style="bright_blue",
        padding=(1, 4),
        expand=False,
    ))
    console.print()


def print_model_info(model_name: str) -> None:
    """Print which model is currently active."""
    console.print(f"  🤖 Active model: [model]{model_name}[/model]")


def print_response(model_name: str, response_text: str) -> None:
    """
    Display a model's response in a styled panel.

    Args:
        model_name:    Name of the model that generated the response.
        response_text: The actual text response from the model.
    """
    console.print(Panel(
        response_text,
        title=f"[model]{model_name}[/model]",
        title_align="left",
        border_style="dim",
        padding=(1, 2),
    ))


def print_streaming_token(token: str) -> None:
    """Print a single token during streaming (no newline)."""
    console.print(token, end="", highlight=False)


def print_error(message: str) -> None:
    """Print an error message in red."""
    console.print(f"  ❌ [error]{message}[/error]")


def print_success(message: str) -> None:
    """Print a success message in green."""
    console.print(f"  ✅ [success]{message}[/success]")


def print_warning(message: str) -> None:
    """Print a warning message in yellow."""
    console.print(f"  ⚠️  [warning]{message}[/warning]")


def print_info(message: str) -> None:
    """Print an informational message in cyan."""
    console.print(f"  ℹ️  [info]{message}[/info]")


def print_metric(label: str, value: str) -> None:
    """Print a labeled metric value."""
    console.print(f"  [dim]{label}:[/dim] [metric]{value}[/metric]")


def create_table(title: str, columns: list[tuple[str, str]]) -> Table:
    """
    Create a styled Rich table.

    Args:
        title:   Table title displayed at the top.
        columns: List of (header_name, justify) tuples.
                 justify can be "left", "center", or "right".

    Returns:
        A Rich Table object — add rows with table.add_row().

    Example:
        >>> table = create_table("Results", [("Model", "left"), ("Speed", "right")])
        >>> table.add_row("llama3.2", "45.2 tok/s")
        >>> console.print(table)
    """
    table = Table(
        title=f"[bold]{title}[/bold]",
        show_header=True,
        header_style="bold cyan",
        border_style="bright_blue",
        padding=(0, 1),
    )
    for col_name, justify in columns:
        table.add_column(col_name, justify=justify)
    return table


def print_divider() -> None:
    """Print a horizontal rule divider."""
    console.rule(style="dim")
