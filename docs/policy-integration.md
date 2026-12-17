# 接入自己的模型 · Connect your model

[下载本地包 / Download the local kit](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip) · [运行环境 / Setup](quickstart.md) · [动作格式 / Actions](protocol.md)

解压后打开根目录的 `my_policy.py`，改 `Policy.decide()` 即可接入模型。启动器负责加载机器人、选择关卡、执行动作和记录结果。无需 Git、机器人驱动或关卡代码，所有动作都在仿真中执行。

Open `my_policy.py` at the root of the extracted kit and replace `Policy.decide()`. The launcher loads the simulated robot and tasks, executes actions and records results. You need no Git checkout, hardware drivers or scene imports.

## 1. 先试一次调用 · Test one policy call

在解压目录运行。若只下载了启动器，请把[策略模板](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/my_policy.py)放在 `start.py` 旁。模型依赖装在运行 `start.py` 的 Python 3.12 环境中。

Run from the extracted directory. If you downloaded only the launcher, save the [policy template](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/my_policy.py) beside `start.py`. Install model dependencies in the Python 3.12 environment you use to run the launcher.

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model demo --model-revision v1 --task RF02-L1 --max-calls 1
```

模板只让 G1/F 转身 15°，换用 `mini2-sdk` 或 `quanta-x1` 则短暂前进后请求停车。一次调用后若任务尚未结束，会出现 `client_call_limit` 并返回退出码 1。此测试没有成绩。

The template turns G1/F by 15°. With `mini2-sdk` or `quanta-x1`, it moves forward briefly and requests a stop. Expect `client_call_limit` and exit code 1 if the task is still running after this call. This check produces no score.

## 2. 从观测生成动作 · Map observations to actions

`my_policy:create` 指定模块名和无参数工厂函数。SDK 加载一次策略，每局先调用 `reset()`，再重复调用 `act(observation)`。模板会把每路图像解成 PNG 文件字节，再传给 `decide`。假设你已有一个 `my_model.py`，其中的 `predict` 函数返回本机器人的动作列表，可以这样调用。

`my_policy:create` names a module and a zero-argument factory. The SDK loads the policy once, calls `reset()` before each episode and calls `act(observation)` for each decision. The template decodes each camera's Base64 to PNG file bytes. The example below assumes your own `my_model.py` exposes a `predict` function that returns an action list for this robot.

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

- **输入 / Inputs**　`pngs` 按相机名索引。若模型需要 RGB 像素，请在策略的 Python 环境安装 Pillow，使用模板内的解码示例。Each value is a complete PNG. For RGB pixels, install Pillow in the policy environment and use the commented decoder in the template.
- **输出 / Output**　返回由非空字典组成的列表，至少包含一个动作。若模型输出文字或张量，先按[动作格式](protocol.md)转换为可序列化的数值与字段。Return a nonempty list of action dictionaries. Convert text or tensors to the selected robot's JSON fields and finite numbers first.
- **记忆 / Memory**　可在 `__init__` 加载权重。每局在 `reset()` 清空对话、缓存动作和模型的任务记忆。Load weights once in `__init__`. Clear conversation history, pending commands and episode-specific model state in `reset()`.

## 3. 换成模型版本，跑单局或整套 · Run your policy

将模型名和版本换成实际值。它们只用于记录，加载模型的代码放在策略里。先单局测试，确认动作正常后再运行第二条命令。Use your actual model name and revision. These are record labels. Your policy loads the model. Test one episode before launching the 48-episode suite.

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision rev-1 --task RF04-L2 --condition abstract

python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision rev-1
```

## 已有本地服务时 · With an existing local runtime

若已安装 SDK 并启动对应的运行包，在 `my_policy.py` 所在目录运行以下命令。每次使用新的输出目录。If the SDK is installed and your runtime is running, use these commands from the policy directory. Choose a fresh output directory for each run.

```bash
export PYTHONPATH="$PWD${PYTHONPATH:+:$PYTHONPATH}"
arc-eval run --track g1-f --task RF04-L2 --condition abstract \
  --policy my_policy:create --model my-model --model-revision rev-1 --output runs/one
arc-eval suite --track g1-f --policy my_policy:create \
  --model my-model --model-revision rev-1 --output runs/public
```

[查看结果 / Read results](results.md) · [申请代测 / Request evaluation](submissions.md)
