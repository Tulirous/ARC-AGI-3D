"""Public task inventory and paper counting rules, not task solutions."""
import json
import math

# Public execution is restricted to whole scenes. Keep the historical paper
# inventory separate so a schedule cannot grant access to a reserved task.
PUBLIC_SPLIT = "public-even-v1"
SCENES = ("RF02", "RF04", "RF06", "RF08", "RF10", "RF12")
PAPER_SCENES = tuple(f"RF{i:02d}" for i in range(1, 13))
LEVELS = ("L1", "L2", "L3", "L4")
CONDITIONS = ("standard", "abstract")
PUBLIC_TASKS = tuple(f"{scene}-{level}" for scene in SCENES for level in LEVELS)
PROTOCOLS = {
    "g1-f": "arc-g1-headless-v1",
    "mini2-sdk": "arc-mini2-headless-v1",
    "quanta-x1": "arc-quanta-x1-headless-v1",
}
TERMINAL_STATUSES = frozenset({"success", "failed", "timeout"})


def strict_json(data):
    def invalid_constant(value):
        raise ValueError("JSON objects must contain finite JSON numbers")

    def unique_object(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError("JSON objects must not contain duplicate JSON fields")
            result[key] = value
        return result

    def finite_float(value):
        result = float(value)
        if not math.isfinite(result):
            invalid_constant(value)
        return result

    return json.loads(data, parse_constant=invalid_constant, parse_float=finite_float,
                      object_pairs_hook=unique_object)


def validate_selection(record, requested):
    """Check fields echoed by the gateway, including JSON types."""
    if not isinstance(record, dict):
        raise ValueError("Expected a runtime record")
    if record.get("verification", "unverified-local") != "unverified-local" or record.get("official") is True:
        raise ValueError("Local records cannot claim official verification")
    for key in ("track", "task_id", "condition", "seed"):
        if key in record and (type(record[key]) is not type(requested[key]) or record[key] != requested[key]):
            raise ValueError(f"Runtime {key} differs from requested selection")


def validate_actions(actions, track):
    limit = 5 if track == "g1-f" else 64
    if not isinstance(actions, list) or not 1 <= len(actions) <= limit:
        raise ValueError(f"Expected a list of 1..{limit} actions")
    for action in actions:
        if not isinstance(action, dict) or not action:
            raise ValueError("Each action must be a nonempty object")
        if track == "g1-f" and (not isinstance(action.get("type"), str) or not action["type"].strip()):
            raise ValueError("G1 actions require an action type")


def observation_status(observation):
    """Unknown or missing state is a protocol error, never task completion."""
    if not isinstance(observation, dict):
        raise ValueError("Observation must be an object with a known status")
    status = observation.get("status")
    if not isinstance(status, str) or status not in TERMINAL_STATUSES | {"running"}:
        raise ValueError("Observation has no known task status")
    if "success" in observation and (type(observation["success"]) is not bool or
                                     observation["success"] != (status == "success")):
        raise ValueError("Observation success flag disagrees with its status")
    return status


def terminal_result_status(result):
    """A terminal task outcome has both an explicit status and matching bool."""
    if not isinstance(result, dict):
        raise ValueError("Result must be a terminal task outcome")
    if result.get("error") is not None or result.get("cleanup_error") is not None:
        raise ValueError("Result contains an execution error")
    status = result.get("status")
    if not isinstance(status, str) or status not in TERMINAL_STATUSES:
        raise ValueError("Result is not a terminal task outcome")
    if type(result.get("success")) is not bool or result["success"] != (status == "success"):
        raise ValueError("Result success flag disagrees with its terminal status")
    return status


def matrix(track, seed=42, *, transfer=False):
    """Plan the public suite, or reconstruct the historical G1/F schedule only."""
    if type(seed) is not int or not 0 <= seed < 2**32:
        raise ValueError("seed must be a uint32 integer")
    if not isinstance(track, str) or track not in PROTOCOLS:
        raise ValueError("Unknown track")
    if transfer and track != "g1-f":
        raise ValueError("The historical paper schedule is available for G1/F only")
    scenes = PAPER_SCENES if transfer else SCENES
    jobs = [dict(track=track, task_id=f"{scene}-{level}", condition=condition, seed=seed,
                 kind="independent", scored=True)
            for condition in CONDITIONS for scene in scenes for level in LEVELS]
    if transfer:
        for condition in CONDITIONS:
            for scene in PAPER_SCENES:
                chain = f"{scene}-{condition}-s{seed}"
                jobs.extend(dict(track=track, task_id=f"{scene}-{level}", condition=condition,
                                 seed=seed, kind=kind, scored=scored, chain_id=chain)
                            for level, kind, scored in (("L2", "transfer_source", False),
                                                        ("L3", "transfer_target", True)))
    return jobs
