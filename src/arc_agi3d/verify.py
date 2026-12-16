"""Read-only audit of one local independent suite. Never contacts a gateway."""
from __future__ import annotations

from datetime import datetime
import hashlib
from pathlib import Path
import re

from . import __version__
from .protocol import PROTOCOLS, PUBLIC_SPLIT, matrix, strict_json
from .runner import _canonical, _runtime_binding, _validate_submission


LOCAL = "unverified-local"


def _require(test, reason):
    if not test:
        raise ValueError(reason)


def _inventory(directory, files, trials=()):
    _require(not directory.is_symlink() and directory.is_dir(), "Expected a regular directory")
    _require({p.name for p in directory.iterdir()} == set(files).union(trials),
             "Missing or unexpected suite entry")
    for name in files:
        path = directory / name
        _require(not path.is_symlink() and path.is_file() and path.stat().st_nlink == 1,
                 f"Expected a distinct regular file for {name}")


def _check_runtime(runtime, track):
    _require({"track", "task_id", "condition", "seed"} <= runtime.keys(),
             "Runtime did not echo the full task selection")
    _require(runtime.get("official", False) is False and runtime.get("paper_equivalent", False) is False,
             "Local evidence cannot claim official or paper equivalence")
    core = runtime.get("runtime_core_sha256")
    _require(isinstance(core, str) and re.fullmatch("[0-9a-f]{64}", core),
             "Missing or malformed runtime_core_sha256")
    protocol = PROTOCOLS[track]
    direct = runtime.get("protocol")
    found = direct == protocol
    # The gateway's umbrella protocol refers to both tracks. Its track maps
    # must still declare the protocol for the selected track.
    if "protocol" in runtime:
        _require(direct in (protocol, "arc-headless-candidate-v1"), "Wrong runtime protocol")
    for key in ("protocols", "task_protocols"):
        if key in runtime:
            mapping = runtime[key]
            _require(isinstance(mapping, dict) and mapping.get(track) == protocol
                     and all(k in PROTOCOLS and PROTOCOLS[k] == v for k, v in mapping.items()),
                     f"Wrong runtime {key}")
            found = True
    _require(found, "Runtime did not identify the track protocol")
    return core, _runtime_binding(runtime)


def _trial(directory, plan, job):
    names = ("run.json", "report.json", "trajectory.jsonl")
    _inventory(directory, names)
    files = {name: (directory / name).read_bytes() for name in names[:2]}
    with (directory / names[2]).open("rb") as source:
        _validate_submission(files, source)
    report = strict_json(files["report.json"])
    manifest = report["manifest"]
    expected = {key: plan[key] for key in ("sdk_version", "suite_id", "model", "max_calls")}
    expected.update({key: job[key] for key in ("track", "task_id", "condition", "seed")})
    expected.update(schema="arc-public-run-v1", split=PUBLIC_SPLIT, trial_id=directory.name, verification=LOCAL,
                    created_at=manifest.get("created_at"), runtime=manifest["runtime"])
    _require(_canonical(manifest) == _canonical(expected), "Run manifest does not match its trial")
    created = manifest["created_at"]
    _require(isinstance(created, str) and datetime.fromisoformat(created).tzinfo is not None,
             "Missing timestamp or timezone")
    _require(set(report) == {"schema", "verification", "manifest", "calls", "result", "error",
                             "trajectory_sha256"}, "Unexpected report fields")
    core, binding = _check_runtime(manifest["runtime"], job["track"])
    return core, binding, report


def verify_suite(suite_directory):
    """Reconstruct all 48 public outcomes from local files and compare the ledger."""
    root = Path(suite_directory)
    _require(not root.is_symlink() and root.is_dir(), "Expected a regular suite directory")
    plan_path = root / "suite.json"
    _require(not plan_path.is_symlink() and plan_path.is_file(), "Missing suite.json")
    plan = strict_json(plan_path.read_bytes())
    _require(isinstance(plan, dict) and set(plan) == {
        "schema", "split", "verification", "suite_id", "sdk_version", "track", "seed", "model", "max_calls", "jobs"
    }, "Expected an SDK suite plan with a suite ID and version")
    _require(plan["schema"] == "arc-independent-suite-v1" and plan["verification"] == LOCAL
             and plan["sdk_version"] == __version__, "Unsupported local suite format or SDK version")
    _require(plan["split"] == PUBLIC_SPLIT, "Wrong public split")
    _require(isinstance(plan["suite_id"], str) and re.fullmatch("[a-f0-9]{32}", plan["suite_id"]),
             "Invalid suite ID")
    track, seed, model = plan["track"], plan["seed"], plan["model"]
    _require(isinstance(track, str) and track in PROTOCOLS, "Unknown track")
    _require(isinstance(model, dict) and set(model) == {"name", "revision"}
             and all(isinstance(v, str) and v.strip().lower() not in ("", "unspecified")
                     for v in model.values()), "Explicit model name and revision required")
    _require(type(plan["max_calls"]) is int and plan["max_calls"] > 0, "Invalid suite budget")
    jobs = matrix(track, seed)
    _require(len(jobs) == 48 and _canonical(plan["jobs"]) == _canonical(jobs),
             "Plan must contain the canonical 48 public trials in order")
    trials = [f"{i:03d}-{job['task_id']}-{job['condition']}-s{seed}" for i, job in enumerate(jobs)]
    _inventory(root, ("suite.json", "suite-report.json"), trials)
    records = []
    counts = {"success": 0, "failed": 0, "timeout": 0}
    binding = core = None
    for trial_id, job in zip(trials, jobs):
        try:
            current_core, current_binding, report = _trial(root / trial_id, plan, job)
            if binding is None:
                core, binding = current_core, current_binding
            _require((core, binding) == (current_core, current_binding), "Runtime binding changed")
        except ValueError as exc:
            raise ValueError(f"{trial_id}: {exc}") from None
        counts[report["result"]["status"]] += 1
        records.append(dict(trial_id=trial_id, task_id=job["task_id"], condition=job["condition"],
                            error=None, result=report["result"], runtime_binding_sha256=binding,
                            report_sha256=hashlib.sha256(_canonical(report)).hexdigest()))

    summary = dict(schema="arc-independent-suite-report-v1", verification=LOCAL, split=PUBLIC_SPLIT,
                   suite_id=plan["suite_id"], sdk_version=__version__, track=track, seed=seed,
                   expected_conditions=len(jobs), attempted=len(records), completed=sum(counts.values()),
                   successes=counts["success"], failures=counts["failed"] + counts["timeout"],
                   incomplete=0, complete=True, records=records, runtime_binding_sha256=binding)
    saved = strict_json((root / "suite-report.json").read_bytes())
    _require(_canonical(saved) == _canonical(summary), "Suite report disagrees with the raw trials")
    digest = hashlib.sha256(_canonical([plan, summary])).hexdigest()
    del summary["records"]
    return {**summary, "schema": "arc-local-suite-check-v1", "official": False,
            "protocol": PROTOCOLS[track], "model": model, "max_calls": plan["max_calls"],
            "runtime_core_sha256": core, "status_counts": counts, "suite_sha256": digest}
