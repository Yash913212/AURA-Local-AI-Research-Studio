"""
prompts/structured_prompts.py — Prompts for Structured Output Testing
======================================================================

WHY THIS EXISTS:
    Tests whether models can reliably produce JSON matching specific schemas.
    Each prompt is paired with the schema class name it should produce.

USAGE:
    from prompts.structured_prompts import STRUCTURED_PROMPTS
    for prompt in STRUCTURED_PROMPTS:
        result = engine.query(prompt.text, prompt.schema_name, model)
"""

from dataclasses import dataclass


@dataclass
class StructuredPrompt:
    """A prompt paired with its expected Pydantic schema."""
    id: int
    schema_name: str  # Name of the Pydantic class in structured/schemas.py
    text: str


STRUCTURED_PROMPTS: list[StructuredPrompt] = [
    # WeatherInfo tests
    StructuredPrompt(1, "WeatherInfo",
        "What is the current typical weather in Hyderabad, India during summer?"),
    StructuredPrompt(2, "WeatherInfo",
        "Describe typical winter weather in Tokyo, Japan."),
    StructuredPrompt(3, "WeatherInfo",
        "What is the weather usually like in London in November?"),

    # MovieReview tests
    StructuredPrompt(4, "MovieReview",
        "Write a review of the movie Inception by Christopher Nolan."),
    StructuredPrompt(5, "MovieReview",
        "Review the movie The Matrix (1999)."),
    StructuredPrompt(6, "MovieReview",
        "Give your review of the film Interstellar."),

    # CodeAnalysis tests
    StructuredPrompt(7, "CodeAnalysis",
        "Analyze this code: def add(a, b): return a + b"),
    StructuredPrompt(8, "CodeAnalysis",
        "Analyze this code: for i in range(len(lst)): print(lst[i])"),

    # TaskExtraction tests
    StructuredPrompt(9, "TaskExtraction",
        "Extract the task: 'John needs to finish the report by Friday, it is high priority.'"),
    StructuredPrompt(10, "TaskExtraction",
        "Extract task from: 'Complete the database migration before next Monday, assigned to Sarah, medium priority.'"),

    # SentimentResult tests
    StructuredPrompt(11, "SentimentResult",
        "Analyze the sentiment: 'This product is amazing! Best purchase I ever made.'"),
    StructuredPrompt(12, "SentimentResult",
        "Analyze the sentiment: 'Terrible experience. The food was cold and service was rude.'"),
    StructuredPrompt(13, "SentimentResult",
        "Analyze the sentiment: 'The movie was okay, nothing special but not bad either.'"),
]
