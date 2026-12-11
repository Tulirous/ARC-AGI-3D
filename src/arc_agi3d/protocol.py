"""Public task inventory and paper counting rules, not task solutions."""
SCENES = tuple(f"RF{i:02d}" for i in range(1, 13))
LEVELS = ("L1", "L2", "L3", "L4")
CONDITIONS = ("standard", "abstract")
TERMINAL_STATUSES = frozenset({"success", "failed", "timeout"})


def observation_status(observation):
    """Unknown or missing state is a protocol error, never task completion."""
    if not isinstance(observation, dict):
        raise ValueError("Observation must be an object with a known status")
    status = observation.get("status")
    if not isinstance(status, str) or status not in TERMINAL_STATUSES | {"running"}:
        raise ValueError("Observation has no known task status")
    return status


def terminal_result_status(result):
    """A terminal task outcome has both an explicit status and matching bool."""
    if not isinstance(result, dict):
        raise ValueError("Result must be a terminal task outcome")
    status = result.get("status")
    if not isinstance(status, str) or status not in TERMINAL_STATUSES:
        raise ValueError("Result is not a terminal task outcome")
    if type(result.get("success")) is not bool or result["success"] != (status == "success"):
        raise ValueError("Result success flag disagrees with its terminal status")
    return status


def matrix(track, seed=42, *, transfer=False):
    if track not in {"g1-f", "mini2-sdk"}:
        raise ValueError("Unknown track")
    if transfer and track != "g1-f":
        raise ValueError("Mini2 transfer protocol has not been validated; use independent tasks")
    jobs = [dict(track=track, task_id=f"{scene}-{level}", condition=condition, seed=seed,
                 kind="independent", scored=True)
            for condition in CONDITIONS for scene in SCENES for level in LEVELS]
    if transfer:
        for condition in CONDITIONS:
            for scene in SCENES:
                chain = f"{scene}-{condition}-s{seed}"
                jobs.extend(dict(track=track, task_id=f"{scene}-{level}", condition=condition,
                                 seed=seed, kind=kind, scored=scored, chain_id=chain)
                            for level, kind, scored in (("L2", "transfer_source", False),
                                                        ("L3", "transfer_target", True)))
    return jobs
