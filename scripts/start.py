#!/usr/bin/env python3
"""ARC-AGI-3D v0.1.0a5 · 本地试跑与公开测评 / Local probe and public evaluation."""
import argparse
import contextlib
import hashlib
import http.client
import json
import os
from pathlib import Path, PurePosixPath
import platform
import re
import secrets
import selectors
import shutil
import signal
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.request
import zipfile

VERSION = "0.1.0a5"
BASE = f"https://github.com/Tulirous/ARC-AGI-3D/releases/download/v{VERSION}/"
WHEEL = f"arc_agi3d-{VERSION}-py3-none-any.whl"
EVEN = "arc-even-linux-x86_64.tar.gz"
QUANTA = "arc-quanta-x1-linux-x86_64.tar.gz"
# Published release sizes and SHA-256. Never fetch replacement hashes at runtime.
ASSETS = {
    WHEEL: (26729, "f0d7d70b9645b1d69dbfd934a7c560d9f3ca0334a0430a0d3fc3091c5a0800ee"),
    EVEN: (235137298, "33510f3fa37707fd48fcb244a8d8e3b2856488050f7ffa01c0830dff81803422"),
    QUANTA: (140285779, "66b0e7b709b897a4a8df91d82dd17714dfeecc30626464ed635e892455596e12"),
}
TRACKS = {"g1-f": EVEN, "mini2-sdk": EVEN, "quanta-x1": QUANTA}
CACHE = Path(".arc-agi3d")


def say(text):
    print(text, file=sys.stderr, flush=True)


def options(argv=None):
    parser = argparse.ArgumentParser(
        description=__doc__, allow_abbrev=False, formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""推荐 Ubuntu 24.04 x86_64、/usr/bin/python3.12、Chrome 或 Chromium。
Use a regular user with sandboxed Chrome or Chromium. Set ARC_CHROME if needed.
Quanta 另需 xvfb 和 xauth / Quanta also requires xvfb and xauth.
把对应 tar.gz 和 SDK wheel 放进 .arc-agi3d/ 可离线运行。复跑时换新输出目录。
Preload the archives in .arc-agi3d/ for offline use. Rerun with a fresh output path.
  python3.12 start.py --track g1-f
  python3.12 start.py --track mini2-sdk --task RF04-L2 --output sample
  python3.12 start.py --track quanta-x1 --policy my_policy:create --model NAME --model-revision REV
策略使用当前 Python；默认跑 48 局，加 --task 只跑一局。仅执行可信策略。
Policies run in this Python environment. Use trusted code. Add --task for one trial.
本地结果未经官方认证 / Local results are unverified.""")
    parser.add_argument("--track", required=True, choices=tuple(TRACKS), help="赛道 / Track")
    parser.add_argument("--task", metavar="RF02-L1", help="单局任务 / One task (default probe RF02-L1)")
    parser.add_argument("--condition", choices=("standard", "abstract"), help="单局指令 / Single-trial instruction")
    parser.add_argument("--output", type=Path, help="新输出目录 / New output directory (default .arc-agi3d/runs/...)")
    parser.add_argument("--policy", metavar="MODULE:FACTORY", help="策略入口，省略则试跑 / Policy, omit for a motion probe")
    parser.add_argument("--model", help="模型名 / Model name")
    parser.add_argument("--model-revision", help="模型版本 / Model revision")
    parser.add_argument("--max-calls", type=int, metavar="N", help="每局策略调用上限 / Calls per trial (150)")
    parser.add_argument("--offline", action="store_true", help="只使用本地安装包 / Never download assets")
    args = parser.parse_args(argv)
    if args.task is not None and not re.fullmatch(r"RF(?:02|04|06|08|10|12)-L[1-4]", args.task):
        parser.error("仅开放偶数场景 / Choose RF02, RF04, RF06, RF08, RF10 or RF12 with L1–L4.")
    if args.policy is not None:
        if not re.fullmatch(r"[\w.]+:\w+", args.policy) or not all(
                (v or "").strip() for v in (args.model, args.model_revision)):
            parser.error("策略需要 / Supply --policy module:factory --model NAME --model-revision REV")
        if args.condition and not args.task:
            parser.error("完整套件包含两种指令 / Use --task with --condition. The suite includes both.")
        if args.max_calls is not None and args.max_calls < 1:
            parser.error("--max-calls 必须为正 / Must be positive")
    elif any(v is not None for v in (args.model, args.model_revision, args.max_calls)):
        parser.error("请指定策略 / Supply --policy for model settings.")
    args.output = args.output or CACHE / "runs" / f"{args.track}-{time.strftime('%Y%m%d-%H%M%S')}-{secrets.token_hex(3)}"
    if os.path.lexists(args.output):
        parser.error(f"输出目录已存在，请换新路径 / Choose a new output path: {args.output}")
    return args


def prerequisites(track):
    if (sys.platform != "linux" or platform.machine() not in ("x86_64", "amd64")
            or sys.version_info[:2] != (3, 12) or not os.access("/usr/bin/python3.12", os.X_OK)):
        raise RuntimeError("请使用 Linux x86_64 和 Python 3.12 / Requires Linux x86_64, Python 3.12 and /usr/bin/python3.12.")
    if os.geteuid() == 0:
        raise RuntimeError("请使用普通账户 / Run as a non-root user with the browser sandbox enabled.")
    if track == "quanta-x1" and not all(shutil.which(tool, path="/usr/bin:/bin") for tool in ("xvfb-run", "xauth")):
        raise RuntimeError("Quanta 需要 xvfb 和 xauth / Install xvfb and xauth for Quanta.")
    custom = os.environ.get("ARC_CHROME")
    for name in ([custom] if custom else ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]):
        browser = shutil.which(name)
        if browser:
            return str(Path(browser).absolute())
    raise RuntimeError("需要 Chrome 或 Chromium / Install Chrome or Chromium or set ARC_CHROME to its executable.")


def verify(path, name):
    size, expected = ASSETS[name]
    if path.is_file() and path.stat().st_size == size:
        with path.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() == expected:
                return path
    raise ValueError(f"文件校验失败，请移走后重试 / Size or SHA-256 mismatch. Move aside and retry: {path}")


def asset(cache, name, offline):
    path = cache / name
    if os.path.lexists(path):
        say(f"校验本地文件 / Verifying {path}")
        return verify(path, name)
    if offline:
        raise FileNotFoundError(f"缺少离线文件 / Preload {path} from {BASE}{name}")
    size = ASSETS[name][0]
    say(f"正在下载 / Downloading {name} ({size / 1e6:.1f} MB)")
    request = urllib.request.Request(BASE + name, headers={"User-Agent": f"arc-agi3d-start/{VERSION}"})
    with tempfile.TemporaryDirectory(dir=cache) as temp:
        partial = Path(temp) / name
        with urllib.request.urlopen(request, timeout=90) as response, partial.open("xb") as file:
            if not response.geturl().startswith("https://"):
                raise ValueError("需要安全下载 / Expected HTTPS")
            count = 0
            while block := response.read(1024 * 1024):
                count += len(block)
                if count > size:
                    raise ValueError(f"下载超过预期大小 / Oversized file: {name}")
                file.write(block)
                if count % (32 * 1024 * 1024) == 0:
                    say(f"  {count / size:.0%}")
        verify(partial, name)
        os.replace(partial, path)
    return path


def unpack(archive, work):
    root, entry = ("arc-quanta-x1", "arc-quanta") if archive.name == QUANTA else ("arc-even", "arc-even")
    # Use a new private directory every time. No previous extracted code is trusted.
    with tarfile.open(archive, "r:gz") as tar:
        members = tar.getmembers()
        for item in members:
            path = PurePosixPath(item.name)
            if (not path.parts or path.parts[0] != root or ".." in path.parts
                    or not (item.isdir() or item.isfile())):
                raise ValueError(f"不安全的归档路径 / Unsafe archive entry: {item.name!r}")
        tar.extractall(work, members=members, filter="data")
    executable = work / root / entry
    if not executable.is_file() or not os.access(executable, os.X_OK):
        raise RuntimeError(f"缺少可执行入口 / Missing runtime launcher: {entry}")
    return executable


def install_sdk(wheel, work, policy):
    # This pinned wheel contains only pure Python and dist-info. No pip, build
    # backend or network access is needed to install it in a private site directory.
    envdir = work / "venv"
    python = envdir / "bin/python"
    site = envdir / "lib/python3.12/site-packages"
    try:
        subprocess.run([sys.executable, "-I", "-m", "venv", "--without-pip", str(envdir)],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        if not site.is_dir() or not python.exists():
            raise RuntimeError("venv unavailable")
    except (OSError, subprocess.CalledProcessError, RuntimeError):
        say("无法创建 venv，使用临时 SDK / Using a private SDK directory without venv.")
        site, python = work / "sdk", Path(sys.executable)
    with zipfile.ZipFile(wheel) as package:
        for entry in package.infolist():
            path = PurePosixPath(entry.filename)
            if (not path.parts or ".." in path.parts or
                    path.parts[0] not in ("arc_agi3d", f"arc_agi3d-{VERSION}.dist-info")):
                raise ValueError("SDK 路径无效 / Unexpected SDK path")
            package.extract(entry, site)
    if not (site / "arc_agi3d/probe.py").is_file():
        raise ValueError("SDK 不完整 / Incomplete SDK")
    # Use the invoking interpreter for model code. Keep its installed packages,
    # the current policy directory, and existing project search paths available.
    return str(sys.executable if policy else python), str(site)


def stop(process):
    if process.poll() is not None:
        return
    process.terminate()
    try:
        process.wait(timeout=30)
    except subprocess.TimeoutExpired:
        if process.poll() is None:
            os.killpg(process.pid, signal.SIGKILL)
        process.wait(timeout=10)


@contextlib.contextmanager
def gateway(executable, chrome):
    env = dict(os.environ, ARC_CHROME=chrome)
    for key in ("PYTHONPATH", "PYTHONHOME", "NODE_OPTIONS", "NODE_PATH"):
        env.pop(key, None)
    process = subprocess.Popen([str(executable), "--port", "0"], cwd=executable.parent,
                               stdout=subprocess.PIPE, env=env, start_new_session=True, text=True)
    try:
        with selectors.DefaultSelector() as selector:
            selector.register(process.stdout, selectors.EVENT_READ)
            if not selector.select(90):
                raise RuntimeError("服务启动超时 / Runtime startup timed out.")
        url = process.stdout.readline(128).strip()
        match = re.fullmatch(r"http://127\.0\.0\.1:([1-9][0-9]{0,4})", url)
        if not match or int(match[1]) > 65535 or process.poll() is not None:
            raise RuntimeError("本地服务未启动 / Local runtime failed. Check the error above.")
        say(f"本地服务 / Local runtime {url}")
        yield url
    finally:
        stop(process)
        process.stdout.close()


def command(args, url):
    common = ["--track", args.track, "--endpoint", url, "--output", str(args.output)]
    trial = ["--task", args.task or "RF02-L1", "--condition", args.condition or "standard"]
    if not args.policy:
        return ["arc_agi3d.probe", *common, *trial]
    return ["arc_agi3d.cli", "run" if args.task else "suite", *common, *(trial if args.task else []),
            "--policy", args.policy, "--model", args.model, "--model-revision", args.model_revision,
            "--max-calls", str(args.max_calls or 150)]


def run_policy(args, cmd, env):
    report = args.output / ("report.json" if args.task else "suite-report.json")
    if args.task:
        say(f"运行单局 / Running one trial: {args.task} ({args.condition or 'standard'})")
    else:
        say("已选择完整公开套件，0/48 / Starting 48 trials. Use --task to run just one.")
    process = subprocess.Popen(cmd, env=env, start_new_session=True)
    last = 0
    try:
        while True:
            try:
                process.wait(timeout=1)
            except subprocess.TimeoutExpired:
                pass
            if not args.task and report.is_file():
                try:
                    progress = json.loads(report.read_bytes())
                    if progress["attempted"] > last:
                        last = progress["attempted"]
                        say(f"已运行 / Attempted {last}/48 · 未完成 / Incomplete {progress['incomplete']}")
                except (OSError, ValueError, KeyError):
                    pass  # The SDK may still be writing this checkpoint.
            if process.returncode is not None:
                break
    except KeyboardInterrupt:
        process.send_signal(signal.SIGINT)
        try:
            process.wait(timeout=15)
        except subprocess.TimeoutExpired:
            stop(process)
        raise
    finally:
        if process.poll() is None:
            stop(process)
    if process.returncode == 0:
        return 0
    return 1 if process.returncode == 1 and report.is_file() else 2


def evaluate(args, url, python, site):
    env = os.environ.copy()
    paths = [site]
    if args.policy:
        paths.extend([str(Path.cwd()), env.get("PYTHONPATH", "")])
    env["PYTHONPATH"] = os.pathsep.join(filter(None, paths))
    bypass = env.get("no_proxy", env.get("NO_PROXY", ""))
    env["no_proxy"] = env["NO_PROXY"] = "127.0.0.1,localhost," + bypass
    base = [python, "-B", "-P", "-m"]
    cmd = base + command(args, url)
    if not args.policy:
        say(f"单局试跑并保存画面 / One motion probe with PNGs: {args.task or 'RF02-L1'} ({args.condition or 'standard'})")
        result = subprocess.run(cmd, env=env, stdout=subprocess.PIPE)
        if result.returncode:
            return 2
        data = json.loads(result.stdout)
        with (args.output / "probe.json").open("x", encoding="utf-8") as file:
            json.dump(data, file, ensure_ascii=False, indent=2)
        print(result.stdout.decode("utf-8"), end="")
        return 0
    code = run_policy(args, cmd, env)
    if code:
        return code
    if not args.task:
        say("核验 48 局记录 / Checking all 48 local records")
        result = subprocess.run(base + ["arc_agi3d.cli", "verify-suite", str(args.output)], env=env)
        if result.returncode:
            return 2
    return 0


def launch(args):
    chrome = prerequisites(args.track)
    CACHE.mkdir(mode=0o700, exist_ok=True)
    wheel = asset(CACHE, WHEEL, args.offline)
    archive = asset(CACHE, TRACKS[args.track], args.offline)
    say(f"安装临时 SDK 并解包 / Preparing SDK and runtime v{VERSION}")
    with tempfile.TemporaryDirectory(dir=CACHE.resolve()) as tmp:
        work = Path(tmp)
        executable = unpack(archive, work)
        python, site = install_sdk(wheel, work, args.policy)
        say(f"输出目录 / Output {args.output.absolute()}")
        with gateway(executable, chrome) as url:
            code = evaluate(args, url, python, site)
    if code == 0:
        say(f"完成，本地结果未经认证 / Done. Unverified local output: {args.output.absolute()}")
    elif code == 1:
        say(f"评测未完成，请检查报告 / Incomplete evaluation. Check the report in {args.output}.")
    else:
        say("运行失败，请检查错误及策略依赖 / Failed. Check the errors above and your policy dependencies.")
    return code


def main(argv=None):
    try:
        return launch(options(argv))
    except KeyboardInterrupt:
        say("已中断 / Interrupted")
        return 130
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError, tarfile.TarError,
            zipfile.BadZipFile, http.client.HTTPException) as exc:
        say(f"启动或执行失败 / Setup or run failed: {exc}")
        return 2


if __name__ == "__main__":
    def interrupted(*_):
        raise KeyboardInterrupt
    signal.signal(signal.SIGTERM, interrupted)
    raise SystemExit(main())
