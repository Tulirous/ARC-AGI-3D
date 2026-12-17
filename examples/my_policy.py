"""ARC-AGI-3D simulation policy. Try one call, then replace decide().
仿真策略模板。先用 --max-calls 1 检查接线，再替换 decide()。
"""

import base64


class Policy:
    def reset(self):
        """Called before each episode. 每局清空记忆和待执行动作。"""
        self.history = []

    def act(self, observation):
        # One PNG file per camera. 每个值都是一张完整的 PNG 文件的字节。
        pngs = {
            name: base64.b64decode(image["png_b64"], validate=True)
            for name, image in observation["images"].items()
        }
        return self.decide(observation, pngs)

    def decide(self, observation, pngs):
        """Replace these fixed test motions with your model. 用你的模型替换以下测试动作。"""
        # Typical inputs / 常用输入
        # observation["instruction"], pngs, observation.get("proprioception")
        # Optional RGB decoding with Pillow / 需要 RGB 像素时可使用 Pillow
        # from io import BytesIO
        # from PIL import Image
        # rgb = {key: Image.open(BytesIO(data)).convert("RGB") for key, data in pngs.items()}

        track = observation["track"]
        if track == "g1-f":
            return [{"type": "turn", "deg": 15}]

        # Move for 25 ticks, then request a stop. 前进 25 步，再发一次停车指令。
        if track == "mini2-sdk":
            velocity = {"x": 0.1, "y": 0.0, "yaw": 0.0}
        elif track == "quanta-x1":
            velocity = {"x": 0.1, "yaw": 0.0}
        else:
            raise ValueError(f"Unknown track {track!r}")
        actions = [{"base_velocity": velocity.copy()} for _ in range(25)]
        actions.append({"base_velocity": dict.fromkeys(velocity, 0.0)})
        return actions


def create():
    """SDK entry point / SDK 入口 my_policy:create"""
    return Policy()
