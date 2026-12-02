"""Wiring check, not a task-solving baseline. Never claims task success."""


class Policy:
    def reset(self):
        pass

    def act(self, observation):
        if observation.get("track") == "g1-f":
            return [{"type": "wait", "s": 1}]
        return [{"base_velocity": {"x": 0, "y": 0, "yaw": 0}}]


def create():
    return Policy()
