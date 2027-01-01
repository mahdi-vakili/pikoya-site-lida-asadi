#!/usr/bin/env python3
"""Pikoya pull-based Git auto-deploy.

Polls one or more GitHub repositories (read-only deploy key) and, whenever the
watched branch changes, deploys the site subdirectory through the existing
pikoya-deploy forced-command script on this host. No inbound connection and no
write credentials are needed on this server.

Each release gets a small `pikoya-release.txt` marker containing the deployed
commit SHA, so the control plane on the other side can wait for the exact
release to become live.
"""
from __future__ import annotations

import argparse
import json
import logging
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

DEFAULT_CONFIG = "/etc/pikoya-git-deploy.json"
DEFAULT_STATE_DIR = "/var/lib/pikoya-git-deploy"
DEFAULT_DEPLOY_CMD = "/usr/local/bin/pikoya-deploy"
MARKER = "pikoya-release.txt"
log = logging.getLogger("pikoya-git-deploy")


class DeployError(RuntimeError):
    pass


def run(cmd, *, env=None, input_data=None, timeout=180, binary=False):
    r = subprocess.run(
        cmd, env=env, input=input_data, timeout=timeout,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    if r.returncode != 0:
        err = (r.stderr or b"").decode("utf-8", "replace")[-1200:]
        out = (r.stdout or b"").decode("utf-8", "replace")[-600:]
        raise DeployError(f"{cmd[0]} failed rc={r.returncode}: {err or out}")
    return r.stdout if binary else r.stdout.decode("utf-8", "replace")


def git_env(cfg):
    env = os.environ.copy()
    env["GIT_TERMINAL_PROMPT"] = "0"
    key = cfg.get("key")
    if not key:
        return env
    opts = [
        "ssh", "-i", os.path.expanduser(key),
        "-o", "IdentitiesOnly=yes",
        "-o", "BatchMode=yes",
        "-o", "StrictHostKeyChecking=accept-new",
        "-o", "ConnectTimeout=10",
        "-o", "ServerAliveInterval=10",
    ]
    port = cfg.get("ssh_port")
    if port:
        opts += ["-p", str(port), "-o", "HostName=ssh.github.com"]
    env["GIT_SSH_COMMAND"] = " ".join(opts)
    return env


def ls_remote(cfg):
    branch = cfg.get("branch", "main")
    out = run(["git", "ls-remote", cfg["repo"], "refs/heads/" + branch],
              env=git_env(cfg), timeout=40)
    for line in out.splitlines():
        parts = line.split()
        if len(parts) == 2:
            return parts[0]
    raise DeployError("branch not found: " + branch)


def fetch_archive(cfg, mirror, tmp, want_sha):
    mirror.parent.mkdir(parents=True, exist_ok=True)
    if not (mirror / "HEAD").exists():
        if mirror.exists():
            shutil.rmtree(mirror)
        run(["git", "init", "--bare", "-q", str(mirror)])
        run(["git", "--git-dir", str(mirror), "remote", "add", "origin", cfg["repo"]])
    branch = cfg.get("branch", "main")
    run(["git", "--git-dir", str(mirror), "fetch", "--depth=1", "-q", "origin",
         "refs/heads/" + branch], env=git_env(cfg), timeout=120)
    sha = run(["git", "--git-dir", str(mirror), "rev-parse", "FETCH_HEAD"]).strip()
    if want_sha and sha != want_sha:
        log.info("branch moved while fetching: %s -> %s", want_sha[:12], sha[:12])
    subdir = cfg.get("subdir", "site").strip("/")
    try:
        archive = run(["git", "--git-dir", str(mirror), "archive", "--format=tar",
                       f"{sha}:{subdir}"], binary=True, timeout=120)
    except DeployError as exc:
        raise DeployError(f"cannot archive {sha[:12]}:{subdir}: {exc}") from exc
    x = subprocess.run(["tar", "-xf", "-", "-C", tmp], input=archive,
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if x.returncode != 0:
        raise DeployError("tar extract failed: " + x.stderr.decode("utf-8", "replace")[-800:])
    if not (tmp / "index.html").is_file():
        raise DeployError("site/index.html missing in " + sha[:12])
    for base, dirs, files in os.walk(tmp, followlinks=False):
        for name in list(dirs) + files:
            if os.path.islink(os.path.join(base, name)):
                raise DeployError("symlink in site release is not allowed")
    (tmp / MARKER).write_text(sha + "\n", encoding="utf-8")
    return sha


def deploy_release(site, cfg, sha, mirror, state_dir):
    rel = "gh-" + sha[:12]
    tmp = Path(tempfile.mkdtemp(prefix="pikoya-git-deploy-"))
    try:
        sha = fetch_archive(cfg, mirror, tmp, sha)
        rel = "gh-" + sha[:12]
        cmd = cfg.get("deploy_cmd", DEFAULT_DEPLOY_CMD)
        target = Path(cfg.get("release_root", "/var/www/.releases")) / site / rel
        if not target.exists():
            tgz = run(["tar", "-czf", "-", "-C", str(tmp), "."], binary=True, timeout=120)
            env = os.environ.copy()
            env["SSH_ORIGINAL_COMMAND"] = f"receive {site} {rel}"
            out = run([cmd], env=env, input_data=tgz, timeout=300)
            log.info("%s receive: %s", site, out.strip().splitlines()[-1] if out.strip() else "ok")
        else:
            log.info("%s release %s already present; reusing", site, rel)
        env = os.environ.copy()
        env["SSH_ORIGINAL_COMMAND"] = f"activate {site} {rel}"
        out = run([cmd], env=env, timeout=120)
        log.info("%s activate: %s", site, out.strip().splitlines()[-1] if out.strip() else "ok")
        return sha, rel
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def save_state(state_dir, state):
    state_dir.mkdir(parents=True, exist_ok=True)
    tmp = state_dir / "state.json.tmp"
    tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, state_dir / "state.json")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default=DEFAULT_CONFIG)
    ap.add_argument("--state-dir", default=DEFAULT_STATE_DIR)
    ap.add_argument("--once", action="store_true")
    args = ap.parse_args()
    logging.basicConfig(level=logging.INFO, stream=sys.stdout,
                        format="%(asctime)s %(levelname)s %(message)s")
    cfg_all = json.loads(Path(args.config).read_text(encoding="utf-8"))
    sites = cfg_all.get("sites", cfg_all)
    state_dir = Path(args.state_dir)
    state_dir.mkdir(parents=True, exist_ok=True)
    state_path = state_dir / "state.json"
    try:
        state_all = json.loads(state_path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        state_all = {}
    poll = float(cfg_all.get("poll_seconds", 5))
    retry = float(cfg_all.get("retry_seconds", 60))
    log.info("watching %d site(s): %s", len(sites), ", ".join(sites))
    while True:
        for site, cfg in sites.items():
            st = state_all.setdefault(site, {})
            sha = None
            try:
                sha = ls_remote(cfg)
                if sha != st.get("sha"):
                    if st.get("failed_sha") == sha and time.time() - float(st.get("failed_at", 0)) < retry:
                        continue
                    log.info("%s: new commit %s (was %s)", site, sha[:12], str(st.get("sha"))[:12])
                    if st.get("sha") is None and cfg.get("deploy_on_start", True) is False:
                        st.update(sha=sha, skipped=True, at=int(time.time()))
                        save_state(state_dir, state_all)
                        log.info("%s: seeded %s without deploying", site, sha[:12])
                        continue
                    mirror = state_dir / (site + ".git")
                    new_sha, rel = deploy_release(site, cfg, sha, mirror, state_dir)
                    st.update(sha=new_sha, rel=rel, at=int(time.time()))
                    st.pop("failed_sha", None)
                    st.pop("failed_at", None)
                    st.pop("skipped", None)
                    save_state(state_dir, state_all)
                    log.info("%s: deployed %s (%s)", site, new_sha[:12], rel)
            except Exception as exc:  # keep daemon alive; retry on next poll
                log.error("%s: deploy poll failed: %s", site, exc)
                st["failed_sha"] = sha or st.get("failed_sha")
                st["failed_at"] = time.time()
                try:
                    save_state(state_dir, state_all)
                except OSError:
                    pass
        if args.once:
            return
        time.sleep(poll)


if __name__ == "__main__":
    main()
