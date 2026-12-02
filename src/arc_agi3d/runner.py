"""Local evaluation recording. Results are always unverified submissions."""
from __future__ import annotations

import hashlib
import importlib
import json
from datetime import datetime, timezone
from pathlib import Path
import zipfile

from . import __version__
from .client import ArcClient
from .protocol import matrix


def dump(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")


def load_policy(entry):
    module, separator, name = entry.partition(":")
    if not separator or not module or not name or "." in name:
        raise ValueError("Policy entry must be module:factory")
    return getattr(importlib.import_module(module), name)()


def run_episode(client, policy, *, track, task_id, condition, seed, output, max_calls=150,
                model_name="unspecified", model_revision="unspecified"):
    output = Path(output)
    output.mkdir(parents=True, exist_ok=False)
    manifest = dict(schema="arc-public-run-v1", sdk_version=__version__, track=track,
                    task_id=task_id, condition=condition, seed=seed, max_calls=max_calls,
                    model={"name": model_name, "revision": model_revision},
                    verification="unverified-local", created_at=datetime.now(timezone.utc).isoformat())
    dump(output / "run.json", manifest)
    episode = None
    error = None
    result = None
    calls = 0
    try:
        episode = client.create(track=track, task_id=task_id, condition=condition, seed=seed)
        manifest["runtime"] = episode.manifest
        dump(output / "run.json", manifest)
        policy.reset()
        with (output / "trajectory.jsonl").open("x", encoding="utf-8") as trace:
            trace.write(json.dumps({"step": 0, "observation": episode.observation}, allow_nan=False) + "\n")
            while not episode.done and calls < max_calls:
                actions = policy.act(episode.observation)
                # Preserve an attempted action even if the connection fails.
                trace.write(json.dumps({"step": calls + 1, "actions": actions}, allow_nan=False) + "\n")
                trace.flush()
                observation = episode.act(actions)
                calls += 1
                trace.write(json.dumps({"step": calls, "observation": observation}, allow_nan=False) + "\n")
                trace.flush()
            if not episode.done:
                error = "client_call_limit"
    except Exception as exc:
        # Exception messages can include model-provider secrets. Record type
        # only; caller can debug locally without publishing raw exceptions.
        error = type(exc).__name__
    finally:
        if episode is not None:
            try:
                result = episode.close()
            except Exception as exc:
                error = error or "close_" + type(exc).__name__
        report = dict(schema="arc-public-report-v1", verification="unverified-local",
                      manifest=manifest, calls=calls, result=result, error=error)
        dump(output / "report.json", report)
    return report


def package_submission(run_directory, destination):
    """Only package the explicit public record set; never an arbitrary tree."""
    root = Path(run_directory)
    names = ("run.json", "report.json", "trajectory.jsonl")
    records = {}
    for name in names:
        path = root / name
        if not path.is_file() or path.is_symlink():
            raise ValueError(f"Missing regular public record: {name}")
        records[name] = path.read_bytes()
    report = json.loads(records["report.json"])
    if report.get("verification") != "unverified-local":
        raise ValueError("Local packages cannot claim official verification")
    if report.get("error") or report.get("result") is None:
        raise ValueError("Incomplete run: keep the evidence, but do not package as a completed submission")
    index = {name: hashlib.sha256(data).hexdigest() for name, data in records.items()}
    with zipfile.ZipFile(destination, "x", compression=zipfile.ZIP_DEFLATED) as archive:
        for name, data in records.items():
            archive.writestr(name, data)
        archive.writestr("checksums.json", json.dumps(index, indent=2) + "\n")
    return index


def run_suite(client, policy, *, track, seed, output, max_calls=150,
              model_name="unspecified", model_revision="unspecified"):
    """Run all 96 independent conditions; preserve every failed/incomplete run.

    This deliberately does not execute the paper's L2→L3 transfer harness.
    A policy must clear its episode memory in reset(). XPolicyLab keeps one
    evaluation connection and changes trial_id before each reset.
    """
    output = Path(output)
    output.mkdir(parents=True, exist_ok=False)
    jobs = matrix(track, seed)
    plan = dict(schema="arc-independent-suite-v1", track=track, seed=seed,
                verification="unverified-local", jobs=jobs, max_calls=max_calls,
                model={"name":model_name,"revision":model_revision})
    dump(output / "suite.json", plan)
    records = []
    summary = None
    for index, job in enumerate(jobs):
        trial_id = f"{index:03d}-{job['task_id']}-{job['condition']}-s{seed}"
        if hasattr(policy, "begin_episode"):
            policy.begin_episode(trial_id)
        report = run_episode(client, policy, track=track, task_id=job["task_id"],
            condition=job["condition"], seed=seed, output=output / trial_id,
            max_calls=max_calls, model_name=model_name, model_revision=model_revision)
        records.append({"trial_id":trial_id, "task_id":job["task_id"],
                        "condition":job["condition"], "error":report["error"],
                        "result":report["result"]})
        completed = [r for r in records if not r["error"] and
                     (r["result"] or {}).get("status") in {"success","failed","timeout"}]
        successes = sum((r["result"] or {}).get("success") is True for r in completed)
        summary = dict(schema="arc-independent-suite-report-v1", verification="unverified-local",
                       track=track, seed=seed, expected_conditions=len(jobs),
                       attempted=len(records), completed=len(completed), successes=successes,
                       failures=len(completed)-successes, incomplete=len(records)-len(completed),
                       complete=len(completed)==len(jobs), records=records)
        # Update after each trial so an interrupted suite retains its actual
        # denominator and never silently drops a failed attempt.
        dump(output / "suite-report.json", summary)
    return summary
