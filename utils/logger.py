"""Bounded local diagnostic log. Inference content is never logged by this module."""
import logging
from logging.handlers import RotatingFileHandler

from config import LOG_FILE, LOG_LEVEL


def get_logger(name: str) -> logging.Logger:
    root = logging.getLogger("offline_agent")
    if not root.handlers:
        LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
        handler = RotatingFileHandler(LOG_FILE, maxBytes=2_000_000, backupCount=2,
                                      encoding="utf-8", delay=True)
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s %(message)s"))
        root.addHandler(handler)
        root.propagate = False
        root.setLevel(getattr(logging, LOG_LEVEL, logging.INFO))
    return root.getChild(name)
