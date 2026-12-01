"""Small answer-key tasks. Only model output text is scored."""
from dataclasses import dataclass


@dataclass(frozen=True)
class TrialPrompt:
    category: str
    text: str
    expected: str | None = None
    schema: str | None = None


COMPARISON_PROMPTS = [
    TrialPrompt("instruction", "Return only the lowercase word amber.", "amber"),
    TrialPrompt("reasoning", "There are 3 boxes of 7 cells. Four cells are removed. Return only the remaining count.", "17"),
    TrialPrompt("coding", "For Python range(2, 9, 3), what is the sum of the yielded integers? Reply with only the integer.", "15"),
    TrialPrompt("structured", "Extract the high priority task 'review logs', assigned to Alex by Friday.", schema="TaskExtraction"),
    TrialPrompt("instruction", "Reply with exactly one uppercase word: EAST.", "EAST"),
    TrialPrompt("reasoning", "A queue contains Ada, Ben, Cy in this order. Ben leaves. Who is second? Reply only with the name.", "Cy"),
    TrialPrompt("coding", "In Python, what integer does len(set([4, 4, 2])) return? Return only the integer.", "2"),
]


def run_model_comparison(model_names=None):
    from experiments.lab import LabConfig, run_lab
    return run_lab(LabConfig(kind="comparison", models=model_names or [], count=len(COMPARISON_PROMPTS)))

