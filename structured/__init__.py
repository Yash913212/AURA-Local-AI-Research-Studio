"""
structured/ — Structured Output Engine
========================================

Forces AI models to return validated JSON conforming to Pydantic schemas.

Modules:
    schemas.py   — Pydantic v2 data models defining expected output structures
    validator.py — JSON extraction, validation, and error reporting
    engine.py    — High-level query engine with retry logic
"""
