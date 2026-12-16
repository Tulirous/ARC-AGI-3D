"""Small HTTP client for the versioned local evaluation gateway.

All game actions are deliberate, non-retried requests. A transport timeout is
ambiguous: the action may have executed. Inspect or close the episode; never
silently replay a robot action.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from .protocol import (CONDITIONS, PROTOCOLS, PUBLIC_TASKS, SCENES, observation_status,
                       strict_json, validate_actions)


class ArcError(RuntimeError):
    pass


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ArcError("Evaluation endpoint redirected; verify the runtime URL")


def validate_config(track, task_id, condition, seed):
    if not isinstance(track, str) or track not in PROTOCOLS:
        raise ValueError("track must be one of " + ", ".join(PROTOCOLS))
    if not isinstance(task_id, str) or task_id not in PUBLIC_TASKS:
        raise ValueError("Public runs support L1–L4 in " + ", ".join(SCENES)
                         + ". Request an official evaluation for reserved scenes.")
    if not isinstance(condition, str) or condition not in CONDITIONS:
        raise ValueError("condition must be standard or abstract")
    if type(seed) is not int or not 0 <= seed < 2**32:
        raise ValueError("seed must be a uint32 integer")


class ArcClient:
    def __init__(self, base_url="http://127.0.0.1:4460", *, timeout=120):
        parsed = urlsplit(base_url)
        if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username is not None or parsed.password is not None or parsed.query or parsed.fragment:
            raise ValueError("Use an http(s) gateway URL without credentials or query")
        if parsed.scheme == "http" and parsed.hostname not in {"localhost", "127.0.0.1", "::1"}:
            raise ValueError("Remote evaluation gateways require HTTPS")
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self._opener = build_opener(_NoRedirect())

    def _request(self, method, path, payload=None, token=None):
        body = None if payload is None else json.dumps(payload, allow_nan=False).encode()
        headers = {"Content-Type": "application/json", "Accept": "application/json"}
        if token:
            headers["Authorization"] = "Bearer " + token
        request = Request(self.base_url + "/arc/v1" + path, body, headers, method=method)
        try:
            with self._opener.open(request, timeout=self.timeout) as response:
                raw = response.read(32 * 1024 * 1024 + 1)
                if len(raw) > 32 * 1024 * 1024:
                    raise ArcError("Runtime response exceeds 32 MiB")
                data = strict_json(raw)
                if not isinstance(data, dict) or data.get("error") is not None or data.get("ok", True) is not True:
                    raise ArcError("Runtime did not return a successful response")
                return data
        except HTTPError as error:
            # Never echo raw server exceptions, paths, or credentials.
            raise ArcError(f"Runtime rejected {method} {path}: HTTP {error.code}") from None
        except (URLError, TimeoutError, OSError) as error:
            raise ArcError("Runtime transport failed; action execution is unknown. No retry was made.") from error
        except (ValueError, RecursionError) as error:
            raise ArcError("Runtime did not return valid JSON") from error

    def health(self):
        return self._request("GET", "/health")

    def catalog(self):
        return self._request("GET", "/catalog")

    def create(self, *, track, task_id, condition="standard", seed=42):
        validate_config(track, task_id, condition, seed)
        response = self._request("POST", "/episodes", dict(track=track, task_id=task_id, condition=condition, seed=seed))
        episode = Episode(self, response["episode_id"], response["observation"], response["manifest"], response["control_token"])
        if response.get("viewer_token"):
            episode.viewer_url = self.base_url + "/viewer#" + episode.episode_id + "." + response["viewer_token"]
        return episode


@dataclass
class Episode:
    client: ArcClient = field(repr=False)
    episode_id: str
    observation: dict
    manifest: dict
    _token: str = field(repr=False)
    viewer_url: str | None = field(default=None, repr=False)
    _closed: bool = field(default=False, repr=False)

    def _path(self, suffix):
        if self._closed:
            raise ArcError("Episode is closed")
        return "/episodes/" + quote(self.episode_id, safe="") + suffix

    def observe(self):
        response = self.client._request("GET", self._path("/observation"), token=self._token)
        self.observation = response["observation"]
        return self.observation

    def act(self, actions):
        validate_actions(actions, self.manifest.get("track"))
        response = self.client._request("POST", self._path("/actions"), {"actions": actions}, self._token)
        self.observation = response["observation"]
        return self.observation

    @property
    def done(self):
        try:
            return observation_status(self.observation) != "running"
        except ValueError as exc:
            raise ArcError(str(exc)) from None

    def close(self):
        result = self.client._request("POST", self._path("/close"), {}, self._token)["result"]
        self._closed = True
        self._token = ""
        return result

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        if not self._closed:
            self.close()
