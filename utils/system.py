"""Local host telemetry. Memory units are MiB throughout."""
import platform
import threading
import time
from dataclasses import dataclass
from functools import lru_cache
from statistics import mean

import psutil

MIB = 1024 ** 2


@lru_cache(maxsize=1)
def _nvml_device():
    try:
        import pynvml
    except ImportError:
        return None
    try:
        pynvml.nvmlInit()
        return pynvml, pynvml.nvmlDeviceGetHandleByIndex(0)
    except pynvml.NVMLError:
        return None


def _gpu():
    device = _nvml_device()
    if device:
        nvml, handle = device
        try:
            info = nvml.nvmlDeviceGetMemoryInfo(handle)
            name = nvml.nvmlDeviceGetName(handle)
            return {"gpu_used_mib": info.used / MIB, "gpu_total_mib": info.total / MIB,
                    "gpu_name": name.decode() if isinstance(name, bytes) else name}
        except nvml.NVMLError:
            pass
    return dict.fromkeys(("gpu_used_mib", "gpu_total_mib", "gpu_name"))


def _ollama_processes():
    found = []
    for proc in psutil.process_iter(["name"]):
        if (proc.info["name"] or "").lower().startswith("ollama"):
            found.append(proc)
    return found


def _process_readings(processes):
    rss = cpu = 0
    for proc in processes:
        try:
            with proc.oneshot():
                memory = proc.memory_info().rss
                times = proc.cpu_times()
            rss += memory
            cpu += times.user + times.system
        except psutil.Error:
            return None, None
    return (rss / MIB, cpu) if processes else (None, None)


def telemetry():
    memory = psutil.virtual_memory()
    return {"cpu_percent": psutil.cpu_percent(interval=.08),
            "ram_used_mib": (memory.total - memory.available) / MIB,
            "ram_total_mib": memory.total / MIB,
            "process_ram_mib": psutil.Process().memory_info().rss / MIB,
            "ollama_ram_mib": _process_readings(_ollama_processes())[0], **_gpu()}


def hardware():
    return {"os": platform.platform(), "cpu": platform.processor() or platform.machine(),
            "logical_cpus": psutil.cpu_count(), "ram_total_mib": psutil.virtual_memory().total / MIB,
            "gpu_name": _gpu()["gpu_name"], "gpu_total_mib": _gpu()["gpu_total_mib"]}


class ResourceSampler:
    """Collect samples on a worker. Short trials can have no interval CPU reading."""
    def __init__(self, interval=.25):
        self.interval = interval
        self._stop = threading.Event()
        self._ready = threading.Event()
        self._thread = threading.Thread(target=self._sample, daemon=True)
        self.samples = []
        self.errors = []

    def __enter__(self):
        self._thread.start()
        self._ready.wait()
        return self

    def __exit__(self, *_):
        self._stop.set()
        self._thread.join()

    def _sample(self):
        try:
            self._loop()
        except (OSError, psutil.Error) as error:
            self.errors.append(str(error))
        finally:
            self._ready.set()

    def _loop(self):
        process = psutil.Process()
        previous_time = None
        previous_ids = ()
        previous_cpu = None
        psutil.cpu_percent(None)
        process.cpu_percent(None)
        while True:
            processes = _ollama_processes()
            ids = tuple(sorted((p.pid, p.create_time()) for p in processes if p.is_running()))
            rss, cpu = _process_readings(processes)
            now = time.monotonic()
            mem = psutil.virtual_memory()
            self.samples.append({
                "system_cpu": psutil.cpu_percent(None) if previous_time is not None else None,
                "process_cpu": process.cpu_percent(None) if previous_time is not None else None,
                "ollama_cpu": (100 * (cpu - previous_cpu) / (now - previous_time)
                               if cpu is not None and previous_cpu is not None and ids == previous_ids
                               and cpu >= previous_cpu else None),
                "system_ram": (mem.total - mem.available) / MIB,
                "process_ram": process.memory_info().rss / MIB,
                "ollama_ram": rss, "gpu": _gpu()["gpu_used_mib"],
            })
            previous_time, previous_ids, previous_cpu = now, ids, cpu
            self._ready.set()
            if self._stop.wait(self.interval):
                break

    def metrics(self):
        result = {"resource_samples": len(self.samples), "resource_errors": self.errors}
        for key in ("system_cpu", "process_cpu", "ollama_cpu", "system_ram", "process_ram", "ollama_ram", "gpu"):
            values = [sample[key] for sample in self.samples if sample[key] is not None]
            cpu = key.endswith("cpu")
            result[key + ("_mean_pct" if cpu else "_peak_mib")] = (mean(values) if cpu else max(values)) if values else None
        return result


@dataclass
class SystemSnapshot:
    ram_mb: float
    ram_percent: float
    cpu_percent: float
    process_ram_mb: float


class SystemMonitor:
    def take_snapshot(self):
        data = telemetry()
        return SystemSnapshot(data["ram_used_mib"], 100 * data["ram_used_mib"] / data["ram_total_mib"],
                              data["cpu_percent"], data["process_ram_mib"])

    def get_ollama_ram_mb(self):
        return _process_readings(_ollama_processes())[0]

