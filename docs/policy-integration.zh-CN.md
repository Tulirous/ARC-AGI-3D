# 接入自己的模型

[![English](assets/en.svg)](policy-integration.md)

[下载完整自测包](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip) · [运行环境](quickstart.zh-CN.md) · [动作格式](protocol.zh-CN.md)

解压后打开根目录的 `my_policy.py`，替换 `Policy.decide()` 即可接入模型。启动器负责加载仿真机器人和关卡、执行动作并记录结果。无需克隆仓库、安装真机驱动或导入场景代码。

## 1. 先试一次调用

在解压目录运行。若只下载了启动器，请将[策略模板](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/my_policy.py)放在 `start.py` 旁。模型依赖装在运行启动器的 Python 3.12 环境中。

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model demo --model-revision v1 --task RF02-L1 --max-calls 1
```

模板会让 Unitree G1 转身 15°，换用 `mini2-sdk` 或 `quanta-x1` 则短暂前进后请求停车。一次调用后若任务尚未结束，会出现 `client_call_limit` 并返回退出码 1。此测试没有成绩。

## 2. 从观测生成动作

`my_policy:create` 指定模块名和无参数工厂函数。SDK 加载一次策略，每局先调用 `reset()`，再按需重复调用 `act(observation)`。

模板把各路相机的 Base64 图像解成 PNG 文件字节，再传给 `decide`。假设你已有一个 `my_model.py`，其中的 `predict` 函数能返回所选机器人的动作列表，可按下例接入。

```python
def decide(self, observation, pngs):
    from my_model import predict

    return predict(
        instruction=observation["instruction"],
        images=pngs,
        state=observation.get("proprioception"),
        feedback=observation.get("feedback"),
    )
```

- **图像**　`pngs` 按相机名索引，每个值都是一张完整的 PNG。若模型需要 RGB 像素，请在策略环境中安装 Pillow，使用模板内的解码示例。
- **动作**　返回由非空字典组成的列表，至少包含一个动作。若模型输出文字或张量，先按[动作格式](protocol.zh-CN.md)转换为对应字段和可用 JSON 表示的有限数值。
- **记忆**　可在 `__init__` 加载权重。每局在 `reset()` 清空对话、待执行动作和模型的任务记忆。

## 3. 运行自己的策略

将模型名和版本换成实际值。这两个参数只用于记录，模型由策略加载。先测试单局，确认动作正常后再省略 `--task`，运行全部 48 局。

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision rev-1 --task RF04-L2 --condition abstract

python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision rev-1
```

## 已有本地服务时

若已单独安装 SDK 并启动对应的运行包，在 `my_policy.py` 所在目录运行以下命令。每次使用新的输出目录。

```bash
export PYTHONPATH="$PWD${PYTHONPATH:+:$PYTHONPATH}"
arc-eval run --track g1-f --task RF04-L2 --condition abstract \
  --policy my_policy:create --model my-model --model-revision rev-1 --output runs/one
arc-eval suite --track g1-f --policy my_policy:create \
  --model my-model --model-revision rev-1 --output runs/public
```

[查看结果](results.zh-CN.md) · [申请官方代测](submissions.zh-CN.md)
