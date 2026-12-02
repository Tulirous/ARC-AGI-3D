"""Measured-joint echo for testing ARC's XPolicyLab connection.

This is a wiring example, not a task-solving policy or benchmark baseline.
"""
from __future__ import annotations

import math


class Model:
    def __init__(self, config):
        if config.get("arc_profile") != "arc-mini2-joint-v1":
            raise ValueError("arc_echo requires arc-mini2-joint-v1")
        horizon = config.get("action_horizon", 1)
        if type(horizon) is not int or not 1 <= horizon <= 64:
            raise ValueError("action_horizon must be an integer from 1 to 64")
        self.action_horizon = horizon
        self.reset()

    def reset(self):
        self._action = None

    @staticmethod
    def _vector(value, width, name):
        if hasattr(value, "tolist"):
            value = value.tolist()
        if not isinstance(value, (list, tuple)) or len(value) != width:
            raise ValueError(f"{name} requires {width} measured values")
        if any(isinstance(v, bool) or not isinstance(v, (int, float))
               or not math.isfinite(v) for v in value):
            raise ValueError(f"{name} requires finite measured values")
        return [float(v) for v in value]

    def update_obs(self, obs):
        # Fail closed if an incompatible observation arrives after a valid one.
        self._action = None
        if obs.get("additional_info", {}).get("arc_profile") != "arc-mini2-joint-v1":
            raise ValueError("Expected an ARC Mini2 joint-profile observation")
        state = obs["state"]
        action = {}
        for side in ("left", "right"):
            for part, width in (("arm", 6), ("ee", 1)):
                key = f"{side}_{part}_joint_state"
                action[key] = self._vector(state[key], width, key)
        # The base must stop rather than echo a previously moving velocity.
        action["arc_base_velocity"] = [0.0, 0.0, 0.0]
        if "arc_lift_position" in state:
            action["arc_lift_position"] = self._vector(
                state["arc_lift_position"], 1, "arc_lift_position")
        self._action = action

    def get_action(self):
        if self._action is None:
            raise RuntimeError("Call update_obs after each reset before get_action")
        return [{key: values.copy() for key, values in self._action.items()}
                for _ in range(self.action_horizon)]
