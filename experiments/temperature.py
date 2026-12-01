"""Exact response agreement across independent repeats at fixed temperatures."""
from collections import Counter

TEMPERATURES = (0.0, 0.3, 0.5, 0.7, 1.0)


def exact_agreement(outputs):
    """Fraction of all unordered pairs that match byte for byte."""
    n = len(outputs)
    if n < 2:
        return None
    return sum(count * (count - 1) for count in Counter(outputs).values()) / (n * (n - 1))


def calculate_lexical_diversity(text):
    words = text.casefold().split()
    return len(set(words)) / len(words) if words else 0.0


def run_temperature_experiment(model_names=None, prompt_count=None):
    from experiments.lab import LabConfig, run_lab
    return run_lab(LabConfig(kind="temperature", models=model_names or [], count=prompt_count or 5))

