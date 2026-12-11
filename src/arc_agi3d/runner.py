"""Local evaluation recording. Results are always unverified submissions."""
from __future__ import annotations

import hashlib
import importlib
import json
import math
from datetime import datetime, timezone
from pathlib import Path
import zipfile

from . import __version__
from .client import validate_config
from .protocol import matrix, observation_status, terminal_result_status


def dump(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")


def load_policy(entry):
    module, separator, name = entry.partition(":")
    if not separator or not module or not name or "." in name:
        raise ValueError("Policy entry must be module:factory")
    return getattr(importlib.import_module(module), name)()


def run_episode(client, policy, *, track, task_id, condition, seed, output, max_calls=150,
                model_name="unspecified", model_revision="unspecified", trial_id=None):
    validate_config(track, task_id, condition, seed)
    if type(max_calls) is not int or max_calls < 1:
        raise ValueError("max_calls must be a positive integer")
    output = Path(output)
    output.mkdir(parents=True, exist_ok=False)
    manifest = dict(schema="arc-public-run-v1", sdk_version=__version__, track=track,
                    task_id=task_id, condition=condition, seed=seed, max_calls=max_calls,
                    model={"name": model_name, "revision": model_revision},
                    verification="unverified-local", created_at=datetime.now(timezone.utc).isoformat())
    if trial_id is not None:
        manifest["trial_id"] = trial_id
    dump(output / "run.json", manifest)
    episode = None
    error = None
    result = None
    calls = 0
    terminal_status = None
    interruption = None
    cleanup_error = None
    try:
        # Trial initialization is part of the attempt and must survive in the
        # report if a policy connection/reset fails before creating a runtime.
        if trial_id is not None and hasattr(policy, "begin_episode"):
            policy.begin_episode(trial_id)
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
            else:
                terminal_status = observation_status(episode.observation)
    except (KeyboardInterrupt, SystemExit) as exc:
        error = type(exc).__name__
        interruption = exc
    except Exception as exc:
        # Exception messages can include model-provider secrets. Record type
        # only; caller can debug locally without publishing raw exceptions.
        error = type(exc).__name__
    finally:
        if episode is not None:
            try:
                result = episode.close()
            except (KeyboardInterrupt, SystemExit) as exc:
                cleanup_error = "close_" + type(exc).__name__
                error = error or cleanup_error
                # Closing is a network operation and can be the first place
                # the user interrupts. Persist before re-raising; if the
                # action phase was already interrupted, preserve that signal.
                if interruption is None:
                    interruption = exc
            except Exception as exc:
                cleanup_error = "close_" + type(exc).__name__
                error = error or cleanup_error
        if error is None:
            try:
                if terminal_result_status(result) != terminal_status:
                    raise ValueError("Close result differs from the observed terminal state")
            except ValueError:
                error = "invalid_terminal_result"
        report = dict(schema="arc-public-report-v1", verification="unverified-local",
                      manifest=manifest, calls=calls, result=result, error=error)
        if cleanup_error is not None:
            report["cleanup_error"] = cleanup_error
        dump(output / "report.json", report)
    if interruption is not None:
        raise interruption
    return report


def _record_json(data):
    def invalid_constant(value):
        raise ValueError("Public records must contain finite JSON numbers")

    def unique_object(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError("Public records must not contain duplicate JSON fields")
            result[key] = value
        return result

    def finite_float(value):
        result = float(value)
        if not math.isfinite(result):
            invalid_constant(value)
        return result

    return json.loads(data, parse_constant=invalid_constant, parse_float=finite_float,
                      object_pairs_hook=unique_object)


def _validate_submission(records):
    manifest = _record_json(records["run.json"])
    report = _record_json(records["report.json"])
    if not isinstance(manifest, dict) or not isinstance(report, dict):
        raise ValueError("Public run and report must be objects")
    if manifest.get("schema") != "arc-public-run-v1" or report.get("schema") != "arc-public-report-v1":
        raise ValueError("Unsupported public record schema")
    if any(record.get("verification") != "unverified-local" for record in (manifest, report)):
        raise ValueError("Local packages cannot claim official verification")
    if report.get("manifest") != manifest:
        raise ValueError("Run manifest and report manifest disagree")
    validate_config(*(manifest.get(key) for key in ("track", "task_id", "condition", "seed")))
    budget, calls = manifest.get("max_calls"), report.get("calls")
    if type(budget) is not int or budget < 1 or type(calls) is not int or not 0 <= calls <= budget:
        raise ValueError("Invalid call budget or completed call count")
    if report.get("error") is not None:
        raise ValueError("Incomplete run: keep the evidence, but do not package as a completed submission")
    status = terminal_result_status(report.get("result"))
    trace = [_record_json(line) for line in records["trajectory.jsonl"].splitlines()]
    if len(trace) != 1 + 2 * calls:
        raise ValueError("Trajectory does not contain the reported completed calls")
    for index, row in enumerate(trace):
        is_action = index % 2 == 1
        key = "actions" if is_action else "observation"
        step = (index + 1) // 2
        if not isinstance(row, dict) or set(row) != {"step", key} or type(row["step"]) is not int or row["step"] != step:
            raise ValueError("Trajectory steps are missing, out of order or duplicated")
        if is_action:
            if not isinstance(row[key], list) or not 1 <= len(row[key]) <= 64:
                raise ValueError("Trajectory action chunk is invalid")
        elif observation_status(row[key]) != (status if index == len(trace) - 1 else "running"):
            raise ValueError("Trajectory terminal state disagrees with the report")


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
    _validate_submission(records)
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
        interrupted = None
        try:
            report = run_episode(client, policy, track=track, task_id=job["task_id"],
                condition=job["condition"], seed=seed, output=output / trial_id,
                max_calls=max_calls, model_name=model_name, model_revision=model_revision,
                trial_id=trial_id)
        except (KeyboardInterrupt, SystemExit) as exc:
            # run_episode has persisted the incomplete attempt in finally.
            # Include it in the suite denominator before honoring the stop.
            report = json.loads((output / trial_id / "report.json").read_text(encoding="utf-8"))
            interrupted = exc
        records.append({"trial_id":trial_id, "task_id":job["task_id"],
                        "condition":job["condition"], "error":report["error"],
                        "result":report["result"]})
        completed = []
        for record in records:
            if record["error"] is not None:
                continue
            try:
                terminal_result_status(record["result"])
            except ValueError:
                continue
            completed.append(record)
        successes = sum(r["result"]["status"] == "success" for r in completed)
        summary = dict(schema="arc-independent-suite-report-v1", verification="unverified-local",
                       track=track, seed=seed, expected_conditions=len(jobs),
                       attempted=len(records), completed=len(completed), successes=successes,
                       failures=len(completed)-successes, incomplete=len(records)-len(completed),
                       complete=len(completed)==len(jobs), records=records)
        # Update after each trial so an interrupted suite retains its actual
        # denominator and never silently drops a failed attempt.
        dump(output / "suite-report.json", summary)
        if interrupted is not None:
            raise interrupted
    return summary
