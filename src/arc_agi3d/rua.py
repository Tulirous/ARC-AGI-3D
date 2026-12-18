"""Public HTTP client for the ARC-AGI-3D RUA simulation interface (`/rua/v1`).

Provides leak-free sensor observations (Three.js `arc-live-20261217` RGB by
default, strictly opt-in metric depth), REP-103 camera calibration and 3D
deprojection, analytical-Jacobian IK/FK, interruptible sensor-driven
primitives, asynchronous preemption, real-time / fixed-latency pacing, fast
in-process reset, and deterministic snapshot/restore.

Like `ArcClient`, mutating action requests are never silently retried.
"""
from __future__ import annotations

import base64
from dataclasses import dataclass, field
import json
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from .protocol import CONDITIONS, PUBLIC_TASKS, SCENES, observation_status, strict_json

RUA_TRACKS = ("quanta-x1", "mini2-sdk", "g1-sdk")
PACING_MODES = ("step_locked", "realtime", "fixed_latency")
RENDER_MODES = ("arc_live",)


class RUAError(RuntimeError):
    pass


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise RUAError("RUA simulation endpoint redirected; verify the runtime URL")


def validate_rua_config(
    *,
    track: str,
    task_id: str,
    condition: str,
    seed: int,
    pacing_mode: str,
    render_mode: str,
) -> None:
    if not isinstance(track, str) or track not in RUA_TRACKS:
        raise ValueError("track must be one of " + ", ".join(RUA_TRACKS))
    if not isinstance(task_id, str) or task_id not in PUBLIC_TASKS:
        raise ValueError(
            "Public runs support L1–L4 in "
            + ", ".join(SCENES)
            + ". Request an official evaluation for reserved scenes."
        )
    if not isinstance(condition, str) or condition not in CONDITIONS:
        raise ValueError("condition must be standard or abstract")
    if type(seed) is not int or not 0 <= seed < 2**32:
        raise ValueError("seed must be a uint32 integer")
    if not isinstance(pacing_mode, str) or pacing_mode not in PACING_MODES:
        raise ValueError("pacing_mode must be one of " + ", ".join(PACING_MODES))
    if not isinstance(render_mode, str) or render_mode not in RENDER_MODES:
        raise ValueError(
            "render_mode must be one of "
            + ", ".join(RENDER_MODES)
            + " (pure MuJoCo grey-box RGB is disabled for evaluation)"
        )


class RUAClient:
    def __init__(self, base_url: str = "http://127.0.0.1:4470", *, timeout: float = 120.0):
        parsed = urlsplit(base_url)
        if (
            parsed.scheme not in {"http", "https"}
            or not parsed.hostname
            or parsed.username is not None
            or parsed.password is not None
            or parsed.query
            or parsed.fragment
        ):
            raise ValueError("Use an http(s) gateway URL without credentials or query")
        if parsed.scheme == "http" and parsed.hostname not in {"localhost", "127.0.0.1", "::1"}:
            raise ValueError("Remote RUA simulation gateways require HTTPS")
        self.base_url = base_url.rstrip("/")
        self.timeout = float(timeout)
        self._opener = build_opener(_NoRedirect())

    def _request(
        self,
        method: str,
        path: str,
        payload: dict[str, Any] | None = None,
        token: str | None = None,
    ) -> dict[str, Any]:
        body = None if payload is None else json.dumps(payload, allow_nan=False).encode("utf-8")
        headers = {"Accept": "application/json"}
        if body is not None:
            headers["Content-Type"] = "application/json"
        if token:
            headers["Authorization"] = "Bearer " + token
        request = Request(self.base_url + "/rua/v1" + path, body, headers, method=method)
        try:
            with self._opener.open(request, timeout=self.timeout) as response:
                raw = response.read(32 * 1024 * 1024 + 1)
                if len(raw) > 32 * 1024 * 1024:
                    raise RUAError("Runtime response exceeds 32 MiB")
                data = strict_json(raw)
                if not isinstance(data, dict) or data.get("error") is not None or data.get("ok", True) is not True:
                    raise RUAError("Runtime did not return a successful response")
                return data
        except HTTPError as error:
            raise RUAError(f"Runtime rejected {method} {path}: HTTP {error.code}") from None
        except (URLError, TimeoutError, OSError) as error:
            raise RUAError("Runtime transport failed; action execution is unknown. No retry was made.") from error
        except (ValueError, RecursionError) as error:
            raise RUAError("Runtime did not return valid JSON") from error

    def health(self) -> dict[str, Any]:
        return self._request("GET", "/health")

    def catalog(self) -> dict[str, Any]:
        return self._request("GET", "/catalog")

    def create(
        self,
        *,
        track: str = "quanta-x1",
        task_id: str = "RF02-L1",
        condition: str = "standard",
        seed: int = 42,
        pacing_mode: str = "step_locked",
        realtime_scale: float = 1.0,
        fixed_latency_s: float = 0.0,
        domain_randomization: bool = False,
        include_depth: bool = False,
        render_mode: str = "arc_live",
        camera_width: int = 320,
        camera_height: int = 240,
        max_ticks: int | None = None,
    ) -> "RUAEpisode":
        validate_rua_config(
            track=track,
            task_id=task_id,
            condition=condition,
            seed=seed,
            pacing_mode=pacing_mode,
            render_mode=render_mode,
        )
        payload: dict[str, Any] = {
            "track": track,
            "task_id": task_id,
            "condition": condition,
            "seed": seed,
            "pacing_mode": pacing_mode,
            "realtime_scale": float(realtime_scale),
            "fixed_latency_s": float(fixed_latency_s),
            "domain_randomization": bool(domain_randomization),
            "include_depth": bool(include_depth),
            "render_mode": render_mode,
            "camera_width": int(camera_width),
            "camera_height": int(camera_height),
        }
        if max_ticks is not None:
            payload["max_ticks"] = int(max_ticks)
        response = self._request("POST", "/episodes", payload)
        return RUAEpisode(
            client=self,
            episode_id=response["episode_id"],
            observation=response["observation"],
            manifest=response["manifest"],
            _token=response["control_token"],
        )


@dataclass
class RUAEpisode:
    client: RUAClient = field(repr=False)
    episode_id: str
    observation: dict[str, Any]
    manifest: dict[str, Any]
    _token: str = field(repr=False)
    _closed: bool = field(default=False, repr=False)

    def _path(self, suffix: str) -> str:
        if self._closed:
            raise RUAError("Episode is closed")
        return "/episodes/" + quote(self.episode_id, safe="") + suffix

    def observe(
        self,
        *,
        include_images: bool = True,
        include_depth: bool | None = None,
        cameras: list[str] | None = None,
        width: int | None = None,
        height: int | None = None,
    ) -> dict[str, Any]:
        params: dict[str, str] = {"include_images": "true" if include_images else "false"}
        if include_depth is not None:
            params["include_depth"] = "true" if include_depth else "false"
        if cameras:
            params["cameras"] = ",".join(cameras)
        if width is not None:
            params["width"] = str(int(width))
        if height is not None:
            params["height"] = str(int(height))
        response = self.client._request("GET", self._path("/observation?" + urlencode(params)), token=self._token)
        self.observation = response["observation"]
        return self.observation

    def act(
        self,
        actions: list[dict[str, Any]] | None = None,
        *,
        primitive: dict[str, Any] | None = None,
        include_images: bool = True,
        include_depth: bool | None = None,
        cameras: list[str] | None = None,
        width: int | None = None,
        height: int | None = None,
        preempt: bool = False,
    ) -> dict[str, Any]:
        if (actions is None) == (primitive is None):
            raise ValueError("Provide exactly one of actions or primitive")
        payload: dict[str, Any] = {
            "include_images": bool(include_images),
            "preempt": bool(preempt),
        }
        if actions is not None:
            payload["actions"] = actions
        if primitive is not None:
            payload["primitive"] = primitive
        if include_depth is not None:
            payload["include_depth"] = bool(include_depth)
        if cameras:
            payload["cameras"] = list(cameras)
        if width is not None:
            payload["width"] = int(width)
        if height is not None:
            payload["height"] = int(height)
        response = self.client._request("POST", self._path("/actions"), payload, token=self._token)
        self.observation = response["observation"]
        return self.observation

    def act_async(
        self,
        actions: list[dict[str, Any]] | None = None,
        *,
        primitive: dict[str, Any] | None = None,
        preempt: bool = False,
    ) -> dict[str, Any]:
        if (actions is None) == (primitive is None):
            raise ValueError("Provide exactly one of actions or primitive")
        payload: dict[str, Any] = {"preempt": bool(preempt)}
        if actions is not None:
            payload["actions"] = actions
        if primitive is not None:
            payload["primitive"] = primitive
        return self.client._request("POST", self._path("/actions/async"), payload, token=self._token)

    def cancel(self, chunk_id: str) -> dict[str, Any]:
        return self.client._request(
            "DELETE",
            self._path("/actions/" + quote(str(chunk_id), safe="")),
            token=self._token,
        )

    def solve_ik(
        self,
        arm: str,
        *,
        position: list[float] | None = None,
        quat_xyzw: list[float] | None = None,
        use_lift: bool = False,
        max_iters: int = 60,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "arm": arm,
            "use_lift": bool(use_lift),
            "max_iters": int(max_iters),
        }
        if position is not None:
            payload["position"] = list(position)
        if quat_xyzw is not None:
            payload["quat_xyzw"] = list(quat_xyzw)
        return self.client._request("POST", self._path("/ik"), payload, token=self._token)["ik"]

    def fk(self, *, joint_positions: dict[str, float] | None = None) -> dict[str, Any]:
        payload = {"joint_positions": joint_positions} if joint_positions is not None else {}
        return self.client._request("POST", self._path("/fk"), payload, token=self._token)["ee_poses"]

    def deproject(
        self,
        camera_id: str,
        *,
        pixels: list[list[float]] | None = None,
        bbox: list[float] | None = None,
        width: int = 320,
        height: int = 240,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "camera_id": camera_id,
            "width": int(width),
            "height": int(height),
        }
        if pixels is not None:
            payload["pixels"] = pixels
        if bbox is not None:
            payload["bbox"] = bbox
        return self.client._request("POST", self._path("/deproject"), payload, token=self._token)["deprojection"]

    def reset(
        self,
        *,
        seed: int | None = None,
        condition: str | None = None,
        domain_randomization: bool | None = None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {}
        if seed is not None:
            if type(seed) is not int or not 0 <= seed < 2**32:
                raise ValueError("seed must be a uint32 integer")
            payload["seed"] = seed
        if condition is not None:
            if condition not in CONDITIONS:
                raise ValueError("condition must be standard or abstract")
            payload["condition"] = condition
        if domain_randomization is not None:
            payload["domain_randomization"] = bool(domain_randomization)
        response = self.client._request("POST", self._path("/reset"), payload, token=self._token)
        self.observation = response["observation"]
        return self.observation

    def snapshot(self, snapshot_id: str = "default") -> dict[str, Any]:
        return self.client._request(
            "POST",
            self._path("/snapshot"),
            {"snapshot_id": snapshot_id},
            token=self._token,
        )["snapshot"]

    def restore(self, snapshot_id: str = "default") -> dict[str, Any]:
        response = self.client._request(
            "POST",
            self._path("/restore"),
            {"snapshot_id": snapshot_id},
            token=self._token,
        )
        self.observation = response["observation"]
        return self.observation

    def rgb_png_bytes(self, camera_id: str) -> bytes:
        images = self.observation.get("images") or {}
        if camera_id not in images or "png_b64" not in images[camera_id]:
            raise KeyError(f"Camera {camera_id!r} RGB PNG not present in current observation")
        return base64.b64decode(images[camera_id]["png_b64"])

    def depth_png_bytes(self, camera_id: str) -> bytes:
        images = self.observation.get("images") or {}
        if camera_id not in images or "depth_png_b64" not in images[camera_id]:
            raise KeyError(
                f"Camera {camera_id!r} depth PNG not present; pass include_depth=True to request opt-in depth"
            )
        return base64.b64decode(images[camera_id]["depth_png_b64"])

    @property
    def done(self) -> bool:
        try:
            return observation_status(self.observation) != "running"
        except ValueError as exc:
            raise RUAError(str(exc)) from None

    def close(self) -> dict[str, Any]:
        result = self.client._request("POST", self._path("/close"), {}, token=self._token)["result"]
        self._closed = True
        self._token = ""
        return result

    def __enter__(self) -> "RUAEpisode":
        return self

    def __exit__(self, *exc: Any) -> None:
        if not self._closed:
            self.close()
