"""Installed policy for checking the public action interface."""


class Policy:
    def reset(self):
        pass

    def act(self, observation):
        track = observation["track"]
        if track == "g1-f":
            return [{"type": "wait", "s": 1}]
        if track == "quanta-x1":
            return [{"base_velocity": {"x": 0, "yaw": 0}}]
        if track == "mini2-sdk":
            return [{"base_velocity": {"x": 0, "y": 0, "yaw": 0}}]
        raise ValueError("Unknown observation track")


def create():
    return Policy()
