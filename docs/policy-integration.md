# Connect your model

[![中文](assets/zh-CN.svg)](policy-integration.zh-CN.md)

[Download the local kit](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip) · [System setup](quickstart.md) · [Robot actions](protocol.md)

Open `my_policy.py` in the extracted kit and replace `Policy.decide()`. The launcher loads the simulated robot and tasks, executes actions and records results. You need no Git checkout, hardware drivers or scene imports.

## 1. Test one policy call

Run from the extracted directory. If you downloaded only the launcher, save the [policy template](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/my_policy.py) beside `start.py`. Install your model dependencies in the Python 3.12 environment that runs the launcher.

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model demo --model-revision v1 --task RF02-L1 --max-calls 1
```

The template turns Unitree G1 by 15°. With `mini2-sdk` or `quanta-x1`, it moves forward briefly and requests a stop. Expect `client_call_limit` and exit code 1 if the task is still running after this call. This check produces no score.

## 2. Turn observations into actions

`my_policy:create` names a module and a zero-argument factory. The SDK loads the policy once, calls `reset()` before each episode and calls `act(observation)` for each decision.

The template decodes each camera’s Base64 image into PNG file bytes and passes them to `decide`. The following example assumes your own `my_model.py` exposes a `predict` function that returns an action list for the selected robot.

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

- **Images.** Each value in `pngs` is a complete PNG indexed by camera name. For RGB pixels, install Pillow in the policy environment and use the commented decoder in the template.
- **Actions.** Return a nonempty list of action dictionaries. Convert text or tensors to the robot’s [action fields](protocol.md) and finite JSON numbers first.
- **Memory.** Load weights once in `__init__`. Clear conversation history, pending commands and episode-specific model state in `reset()`.

## 3. Run your policy

Use your actual model name and revision. These flags label your results. Your policy loads the model. Test a single episode first, then omit `--task` to run all 48 episodes.

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision rev-1 --task RF04-L2 --condition abstract

python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision rev-1
```

## With an existing local runtime

If you installed the SDK and started the matching runtime separately, run these commands from the directory containing `my_policy.py`. Choose a fresh output directory for each run.

```bash
export PYTHONPATH="$PWD${PYTHONPATH:+:$PYTHONPATH}"
arc-eval run --track g1-f --task RF04-L2 --condition abstract \
  --policy my_policy:create --model my-model --model-revision rev-1 --output runs/one
arc-eval suite --track g1-f --policy my_policy:create \
  --model my-model --model-revision rev-1 --output runs/public
```

[Read results](results.md) · [Request official evaluation](submissions.md)
