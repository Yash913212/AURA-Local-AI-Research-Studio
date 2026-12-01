"""Publish complete report bundles atomically. Read only validated report IDs."""
import json
import csv
import os
import re
import tempfile
from pathlib import Path

import config

ID_PATTERN = re.compile(r"[0-9a-f]{32}")


def _root():
    return Path(config.REPORTS_DIR) / "runs"


def _folder(report_id):
    if not isinstance(report_id, str) or not ID_PATTERN.fullmatch(report_id):
        raise ValueError("Invalid report ID")
    return _root() / report_id


def report_path(report_id, ext):
    if ext not in {"csv", "json", "md"}:
        raise ValueError("Unknown export format")
    path = _folder(report_id) / f"report.{ext}"
    if not path.is_file():
        raise FileNotFoundError(report_id)
    return path


def _safe_cell(value):
    if isinstance(value, (dict, list)):
        value = json.dumps(value, ensure_ascii=False)
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@")):
        return "'" + value
    return value


def _markdown(report):
    lines = [f"# {report['kind'].title()} report", "", report["created_at"], "",
             f"Status **{report['status']}**. {report['total']} measured trials.", "", report["note"], "",
             "| Model | Trials | Success | Mean latency (s) | P95 latency (s) | Mean tokens/s |",
             "|---|---:|---:|---:|---:|---:|"]
    def number(value):
        return "unavailable" if value is None else f"{value:.3f}"
    for row in report["summary"]:
        lines.append(f"| {row['model']} | {row['trials']} | {row['success_rate']:.1%} | "
                     f"{number(row['latency_mean'])} | {number(row['latency_p95'])} | "
                     f"{number(row['tokens_per_second_mean'])} |")
    for heading, data in (("Settings", report["settings"]), ("Hardware", report["hardware"]),
                          ("Model metadata", report["inventory"]), ("Trial records", report["rows"]),
                          ("Detailed statistics", report["summary"]), ("Temperature groups", report.get("groups", []))):
        rendered = json.dumps(data, indent=2, ensure_ascii=False)
        fence = "`" * max(3, 1 + max((len(m) for m in re.findall(r"`+", rendered)), default=0))
        lines.extend(["", f"## {heading}", "", fence + "json", rendered, fence])
    return "\n".join(lines) + "\n"


def save_report(report):
    root = _root()
    root.mkdir(parents=True, exist_ok=True)
    summary = {k: report[k] for k in ("id", "kind", "created_at", "status", "models", "total", "summary", "note")}
    # A reader sees the entire set of exports after a single directory rename.
    with tempfile.TemporaryDirectory(dir=root, prefix=".write-") as stage:
        bundle = Path(stage) / "bundle"
        bundle.mkdir()
        for filename, data in (("report.json", report), ("index.json", summary)):
            (bundle / filename).write_text(json.dumps(data, ensure_ascii=False, allow_nan=False, indent=2), encoding="utf-8")
        (bundle / "report.md").write_text(_markdown(report), encoding="utf-8")
        csv_rows = [{k: _safe_cell(v) for k, v in row.items()} for row in report["rows"]]
        columns = list(dict.fromkeys(k for r in csv_rows for k in r)) or ["model", "prompt", "success", "response"]
        try:
            import pandas as pd
        except ImportError:
            with (bundle / "report.csv").open("w", newline="", encoding="utf-8-sig") as file:
                writer = csv.DictWriter(file, fieldnames=columns)
                writer.writeheader()
                writer.writerows(csv_rows)
        else:
            pd.DataFrame(csv_rows, columns=columns).to_csv(bundle / "report.csv", index=False, encoding="utf-8-sig")
        os.rename(bundle, _folder(report["id"]))
    return report


def list_reports():
    result = []
    for path in _root().glob("*/index.json"):
        if ID_PATTERN.fullmatch(path.parent.name):
            result.append(json.loads(path.read_text(encoding="utf-8")))
    return sorted(result, key=lambda r: r["created_at"], reverse=True)


def get_report(report_id):
    return json.loads(report_path(report_id, "json").read_text(encoding="utf-8"))

