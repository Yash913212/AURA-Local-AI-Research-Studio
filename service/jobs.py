"""In-process progress for one local experiment at a time; reports persist on disk."""
from collections import OrderedDict
from threading import Lock, Thread
from uuid import uuid4


class JobManager:
    def __init__(self, runner):
        self.runner = runner
        self.lock = Lock()
        self.jobs = OrderedDict()

    def busy(self):
        with self.lock:
            return any(job["status"] == "running" for job in self.jobs.values())

    def start(self, config):
        identifier = uuid4().hex
        with self.lock:
            if any(job["status"] == "running" for job in self.jobs.values()):
                raise RuntimeError("Another experiment is running.")
            if len(self.jobs) >= 50:
                self.jobs.popitem(last=False)
            self.jobs[identifier] = dict(id=identifier, status="running", completed=0, total=0,
                                         message="Preparing experiment", report_id=None, error=None)
        Thread(target=self.run, args=(identifier, config), daemon=True, name="local-experiment").start()
        return {"id": identifier}

    def get(self, identifier):
        with self.lock:
            return self.jobs[identifier].copy()

    def run(self, identifier, config):
        def update(**changes):
            with self.lock:
                self.jobs[identifier].update(changes)

        def progress(event):
            update(completed=event["completed"], total=event["total"],
                   message=event.get("model", "Running"), latest=event.get("row"))

        try:
            report = self.runner(config, progress)
            update(status="completed", report_id=report["id"], message=report.get("note") or "Report saved")
        except Exception as exc:
            update(status="failed", error=str(exc), message="Experiment failed")
