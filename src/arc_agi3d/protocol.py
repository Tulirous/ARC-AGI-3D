"""Public task inventory and paper counting rules, not task solutions."""
SCENES = tuple(f"RF{i:02d}" for i in range(1, 13))
LEVELS = ("L1", "L2", "L3", "L4")
CONDITIONS = ("standard", "abstract")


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
