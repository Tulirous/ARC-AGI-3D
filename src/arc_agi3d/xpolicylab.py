"""ARC Mini2 joint profile for XPolicyLab's environment-side policy client.

This is an explicit ARC profile: grippers are normalized closure (0=open),
not metres. Model adapters must target this profile before evaluation.
"""
from __future__ import annotations

import base64
import math

XPL_COMMIT = "e17e8b0934d193374a1aa16d90c9f0c64ca46d2e"
JOINTS = ("shoulder_pan", "shoulder_lift", "elbow_flex", "wrist_flex", "wrist_yaw", "wrist_roll")
PROFILE = "arc-mini2-joint-v1"


def _vector(value, width, key, low=None, high=None):
    if hasattr(value, "tolist"):
        value = value.tolist()
    if not isinstance(value, (list, tuple)) or len(value) != width:
        raise ValueError(f"{key} requires {width} values")
    result = []
    for number in value:
        if isinstance(number, bool) or not isinstance(number, (int, float)) or not math.isfinite(number):
            raise ValueError(f"{key} requires finite numbers")
        if low is not None and not low <= number <= high:
            raise ValueError(f"{key} is outside declared limits")
        result.append(float(number))
    return result


def action_from_xpl(action):
    required = {f"{side}_{part}_joint_state" for side in ("left", "right") for part in ("arm", "ee")}
    optional = {"arc_base_velocity", "arc_lift_position"}
    if not isinstance(action, dict) or not required <= action.keys() or action.keys() - required - optional:
        raise ValueError("Expected complete ARC Mini2 dual-arm joint action")
    converted = {"joint_positions": {}, "gripper_positions": {}}
    for side in ("left", "right"):
        values = _vector(action[f"{side}_arm_joint_state"], 6, side + " arm", -3.14, 3.14)
        converted["joint_positions"].update({f"{side}_{name}": number for name, number in zip(JOINTS, values)})
        converted["gripper_positions"][side] = _vector(action[f"{side}_ee_joint_state"], 1, side + " closure", 0, 1)[0]
    if "arc_base_velocity" in action:
        values = _vector(action["arc_base_velocity"], 3, "base velocity")
        if math.hypot(values[0], values[1]) > .5 or abs(values[2]) > 1.:
            raise ValueError("Base velocity exceeds Mini2 limits")
        converted["base_velocity"] = dict(zip(("x", "y", "yaw"), values))
    else:
        # A model that does not implement the mobile extension must not retain
        # a preceding command's base motion.
        converted["base_velocity"] = dict(x=0., y=0., yaw=0.)
    if "arc_lift_position" in action:
        converted["lift_position"] = _vector(action["arc_lift_position"], 1, "lift", 0, .6)[0]
    return converted


def observation_to_xpl(observation):
    p = observation["proprioception"]
    state = {}
    for side in ("left", "right"):
        state[f"{side}_arm_joint_state"] = [p["joint_positions"][f"{side}_{name}"] for name in JOINTS]
        state[f"{side}_ee_joint_state"] = [p["gripper_positions"][side]]
    if "lift_position" in p:
        state["arc_lift_position"] = [p["lift_position"]]
    if "base_velocity" in p:
        state["arc_base_velocity"] = [p["base_velocity"][k] for k in ("x", "y", "yaw")]
    vision = {}
    for camera, image in observation.get("images", {}).items():
        png = base64.b64decode(image["png_b64"], validate=True)
        if not png.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError("Camera did not contain PNG data")
        # The pinned XPolicyLab decoder treats unmarked PNG bytes as its
        # legacy BGR container. Send decoded RGB arrays, which it preserves,
        # rather than silently reversing red and blue at the policy server.
        try:
            import cv2
            import numpy as np
        except ImportError as exc:
            raise RuntimeError("XPolicyLab images require numpy and opencv-python-headless") from exc
        bgr = cv2.imdecode(np.frombuffer(png, dtype=np.uint8), cv2.IMREAD_COLOR)
        if bgr is None:
            raise ValueError("Invalid camera PNG")
        vision[camera] = {"color": cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)}
    # Deliberately no extra_info.detailed_instruction: abstract conditions
    # must never receive the standard instructions as an auxiliary field.
    return {"vision": vision, "state": state, "instruction": observation["instruction"],
            "data_format_version": "v1.0", "env_idx": 0,
            "additional_info": {"arc_profile": PROFILE, "gripper_unit": "normalized_closure",
                                "simulation_time": observation.get("time", {}).get("simulation")}}


class XPolicyLabPolicy:
    def __init__(self, url, *, evaluation_id, trial_id, client=None):
        if client is None:
            try:
                from client_server.ws.model_client import WsModelClient
            except ImportError as exc:
                raise RuntimeError("Install the pinned XPolicyLab checkout and add it to PYTHONPATH") from exc
            client = WsModelClient(url=url, evaluation_id=evaluation_id, trial_id=trial_id,
                                   max_connect_attempts=1, request_timeout_s=120)
        self.client = client

    def reset(self):
        self.client.call(func_name="reset")

    def begin_episode(self, trial_id):
        self.client.trial_id = trial_id

    def act(self, observation):
        self.client.call(func_name="update_obs", obs=observation_to_xpl(observation))
        chunk = self.client.call(func_name="get_action")
        if not isinstance(chunk, (list, tuple)) or not 1 <= len(chunk) <= 64:
            raise ValueError("XPolicyLab must return 1..64 actions")
        # Validate the entire chunk before applying any action.
        return [action_from_xpl(action) for action in chunk]

    def close(self):
        self.client.close()
