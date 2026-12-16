from __future__ import annotations

import argparse
import json
import platform
import shutil
import sys
import uuid
from pathlib import Path

from .client import ArcClient, ArcError, validate_config
from .protocol import CONDITIONS, PROTOCOLS, PUBLIC_SPLIT, PUBLIC_TASKS, matrix, strict_json
from .runner import load_policy, package_submission, run_episode, run_suite
from .verify import verify_suite


def main(argv=None):
    parser = argparse.ArgumentParser(prog="arc-eval")
    sub = parser.add_subparsers(dest="command", required=True)
    doctor = sub.add_parser("doctor", help="Check local prerequisites and optionally the runtime")
    doctor.add_argument("--endpoint")
    catalog = sub.add_parser("catalog", help="Read runtime task support and release status")
    catalog.add_argument("--endpoint", default="http://127.0.0.1:4460")
    plan = sub.add_parser("matrix", help="Print an execution matrix; does not run a model")
    plan.add_argument("--track", choices=tuple(PROTOCOLS), required=True)
    plan.add_argument("--seed", type=int, default=42)
    plan.add_argument("--paper-transfer", action="store_true",
                      help="Show the historical G1/F plan only (144 stages, 120 scoring units)")
    run = argparse.ArgumentParser(add_help=False)
    run.add_argument("--endpoint", help="Default localhost port 4461 for Quanta, 4460 otherwise")
    run.add_argument("--track", choices=tuple(PROTOCOLS), required=True)
    run.add_argument("--seed", type=int, default=42)
    group = run.add_mutually_exclusive_group(required=True)
    group.add_argument("--policy", help="Python module:factory exposing reset() and act(observation)")
    group.add_argument("--xpl-url", help="XPolicyLab websocket policy endpoint (Mini2 only)")
    run.add_argument("--output", required=True)
    run.add_argument("--max-calls", type=int, default=150)
    run.add_argument("--model", required=True)
    run.add_argument("--model-revision", required=True)
    single = sub.add_parser("run", parents=[run], help="Run one local episode")
    single.add_argument("--task", required=True)
    single.add_argument("--condition", choices=CONDITIONS, default="standard")
    sub.add_parser("suite", parents=[run], help="Run 24 public tasks × two conditions independently")
    verify = sub.add_parser("verify-suite", help="Check a complete 48-condition public suite offline")
    verify.add_argument("suite_directory")
    pack = sub.add_parser("pack", help="Package a completed local run for review")
    pack.add_argument("run_directory")
    pack.add_argument("destination")
    report = sub.add_parser("report", help="Read a local report without promoting it to an official score")
    report.add_argument("run_directory")
    args = parser.parse_args(argv)
    try:
        if args.command == "doctor":
            data = {"python": platform.python_version(), "os": platform.system(),
                    "architecture": platform.machine(), "docker_cli": shutil.which("docker"),
                    "runtime_verified": False}
            if args.endpoint:
                data["runtime"] = ArcClient(args.endpoint).health()
                # A health response is a declaration from the queried host.
                # It neither verifies the installed image nor certifies the run.
                data["runtime_reports_ready"] = data["runtime"].get("release_ready") is True
            print(json.dumps(data, indent=2))
            return 0
        if args.command == "catalog":
            data = ArcClient(args.endpoint).catalog()
        elif args.command == "matrix":
            jobs = matrix(args.track, args.seed, transfer=args.paper_transfer)
            data = {"split": "paper-history" if args.paper_transfer else PUBLIC_SPLIT,
                    "execution_stages": len(jobs), "scoring_units": sum(j["scored"] for j in jobs), "jobs": jobs}
        elif args.command == "pack":
            data = package_submission(args.run_directory, args.destination)
        elif args.command == "verify-suite":
            data = verify_suite(args.suite_directory)
        elif args.command == "report":
            data = strict_json((Path(args.run_directory) / "report.json").read_bytes())
        else:
            if args.endpoint is None:
                port = 4461 if args.track == "quanta-x1" else 4460
                args.endpoint = f"http://127.0.0.1:{port}"
            if args.max_calls < 1:
                raise ValueError("max-calls must be positive")
            # Reject unsupported selections before importing a policy or
            # opening an XPolicyLab connection.
            validate_config(args.track, getattr(args, "task", PUBLIC_TASKS[0]),
                            getattr(args, "condition", CONDITIONS[0]), args.seed)
            if args.xpl_url:
                if args.track != "mini2-sdk":
                    raise ValueError("XPolicyLab requires mini2-sdk. Use --policy for this track.")
                from .xpolicylab import XPolicyLabPolicy
                policy = XPolicyLabPolicy(args.xpl_url, evaluation_id=uuid.uuid4().hex,
                                          trial_id=getattr(args,"task","suite"))
            else:
                policy = load_policy(args.policy)
            try:
                options = dict(track=args.track, seed=args.seed, output=args.output,
                               max_calls=args.max_calls, model_name=args.model, model_revision=args.model_revision)
                if args.command == "suite":
                    data = run_suite(ArcClient(args.endpoint), policy, **options)
                else:
                    data = run_episode(ArcClient(args.endpoint), policy, task_id=args.task,
                                       condition=args.condition, **options)
            finally:
                if hasattr(policy, "close"):
                    policy.close()
            print(json.dumps(data, indent=2))
            return 1 if data.get("error") or data.get("complete") is False else 0
        print(json.dumps(data, ensure_ascii=False, indent=2))
        return 0
    except (ArcError, ValueError, OSError, KeyError, RecursionError) as exc:
        print(f"arc-eval: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
