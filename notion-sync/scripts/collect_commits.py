#!/usr/bin/env python3
"""Collect the git commits that should become (or update) tasks in Notion.

Prints one JSON document to stdout. Standard library only.

    python collect_commits.py [--repo PATH] [--since YYYY-MM-DD] [--until YYYY-MM-DD]
                              [--synced "abc1234 def5678 ..."] [--synced-file FILE]
                              [--margin-days 14] [--runtime-glob "data/loggers/*" ...]

How the window is chosen:
  * --since given            -> use it (an explicit backfill such as "July's commits").
  * otherwise, synced hashes -> start `margin-days` before the newest commit that is
                                already in Notion, so commits pushed late (authored
                                earlier on another branch) are still picked up.
  * neither                  -> nothing to anchor on: this is the project's first sync.
                                The output then carries "first_sync": true and a
                                month-by-month overview instead of commits, so the
                                caller can ask the user where to start.

Each commit gets a "status":
  new     - not in Notion yet; plan a task for it
  synced  - its hash is already in some task's Commits property
  skip    - not real work (see "skip_reason"): stash, empty, runtime-state-only,
            housekeeping-only (CLAUDE.md/.gitignore), or a rebased duplicate of a
            commit listed earlier ("duplicate_of").
Merge commits are never listed.
"""

import argparse
import datetime as dt
import fnmatch
import json
import os
import re
import subprocess
import sys
from collections import Counter, OrderedDict

RS, US = "\x1e", "\x1f"

# Files that change when the app runs, not when someone writes code. A commit that
# touches only these is a state check-in, not a task.
RUNTIME_GLOBS = ["*.sqlite3", "*.sqlite3-wal", "*.sqlite3-shm", "*.sqlite", "*.db",
                 "*.pkl", "*.log", "*.pyc"]
# Repo plumbing that nobody tracks as a task.
HOUSEKEEPING_FILES = {"claude.md", "agents.md", ".gitignore", ".gitattributes"}
STASH_RE = re.compile(r"^(index on |WIP on |untracked files on |On [^\s:]+: )")
TRAILER_RE = re.compile(r"^(Co-Authored-By|Claude-Session|Signed-off-by|Change-Id):", re.I)
MAIN_CANDIDATES = ["origin/main", "main", "origin/master", "master"]
BODY_LIMIT = 4000
FILES_LIMIT = 30


def git(repo, *args):
    out = subprocess.run(["git", "-C", repo, "-c", "i18n.logOutputEncoding=UTF-8", *args],
                         capture_output=True, text=True, encoding="utf-8", errors="replace")
    if out.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)} failed: {out.stderr.strip()}")
    return out.stdout


def ref_exists(repo, ref):
    return subprocess.run(["git", "-C", repo, "rev-parse", "--verify", "--quiet", ref],
                          capture_output=True).returncode == 0


def short_ref(ref):
    for prefix in ("refs/heads/", "refs/remotes/", "refs/tags/"):
        if ref.startswith(prefix):
            return ref[len(prefix):]
    return ref


def repo_identity(repo):
    root = git(repo, "rev-parse", "--show-toplevel").strip()
    remote = ""
    try:
        remote = git(root, "remote", "get-url", "origin").strip()
    except RuntimeError:
        pass
    remote_name = re.sub(r"\.git$", "", remote.rstrip("/").split("/")[-1]) if remote else ""
    return root, os.path.basename(root.rstrip("/\\")), remote, remote_name


def is_runtime(path, globs):
    base, low = os.path.basename(path).lower(), path.lower()
    return any(fnmatch.fnmatch(base, g) or fnmatch.fnmatch(low, g) for g in globs)


def classify(files, subject, globs):
    if STASH_RE.match(subject):
        return "stash"
    if not files:
        return "empty"
    if all(is_runtime(f, globs) for f in files):
        return "runtime-state-only"
    if all(os.path.basename(f).lower() in HOUSEKEEPING_FILES for f in files):
        return "housekeeping-only"
    return None


def clean_body(body):
    lines = [ln for ln in body.strip().splitlines() if not TRAILER_RE.match(ln.strip())]
    text = "\n".join(lines).strip()
    return (text[:BODY_LIMIT] + " [...]") if len(text) > BODY_LIMIT else text


def parse_log(raw):
    commits = []
    for chunk in raw.split(RS)[1:]:
        parts = chunk.split(US)
        if len(parts) < 8:
            continue
        full, author, email, date, source, subject, body, tail = parts[:8]
        files = [f.strip() for f in tail.splitlines() if f.strip()]
        commits.append(OrderedDict(hash=full, short=full[:7], author=author, email=email,
                                   date=date, ref=short_ref(source), subject=subject.strip(),
                                   body=body, files=files))
    return commits


def branches_containing(root, full):
    """Branch names holding the commit, local and remote folded together
    ('origin/x' and 'x' -> 'x')."""
    out = subprocess.run(["git", "-C", root, "for-each-ref", "--format=%(refname:short)", "--contains", full,
                          "refs/heads", "refs/remotes"], capture_output=True, text=True,
                         encoding="utf-8", errors="replace").stdout.split()
    names = {re.sub(r"^[^/]+/", "", n) if n.startswith("origin/") else n for n in out}
    return sorted(n for n in names if n != "HEAD" and not n.endswith("/HEAD"))


def pick_branch(names, main_short, head_branch):
    """The branch to name in a task's page body: main once merged, else the branch
    being worked on, else the most plausible feature branch (backups last)."""
    if main_short and main_short in names:
        return main_short
    if head_branch in names:
        return head_branch
    ranked = sorted(names, key=lambda n: ("backup" in n.lower(), len(n), n))
    return ranked[0] if ranked else None


def check_remote(root):
    """Branches on origin whose head this clone doesn't have, i.e. work pushed since the
    last fetch. Read-only: ls-remote changes no refs."""
    try:
        out = subprocess.run(["git", "-C", root, "ls-remote", "--heads", "origin"], capture_output=True,
                             text=True, encoding="utf-8", errors="replace", timeout=30)
    except subprocess.TimeoutExpired:
        return {"checked": False, "error": "git ls-remote timed out"}
    if out.returncode != 0:
        return {"checked": False, "error": out.stderr.strip()[:300]}
    unfetched = []
    for line in out.stdout.splitlines():
        sha, _, ref = line.partition("\t")
        branch = ref.replace("refs/heads/", "", 1)
        tracking = f"refs/remotes/origin/{branch}"
        local = subprocess.run(["git", "-C", root, "rev-parse", "--short", "--verify", "--quiet", tracking],
                               capture_output=True, text=True).stdout.strip() or None
        # Fetched means reachable from the tracking branch. Merely having the object (say
        # via FETCH_HEAD) is not enough: the log scan only walks branches, remotes and tags.
        fetched = bool(local) and subprocess.run(
            ["git", "-C", root, "merge-base", "--is-ancestor", sha, tracking], capture_output=True).returncode == 0
        if not fetched:
            unfetched.append({"branch": branch, "remote_head": sha[:7], "local_tracking": local})
    return {"checked": True, "unfetched": unfetched}


def read_synced(args):
    tokens = []
    if args.synced:
        tokens += re.split(r"[\s,;]+", args.synced)
    if args.synced_file:
        with open(args.synced_file, encoding="utf-8") as fh:
            tokens += re.split(r"[\s,;]+", fh.read())
    return {t.lower() for t in tokens if re.fullmatch(r"[0-9a-fA-F]{7,40}", t or "")}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", default=".")
    ap.add_argument("--since", help="YYYY-MM-DD, inclusive (author date)")
    ap.add_argument("--until", help="YYYY-MM-DD, inclusive (author date)")
    ap.add_argument("--synced", help="hashes already in Notion, separated by spaces/commas")
    ap.add_argument("--synced-file", help="file holding hashes already in Notion")
    ap.add_argument("--margin-days", type=int, default=14)
    ap.add_argument("--max-count", type=int, default=5000)
    ap.add_argument("--runtime-glob", action="append", default=[],
                    help="extra path glob for files the app rewrites at runtime "
                         "(matched against the path and the file name); repeatable")
    ap.add_argument("--check-remote", action="store_true",
                    help="ask origin (read-only, git ls-remote) for branches with commits this "
                         "clone hasn't fetched; reported as remote_check.unfetched")
    args = ap.parse_args()
    # Commit subjects carry em dashes, accents and Arabic; a Windows console encoding
    # would turn them into an encode error or invalid JSON for whoever reads stdout.
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass

    try:
        root, folder, remote, remote_name = repo_identity(args.repo)
    except RuntimeError as exc:
        print(json.dumps({"error": str(exc)}))
        return 1

    main_ref = next((r for r in MAIN_CANDIDATES if ref_exists(root, r)), None)
    in_main = set(git(root, "rev-list", main_ref).split()) if main_ref else set()

    fmt = RS + US.join(["%H", "%an", "%ae", "%ad", "%S", "%s", "%b"]) + US
    globs = RUNTIME_GLOBS + [g.lower() for g in args.runtime_glob]
    # Branches and remotes only -- not --all, which pulls in the stash and refs/original
    # (filter-branch backups), and not --tags, where backup tags of rewritten history
    # would add every commit a second time under its old hash.
    raw = git(root, "log", "--branches", "--remotes", "HEAD", "--no-merges", "--source", "--date=short",
              f"--max-count={args.max_count}", f"--format={fmt}", "--name-only")
    commits = parse_log(raw)
    synced = read_synced(args)

    def is_synced(full):
        return any(full.startswith(t) for t in synced)

    since, window_reason = args.since, "explicit --since"
    if not since:
        synced_dates = [c["date"] for c in commits if is_synced(c["hash"])]
        if synced_dates:
            newest = dt.date.fromisoformat(max(synced_dates))
            since = (newest - dt.timedelta(days=args.margin_days)).isoformat()
            window_reason = (f"{args.margin_days} days before the newest commit already in "
                             f"Notion ({newest.isoformat()})")

    base = OrderedDict(repo=root, folder=folder, remote=remote, remote_name=remote_name,
                       main_ref=main_ref)
    if args.check_remote:
        base["remote_check"] = check_remote(root)

    if not since:
        months = Counter(c["date"][:7] for c in commits)
        authors = Counter(c["author"] for c in commits)
        base.update(first_sync=True,
                    message=("No commit of this repo is in Notion yet, so there is no point "
                             "to resume from. Ask the user where to start, then rerun with --since."),
                    total_commits=len(commits),
                    oldest=min((c["date"] for c in commits), default=None),
                    newest=max((c["date"] for c in commits), default=None),
                    commits_per_month=dict(sorted(months.items())),
                    authors=dict(authors.most_common()))
        print(json.dumps(base, indent=2, ensure_ascii=False))
        return 0

    window = [c for c in commits if c["date"] >= since and (not args.until or c["date"] <= args.until)]
    window.sort(key=lambda c: (c["date"], c["hash"]))  # oldest first; ties are arbitrary

    main_short = main_ref.split("/", 1)[-1] if main_ref else None
    head_branch = subprocess.run(["git", "-C", root, "symbolic-ref", "--quiet", "--short", "HEAD"],
                                 capture_output=True, text=True).stdout.strip() or None
    seen = {}
    for c in window:
        c["in_main"] = c["hash"] in in_main
        c["branches"] = branches_containing(root, c["hash"])
        c["ref"] = pick_branch(c["branches"], main_short if c["in_main"] else None, head_branch) or c["ref"]
        reason = classify(c["files"], c["subject"], globs)
        key = (c["email"].lower(), c["subject"], c["date"])
        c["duplicate_of"] = None
        if reason is None and key in seen:
            reason, c["duplicate_of"] = "rebased-duplicate", seen[key]
        elif reason is None:
            seen[key] = c["short"]
        if is_synced(c["hash"]):
            c["status"] = "synced"
        elif reason:
            c["status"] = "skip"
        else:
            c["status"] = "new"
        c["skip_reason"] = reason
        c["body"] = clean_body(c["body"])
        code_files = [f for f in c["files"] if not is_runtime(f, globs)]
        c["runtime_files_hidden"] = len(c["files"]) - len(code_files)
        c["files"] = code_files[:FILES_LIMIT]
        c["files_truncated"] = len(code_files) > FILES_LIMIT

    counts = Counter(c["status"] for c in window)
    base.update(first_sync=False, since=since, until=args.until, window_reason=window_reason,
                counts=dict(counts), commits=window)
    print(json.dumps(base, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
