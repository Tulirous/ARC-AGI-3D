# ARC echo policy

A minimal, untrained policy for checking the ARC Mini2 → XPolicyLab → ARC action path. It returns the observed arm joint positions, gripper closures and optional lift position, with zero base velocity. It ignores RGB and instructions. It does **not** solve tasks, define a competitive baseline, or certify a runtime release.

From the repository root, install the SDK and the pinned official XPolicyLab checkout:

```bash
git submodule update --init XPolicyLab
python -m pip install -e . -e ./XPolicyLab
python scripts/serve_policy.py --config policy/arc_echo/deploy.json
```

In another terminal with the same environment, connect to a matching ARC runtime:

```bash
arc-eval run --endpoint http://127.0.0.1:4460 \
  --track mini2-sdk --task RF03-L1 --condition standard --seed 42 \
  --xpl-url ws://127.0.0.1:19090 \
  --model arc-echo-wiring --model-revision YOUR_CHECKOUT_SHA \
  --max-calls 3 --output runs/echo-wiring
arc-eval report runs/echo-wiring
```

This bounded wiring run normally ends with `client_call_limit`. That is an incomplete run, not a submission; do not package it as an official score. The public runtime is pending release acceptance; the example needs a separately available compatible runtime.

`deploy.json` is the ARC launcher configuration, not the upstream XPolicyLab policy deployment schema. `Model(config)` implements `reset()`, `update_obs(obs)` and `get_action()`. `action_horizon` defaults to one and can be set to 1–64. Joint values are radians; grippers use **0 open / 1 closed**, not meters; lift uses meters. Every chunk item has independent storage. `reset()` clears the observation, so `get_action()` before the next update fails.

The server binds to loopback by default and serves one evaluation identity. Restart it between separate `arc-eval` invocations. One `suite` invocation reuses its connection and resets the model for each episode. Stop with Ctrl-C. Loading a policy executes its local Python code; only load model configurations you trust.

See [policy integration](../../docs/policy-integration.md) for the observation/action contract and replacing this example with your model.

中文：该策略只用于接线检查，会保持测得关节与升降位置、停止底盘，不会完成任务。三轮示例通常因客户端次数限制结束，不能用于入榜。每次独立评测命令前应重启策略服务；完整 `suite` 内由评测器逐回合重置策略。
