"""Local paths, finite resource defaults and experiment presets."""
import os
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent
DATA_DIR = Path(os.environ.get("OFFLINE_AGENT_DATA", PROJECT_ROOT / "data")).resolve()
DB_PATH = DATA_DIR / "agent.sqlite3"
REPORTS_DIR = (DATA_DIR if "OFFLINE_AGENT_DATA" in os.environ else PROJECT_ROOT) / "reports"
BENCHMARK_REPORTS_DIR = REPORTS_DIR / "benchmarks"
TEMPERATURE_REPORTS_DIR = REPORTS_DIR / "temperature"
COMPARISON_REPORTS_DIR = REPORTS_DIR / "comparison"
QUANTIZATION_REPORTS_DIR = REPORTS_DIR / "quantization"

TEMPERATURES = [0.0, 0.3, 0.5, 0.7, 1.0]
BENCHMARK_WARMUP_CALLS = 1
BENCHMARK_PROMPT_COUNT = 50
DETERMINISM_REPEAT_COUNT = 3
DEFAULT_OPTIONS = {"num_ctx": 2048, "num_predict": 256}
MAX_RETRIES = 1
STRUCTURED_TEMPERATURE = 0.0
OLLAMA_HOST = "http://127.0.0.1:11434"
OLLAMA_TIMEOUT = 120
LOG_FILE = DATA_DIR / "assistant.log"
LOG_LEVEL = os.environ.get("OFFLINE_AGENT_LOG_LEVEL", "INFO").upper()
