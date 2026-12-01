"""
structured/schemas.py — Pydantic Schemas for Structured Outputs
=================================================================

WHY THIS EXISTS:
    When we ask an AI model "what's the weather?", it returns free-form text.
    But for programmatic use, we need structured data (JSON). Pydantic schemas
    define EXACTLY what shape the JSON response should have.

HOW PYDANTIC WORKS:
    1. You define a class with typed fields
    2. Pydantic validates incoming data against those types
    3. Invalid data raises a ValidationError with clear messages
    4. .model_json_schema() generates a JSON Schema dict that Ollama
       uses to constrain the model's output format

USAGE:
    schema = WeatherInfo.model_json_schema()
    # Pass this to Ollama's format parameter to get structured output
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class StrictSchema(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class WeatherInfo(StrictSchema):
    """Weather information for a location."""
    task: str = Field(description="The type of task, e.g., 'weather'")
    location: str = Field(description="The city or region name")
    temperature: str = Field(description="Temperature with unit, e.g., '32°C'")
    conditions: str = Field(description="Weather conditions, e.g., 'sunny', 'rainy'")
    humidity: str = Field(default="unknown", description="Humidity percentage")


class MovieReview(StrictSchema):
    """A structured movie review."""
    title: str = Field(description="Name of the movie")
    rating: float = Field(description="Rating out of 10", ge=0, le=10)
    genre: str = Field(description="Primary genre of the movie")
    summary: str = Field(description="Brief review summary (2-3 sentences)")
    recommendation: Literal["watch", "skip", "maybe"] = Field(description="'watch', 'skip', or 'maybe'")


class CodeAnalysis(StrictSchema):
    """Analysis of a code snippet."""
    language: str = Field(description="Programming language detected")
    complexity: Literal["simple", "moderate", "complex"] = Field(description="'simple', 'moderate', or 'complex'")
    bugs: list[str] = Field(default_factory=list, description="List of potential bugs or issues")
    suggestions: list[str] = Field(default_factory=list, description="Improvement suggestions")


class TaskExtraction(StrictSchema):
    """Extracted task information from natural language."""
    task_name: str = Field(description="The task to be done")
    priority: Literal["low", "medium", "high"] = Field(description="'low', 'medium', or 'high'")
    deadline: str = Field(default="not specified", description="When the task is due")
    assignee: str = Field(default="unassigned", description="Who is responsible")


class SentimentResult(StrictSchema):
    """Sentiment analysis result."""
    text: str = Field(description="The analyzed text (or summary)")
    sentiment: Literal["positive", "negative", "neutral"] = Field(description="'positive', 'negative', or 'neutral'")
    confidence: float = Field(description="Confidence score 0.0 to 1.0", ge=0, le=1)
    keywords: list[str] = Field(default_factory=list, description="Key words that influenced the sentiment")


# Registry mapping schema names to classes (used by the engine)
SCHEMA_REGISTRY: dict[str, type[BaseModel]] = {
    "WeatherInfo": WeatherInfo,
    "MovieReview": MovieReview,
    "CodeAnalysis": CodeAnalysis,
    "TaskExtraction": TaskExtraction,
    "SentimentResult": SentimentResult,
}

