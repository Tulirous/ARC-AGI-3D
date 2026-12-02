#!/usr/bin/env python3
"""Launch an ARC model with the official XPolicyLab WebSocket PolicyServer."""
from __future__ import annotations

import argparse
import asyncio
import importlib.util
import json
from pathlib import Path
import sys


ROOT = Path(__file__).resolve().parents[1]


def load_model(config_path):
    path = Path(config_path).resolve()
    config = json.loads(path.read_text(encoding="utf-8"))
    if config.get("schema") != "arc-policy-server-v1":
        raise ValueError("Unsupported policy configuration schema")
    if not isinstance(config.get("policy_name"), str) or not config["policy_name"]:
        raise ValueError("policy_name must be a nonempty string")
    if not isinstance(config.get("model_config"), dict):
        raise ValueError("model_config must be an object")
    model_file = config.get("model_file")
    if not isinstance(model_file, str) or not model_file:
        raise ValueError("model_file must name a local Python file")
    model_path = (path.parent / model_file).resolve()
    spec = importlib.util.spec_from_file_location("arc_local_policy_model", model_path)
    if spec is None or spec.loader is None:
        raise ValueError("Cannot load model_file")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    model = module.Model(config["model_config"])
    for method in ("reset", "update_obs", "get_action"):
        if not callable(getattr(model, method, None)):
            raise ValueError(f"Model must implement {method}()")
    return config, model


async def serve(model, host, port, policy_name):
    # The pinned upstream server imports both client_server and XPolicyLab.utils.
    # Its editable package metadata alone does not expose the latter namespace.
    # Resolve the repository's pinned checkout explicitly, independent of cwd.
    checkout = ROOT / "XPolicyLab"
    if (checkout / "client_server/ws/model_server.py").is_file():
        sys.path[:0] = [str(ROOT), str(checkout)]
    try:
        from client_server.ws.model_server import PolicyServer, PolicyServerConfig
    except ImportError as exc:
        raise RuntimeError(
            "Install the pinned XPolicyLab checkout: "
            "git submodule update --init XPolicyLab; python -m pip install -e ./XPolicyLab"
        ) from exc
    server = PolicyServer(model, PolicyServerConfig(host=host, port=port))
    await server.start()
    print(json.dumps({"policy_name": policy_name, "url": server.url}), flush=True)
    try:
        await server.serve_forever()
    finally:
        await server.stop()


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path,
                        default=ROOT / "policy/arc_echo/deploy.json")
    parser.add_argument("--host", help="Override the configured bind address")
    parser.add_argument("--port", type=int, help="Override the configured port (0 selects a free port)")
    parser.add_argument("--check", action="store_true",
                        help="Load the trusted local model and check its interface without opening a socket")
    args = parser.parse_args(argv)
    config, model = load_model(args.config)
    host = args.host if args.host is not None else config.get("host", "127.0.0.1")
    port = args.port if args.port is not None else config.get("port", 19090)
    if not isinstance(host, str) or not host:
        raise ValueError("host must be a nonempty string")
    if type(port) is not int or not 0 <= port <= 65535:
        raise ValueError("port must be an integer from 0 to 65535")
    if args.check:
        print(json.dumps({"policy_name": config["policy_name"], "interface_valid": True,
                          "socket_started": False, "task_completion_tested": False}))
        return 0
    try:
        asyncio.run(serve(model, host, port, config["policy_name"]))
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
