"""Identify comparable local variants using declared checkpoint metadata."""
import re
from collections import defaultdict


def matched_groups(models):
    groups = defaultdict(list)
    for model in models:
        info = model.details.get("model_info", {})
        name = info.get("general.name", "")
        base = info.get("general.basename")
        arch = info.get("general.architecture")
        params = info.get("general.parameter_count")
        quant = model.quantization
        if not all([name, base, arch, params, quant]) or quant.lower() == "unknown":
            continue
        # Retain all checkpoint/fine-tuning identifiers except an explicit
        # trailing quantization suffix. Parameter count alone is insufficient.
        name = re.sub(r"[-_. ]+" + re.escape(quant) + r"$", "", name, flags=re.I).casefold()
        key = (arch, base, name, params, info.get("general.finetune"),
               model.details.get("template"), model.details.get("parameters"))
        groups[key].append(model)
    return [group for group in groups.values() if len({m.quantization for m in group}) > 1]


def run_quantization_study():
    from experiments.lab import LabConfig, run_lab
    return run_lab(LabConfig(kind="quantization"))

