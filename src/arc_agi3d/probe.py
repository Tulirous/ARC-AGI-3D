"""One live motion and a stop. This is a wiring check, not a benchmark result."""
import argparse
import base64
import json
from pathlib import Path

from .client import ArcClient, ArcError
from .protocol import CONDITIONS, PROTOCOLS, PUBLIC_TASKS


def motion(track):
    if track == "g1-f":
        return [{"type": "turn", "deg": 15}]
    axes = {"x": 0.1, "yaw": 0.0}
    if track == "mini2-sdk":
        axes["y"] = 0.0
    return [{"base_velocity": axes.copy()} for _ in range(25)] + [
        {"base_velocity": {key: 0.0 for key in axes}}]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--track", required=True, choices=tuple(PROTOCOLS))
    parser.add_argument("--task", default="RF02-L1", choices=PUBLIC_TASKS)
    parser.add_argument("--condition", default="standard", choices=CONDITIONS)
    parser.add_argument("--endpoint")
    parser.add_argument("--output", type=Path, help="New directory for before/after camera PNGs")
    args = parser.parse_args()
    url = args.endpoint or ("http://127.0.0.1:4461" if args.track == "quanta-x1" else "http://127.0.0.1:4460")
    try:
        client = ArcClient(url)
        with client.create(track=args.track, task_id=args.task, condition=args.condition, seed=42) as e:
            before = e.observation
            if e.done or before.get("track") != args.track:
                raise ValueError("Unexpected initial observation")
            after = e.act(motion(args.track))
            if before["time"] == after["time"] or not after["images"]:
                raise ValueError("Expected a new observation after the action")
            if args.output:
                args.output.mkdir(parents=True, exist_ok=False)
            for phase, obs in (("before", before), ("after", after)):
                for i, key in enumerate(sorted(obs["images"])):
                    png = base64.b64decode(obs["images"][key]["png_b64"], validate=True)
                    if not png.startswith(b"\x89PNG\r\n\x1a\n"):
                        raise ValueError("Expected a PNG camera frame")
                    if args.output:
                        (args.output / f"{phase}-{i}.png").write_bytes(png)
            result = e.close()
        print(json.dumps({"track": args.track, "task": args.task, "instruction": before["instruction"],
                          "renderer": e.manifest.get("renderer"),
                          "camera_order": sorted(after["images"]), "start": before["time"],
                          "end": after["time"], "close_status": result["status"],
                          "official": False}, ensure_ascii=False, indent=2))
    except (ValueError, ArcError, KeyError, OSError) as exc:
        parser.exit(1, f"Probe failed: {exc}\n")


if __name__ == "__main__":
    main()
