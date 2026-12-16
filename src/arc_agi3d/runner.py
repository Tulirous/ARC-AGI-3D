"""Local evaluation recording. Results are always unverified submissions."""
from __future__ import annotations

import hashlib
import importlib
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path
from tempfile import SpooledTemporaryFile
import uuid
import zipfile

from . import __version__
from .client import validate_config
from .protocol import (PUBLIC_SPLIT, matrix, observation_status, strict_json, terminal_result_status,
                       validate_actions, validate_selection)


def dump(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
                    encoding="utf-8", errors="backslashreplace")


def _canonical(value):
    # Python's equality alone treats true, 1 and 1.0 as interchangeable.
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def _write_row(trace, digest, row):
    data = (json.dumps(row, allow_nan=False) + "\n").encode()
    trace.write(data)
    trace.flush()
    digest.update(data)


def load_policy(entry):
    module, separator, name = entry.partition(":")
    if not separator or not module or not name or "." in name:
        raise ValueError("Policy entry must be module:factory")
    # Older checkout instructions used the examples directory, which is
    # absent from the wheel and from the installed console script's path.
    if entry == "examples.idle_policy:create":
        module = "arc_agi3d.idle_policy"
    return getattr(importlib.import_module(module), name)()


def run_episode(client, policy, *, track, task_id, condition, seed, output, max_calls=150,
                model_name="unspecified", model_revision="unspecified", trial_id=None, suite_id=None):
    validate_config(track, task_id, condition, seed)
    if type(max_calls) is not int or max_calls < 1:
        raise ValueError("max_calls must be a positive integer")
    output = Path(output)
    output.mkdir(parents=True, exist_ok=False)
    manifest = dict(schema="arc-public-run-v1", sdk_version=__version__, split=PUBLIC_SPLIT, track=track,
                    task_id=task_id, condition=condition, seed=seed, max_calls=max_calls,
                    model={"name": model_name, "revision": model_revision},
                    verification="unverified-local", created_at=datetime.now(timezone.utc).isoformat())
    if trial_id is not None:
        manifest["trial_id"] = trial_id
    if suite_id is not None:
        manifest["suite_id"] = suite_id
    dump(output / "run.json", manifest)
    episode = None
    error = None
    result = None
    calls = 0
    terminal_status = None
    interruption = None
    cleanup_error = None
    digest = None
    try:
        # Trial initialization is part of the attempt and must survive in the
        # report if a policy connection/reset fails before creating a runtime.
        if trial_id is not None and hasattr(policy, "begin_episode"):
            policy.begin_episode(trial_id)
        episode = client.create(track=track, task_id=task_id, condition=condition, seed=seed)
        # Keep an immutable JSON snapshot, even for in-process clients.
        manifest["runtime"] = strict_json(_canonical(episode.manifest))
        dump(output / "run.json", manifest)
        validate_selection(manifest["runtime"], manifest)
        with (output / "trajectory.jsonl").open("xb") as trace:
            digest = hashlib.sha256()
            _write_row(trace, digest, {"step": 0, "observation": episode.observation})
            validate_selection(episode.observation, manifest)
            policy.reset()
            while not episode.done and calls < max_calls:
                actions = strict_json(_canonical(policy.act(episode.observation)))
                # Preserve an attempted action even if the connection fails.
                _write_row(trace, digest, {"step": calls + 1, "actions": actions})
                validate_actions(actions, track)
                observation = episode.act(actions)
                calls += 1
                _write_row(trace, digest, {"step": calls, "observation": observation})
                validate_selection(observation, manifest)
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
                result = strict_json(_canonical(episode.close()))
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
                validate_selection(result, manifest)
                if terminal_result_status(result) != terminal_status:
                    raise ValueError("Close result differs from the observed terminal state")
            except ValueError:
                error = "invalid_terminal_result"
        report = dict(schema="arc-public-report-v1", verification="unverified-local",
                      manifest=manifest, calls=calls, result=result, error=error)
        if cleanup_error is not None:
            report["cleanup_error"] = cleanup_error
        if digest is not None:
            report["trajectory_sha256"] = digest.hexdigest()
        dump(output / "report.json", report)
    if interruption is not None:
        raise interruption
    return report


def _validate_submission(records, source, snapshot=None):
    manifest = strict_json(records["run.json"])
    report = strict_json(records["report.json"])
    if not isinstance(manifest, dict) or not isinstance(report, dict):
        raise ValueError("Public run and report must be objects")
    if manifest.get("schema") != "arc-public-run-v1" or report.get("schema") != "arc-public-report-v1":
        raise ValueError("Unsupported public record schema")
    if any(record.get("verification") != "unverified-local" for record in (manifest, report)):
        raise ValueError("Local packages cannot claim official verification")
    if _canonical(report.get("manifest")) != _canonical(manifest):
        raise ValueError("Run manifest and report manifest disagree")
    validate_config(*(manifest.get(key) for key in ("track", "task_id", "condition", "seed")))
    validate_selection(manifest.get("runtime"), manifest)
    sdk = manifest.get("sdk_version")
    if not isinstance(sdk, str) or not sdk.strip():
        raise ValueError("Missing SDK version")
    if manifest.get("split", PUBLIC_SPLIT if sdk in {"0.1.0a1", "0.1.0a2", "0.1.0a3"} else None) != PUBLIC_SPLIT:
        raise ValueError("Wrong public split")
    budget, calls = manifest.get("max_calls"), report.get("calls")
    if type(budget) is not int or budget < 1 or type(calls) is not int or not 0 <= calls <= budget:
        raise ValueError("Invalid call budget or completed call count")
    if "error" not in report or report["error"] is not None or report.get("cleanup_error") is not None:
        raise ValueError("Incomplete run: keep the evidence, but do not package as a completed submission")
    status = terminal_result_status(report.get("result"))
    validate_selection(report["result"], manifest)
    digest = hashlib.sha256()
    count = 0
    for index, line in enumerate(source):
        row = strict_json(line)
        is_action = index % 2 == 1
        key = "actions" if is_action else "observation"
        step = (index + 1) // 2
        if not isinstance(row, dict) or set(row) != {"step", key} or type(row["step"]) is not int or row["step"] != step:
            raise ValueError("Trajectory steps are missing, out of order or duplicated")
        if is_action:
            validate_actions(row[key], manifest["track"])
        else:
            validate_selection(row[key], manifest)
            if observation_status(row[key]) != (status if index == 2 * calls else "running"):
                raise ValueError("Trajectory terminal state disagrees with the report")
        if snapshot is not None:
            snapshot.write(line)
        digest.update(line)
        count += 1
    if count != 1 + 2 * calls:
        raise ValueError("Trajectory does not contain the reported completed calls")
    if sdk not in {"0.1.0a1", "0.1.0a2"} or "trajectory_sha256" in report:
        if report.get("trajectory_sha256") != digest.hexdigest():
            raise ValueError("Trajectory checksum differs from the episode report")
    return digest.hexdigest()


def package_submission(run_directory, destination):
    """Only package the explicit public record set; never an arbitrary tree."""
    root = Path(run_directory)
    names = ("run.json", "report.json", "trajectory.jsonl")
    for name in names:
        path = root / name
        if not path.is_file() or path.is_symlink():
            raise ValueError(f"Missing regular public record: {name}")
    records = {name: (root / name).read_bytes() for name in ("run.json", "report.json")}
    index = {name: hashlib.sha256(data).hexdigest() for name, data in records.items()}
    # Camera traces can be much larger than RAM. Archive the same bytes we
    # validated, even if the source file changes before the ZIP is written.
    with SpooledTemporaryFile(max_size=8 * 1024 * 1024) as snapshot:
        with (root / "trajectory.jsonl").open("rb") as source:
            index["trajectory.jsonl"] = _validate_submission(records, source, snapshot)
        large = snapshot.tell() >= 2**30
        snapshot.seek(0)
        with zipfile.ZipFile(destination, "x", compression=zipfile.ZIP_DEFLATED) as archive:
            for name, data in records.items():
                archive.writestr(name, data)
            with archive.open("trajectory.jsonl", "w", force_zip64=large) as stream:
                shutil.copyfileobj(snapshot, stream)
            archive.writestr("checksums.json", json.dumps(index, indent=2) + "\n")
    return index


def _runtime_binding(runtime):
    """Compare declared build metadata without per-task selections or IDs."""
    fields = {"build", "protocol", "protocols", "task_protocols", "renderer",
              "dependencies", "scoring", "paper_equivalent", "python_abi", "node", "v8"}
    selected = {k: v for k, v in runtime.items() if k in fields or k.endswith("_sha256")}
    return hashlib.sha256(_canonical(selected)).hexdigest() if selected else None


def run_suite(client, policy, *, track, seed, output, max_calls=150,
              model_name="unspecified", model_revision="unspecified"):
    """Run all 48 public conditions and preserve every failed or incomplete run.

    This deliberately does not execute the paper's L2→L3 transfer harness.
    A policy must clear its episode memory in reset(). XPolicyLab keeps one
    evaluation connection and changes trial_id before each reset.
    """
    jobs = matrix(track, seed)
    if type(max_calls) is not int or max_calls < 1:
        raise ValueError("max_calls must be a positive integer")
    output = Path(output)
    output.mkdir(parents=True, exist_ok=False)
    suite_id = uuid.uuid4().hex
    plan = dict(schema="arc-independent-suite-v1", split=PUBLIC_SPLIT, track=track, seed=seed,
                suite_id=suite_id, sdk_version=__version__,
                verification="unverified-local", jobs=jobs, max_calls=max_calls,
                model={"name":model_name,"revision":model_revision})
    dump(output / "suite.json", plan)
    records = []
    summary = None
    binding = None
    completed = successes = 0
    for index, job in enumerate(jobs):
        trial_id = f"{index:03d}-{job['task_id']}-{job['condition']}-s{seed}"
        interrupted = None
        try:
            report = run_episode(client, policy, track=track, task_id=job["task_id"],
                condition=job["condition"], seed=seed, output=output / trial_id,
                max_calls=max_calls, model_name=model_name, model_revision=model_revision,
                trial_id=trial_id, suite_id=suite_id)
        except (KeyboardInterrupt, SystemExit) as exc:
            # run_episode has persisted the incomplete attempt in finally.
            # Include it in the suite denominator before honoring the stop.
            report = strict_json((output / trial_id / "report.json").read_bytes())
            interrupted = exc
        runtime = report.get("manifest", {}).get("runtime")
        current = _runtime_binding(runtime) if isinstance(runtime, dict) else None
        error = report["error"]
        if error is None:
            try:
                status = terminal_result_status(report["result"])
            except ValueError:
                error = "invalid_terminal_result"
            else:
                if completed == 0:
                    binding = current
                if current != binding:
                    error = "runtime_binding_mismatch"
                else:
                    completed += 1
                    successes += int(status == "success")
        records.append({"trial_id": trial_id, "task_id": job["task_id"],
                        "condition": job["condition"], "error": error,
                        "report_sha256": hashlib.sha256(_canonical(report)).hexdigest(),
                        "runtime_binding_sha256": current, "result": report["result"]})
        summary = dict(schema="arc-independent-suite-report-v1", verification="unverified-local", split=PUBLIC_SPLIT,
                       suite_id=suite_id, sdk_version=__version__,
                       track=track, seed=seed, expected_conditions=len(jobs),
                       runtime_binding_sha256=binding,
                       attempted=len(records), completed=completed, successes=successes,
                       failures=completed-successes, incomplete=len(records)-completed,
                       complete=completed==len(jobs), records=records)
        # Update after each trial so an interrupted suite retains its actual
        # denominator and never silently drops a failed attempt.
        dump(output / "suite-report.json", summary)
        if interrupted is not None:
            raise interrupted
    return summary
