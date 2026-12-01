"""
prompts/benchmark_prompts.py — Standardized Benchmark Prompts
===============================================================

WHY THIS EXISTS:
    Fair benchmarking requires consistent, repeatable test inputs.
    We use the SAME 50 prompts across ALL models so results are
    directly comparable. Prompts are organized into 5 categories
    to test different aspects of model capability.

CATEGORIES:
    1. Simple Q&A     — Tests factual knowledge retrieval
    2. Reasoning      — Tests logical thinking and inference
    3. Code           — Tests programming ability
    4. Creative       — Tests creative writing and style
    5. Summarization  — Tests information compression

Each prompt has an ID for tracking and a category for analysis.
"""

from dataclasses import dataclass


@dataclass
class BenchmarkPrompt:
    """A single benchmark prompt with metadata."""
    id: int
    category: str
    text: str


# fmt: off
BENCHMARK_PROMPTS: list[BenchmarkPrompt] = [
    # ── Simple Q&A (10 prompts) ──────────────────────────────────────────
    BenchmarkPrompt(1,  "qa", "What is photosynthesis? Explain in one paragraph."),
    BenchmarkPrompt(2,  "qa", "Explain gravity in simple terms."),
    BenchmarkPrompt(3,  "qa", "What causes seasons on Earth?"),
    BenchmarkPrompt(4,  "qa", "What is the difference between HTTP and HTTPS?"),
    BenchmarkPrompt(5,  "qa", "Explain what DNA is and why it matters."),
    BenchmarkPrompt(6,  "qa", "What is the speed of light and why is it important in physics?"),
    BenchmarkPrompt(7,  "qa", "Describe how a CPU processes instructions."),
    BenchmarkPrompt(8,  "qa", "What is the water cycle? Explain each stage."),
    BenchmarkPrompt(9,  "qa", "What are black holes and how do they form?"),
    BenchmarkPrompt(10, "qa", "Explain the difference between RAM and ROM."),

    # ── Reasoning (10 prompts) ───────────────────────────────────────────
    BenchmarkPrompt(11, "reasoning", "If A > B and B > C, what can we conclude about A and C? Explain your reasoning."),
    BenchmarkPrompt(12, "reasoning", "A farmer has 17 sheep. All but 9 die. How many sheep are left? Explain step by step."),
    BenchmarkPrompt(13, "reasoning", "If it takes 5 machines 5 minutes to make 5 widgets, how long would it take 100 machines to make 100 widgets?"),
    BenchmarkPrompt(14, "reasoning", "You have two coins that total 30 cents. One of them is not a nickel. What are the two coins?"),
    BenchmarkPrompt(15, "reasoning", "Three boxes are labeled Apples, Oranges, and Mixed. All labels are wrong. You pick one fruit from one box. How do you correctly label all boxes?"),
    BenchmarkPrompt(16, "reasoning", "Is the following argument valid? All dogs are animals. Some animals are pets. Therefore, some dogs are pets."),
    BenchmarkPrompt(17, "reasoning", "A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball. How much does the ball cost?"),
    BenchmarkPrompt(18, "reasoning", "If you rearrange the letters 'CIFAIPC' you get the name of a body of water. What is it?"),
    BenchmarkPrompt(19, "reasoning", "Explain the Monty Hall problem and why switching doors is better."),
    BenchmarkPrompt(20, "reasoning", "What comes next in this sequence: 2, 6, 12, 20, 30, ...?"),

    # ── Code Generation (10 prompts) ─────────────────────────────────────
    BenchmarkPrompt(21, "code", "Write a Python function to reverse a string without using built-in reverse methods."),
    BenchmarkPrompt(22, "code", "Write a Python function that checks if a number is prime."),
    BenchmarkPrompt(23, "code", "Write a Python function to find the factorial of a number using recursion."),
    BenchmarkPrompt(24, "code", "Write a Python function to merge two sorted lists into one sorted list."),
    BenchmarkPrompt(25, "code", "Write a Python function that counts the frequency of each word in a string."),
    BenchmarkPrompt(26, "code", "Write a Python function to implement binary search on a sorted list."),
    BenchmarkPrompt(27, "code", "Write a Python class for a Stack data structure with push, pop, and peek methods."),
    BenchmarkPrompt(28, "code", "Write a Python function to check if a string is a valid palindrome ignoring spaces and case."),
    BenchmarkPrompt(29, "code", "Write a Python function that generates the first N Fibonacci numbers."),
    BenchmarkPrompt(30, "code", "Write a Python function to flatten a nested list of arbitrary depth."),

    # ── Creative Writing (10 prompts) ────────────────────────────────────
    BenchmarkPrompt(31, "creative", "Write a haiku about technology."),
    BenchmarkPrompt(32, "creative", "Write a short story (100 words) about a robot learning to paint."),
    BenchmarkPrompt(33, "creative", "Write a limerick about artificial intelligence."),
    BenchmarkPrompt(34, "creative", "Describe a sunset on Mars in vivid detail."),
    BenchmarkPrompt(35, "creative", "Write a motivational quote about learning from failure."),
    BenchmarkPrompt(36, "creative", "Write a dialogue between a cat and a dog discussing philosophy."),
    BenchmarkPrompt(37, "creative", "Describe the taste of water to an alien who has never experienced it."),
    BenchmarkPrompt(38, "creative", "Write a poem about the beauty of mathematics."),
    BenchmarkPrompt(39, "creative", "Create a short myth explaining why the sky is blue."),
    BenchmarkPrompt(40, "creative", "Write a tweet-length review of the book 'The Art of War' by Sun Tzu."),

    # ── Summarization (10 prompts) ───────────────────────────────────────
    BenchmarkPrompt(41, "summarization", "Summarize the concept of machine learning in 3 sentences."),
    BenchmarkPrompt(42, "summarization", "Summarize how the internet works in a short paragraph."),
    BenchmarkPrompt(43, "summarization", "Explain blockchain technology in 2-3 sentences for a non-technical person."),
    BenchmarkPrompt(44, "summarization", "Summarize the theory of evolution in simple terms."),
    BenchmarkPrompt(45, "summarization", "Briefly explain what an API is and why developers use them."),
    BenchmarkPrompt(46, "summarization", "Summarize the plot of Romeo and Juliet in 3 sentences."),
    BenchmarkPrompt(47, "summarization", "Explain the concept of supply and demand in economics briefly."),
    BenchmarkPrompt(48, "summarization", "Summarize what climate change is and its main causes in a short paragraph."),
    BenchmarkPrompt(49, "summarization", "Briefly explain what a neural network is and how it learns."),
    BenchmarkPrompt(50, "summarization", "Summarize the key principles of object-oriented programming."),
]
# fmt: on


def get_prompts_by_category(category: str) -> list[BenchmarkPrompt]:
    """Filter prompts by category name."""
    return [p for p in BENCHMARK_PROMPTS if p.category == category]


def get_prompts_subset(count: int) -> list[BenchmarkPrompt]:
    """Get the first N prompts (useful for quick test runs)."""
    return BENCHMARK_PROMPTS[:count]


def get_all_categories() -> list[str]:
    """Return unique category names."""
    return list({p.category for p in BENCHMARK_PROMPTS})
