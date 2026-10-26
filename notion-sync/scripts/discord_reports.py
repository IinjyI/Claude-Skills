#!/usr/bin/env python3
"""
Read and post daily progress reports in a member's #daily-progress-<name> Discord channel,
through the team's Reporting-Bot. Standard library only.

    python discord_reports.py channels --env-file FILE
    python discord_reports.py reports  --env-file FILE --channel injy [--since YYYY-MM-DD] [--examples 3]
    python discord_reports.py post     --env-file FILE --channel injy --file report-2026-10-25.md [--file ...]
                                       [--dry-run] [--allow-duplicate]

The env file holds DISCORD_BOT_TOKEN and DISCORD_GUILD_ID as KEY=VALUE lines (the Reporting-Bot's
.env works as is). Optional: CHANNEL_PREFIX (default daily-progress-), TIMEZONE (default
Africa/Cairo). Environment variables of the same name win over the file.

channels  JSON list of the daily-progress channels: name, id, member.
reports   JSON: the channel, every date that already has a report since --since (default 60 days
          ago), one row per report, and the full text of the latest few so the caller can write new
          ones in the member's own format. A date counts as reported whoever posted it.
post      Posts each file as one report, in the order given. A report longer than Discord's
          2000-character limit is split at line breaks. Mentions are never pinged. Each file must
          start with its date line, and a file whose date already has a report in the channel is
          refused unless --allow-duplicate, so the same day is never posted twice.
          --dry-run prints what would be posted and posts nothing.
"""
import argparse
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

API = "https://discord.com/api/v10"
DISCORD_EPOCH_MS = 1420070400000
LIMIT = 1990  # Discord allows 2000 characters per message; keep a little margin
CONTINUATION = dt.timedelta(minutes=30)  # an undated message this soon after a report continues it

EMOJI_CHARS = "".join([
    f"{chr(0x1F000)}-{chr(0x1FAFF)}", f"{chr(0x2600)}-{chr(0x27BF)}", f"{chr(0x2B00)}-{chr(0x2BFF)}",
    f"{chr(0x2300)}-{chr(0x23FF)}", chr(0xFE0F), chr(0x200D), chr(0x20E3),
])
EMOJI_RE = re.compile(f"[{EMOJI_CHARS}]|<a?:\\w+:\\d+>|:[a-z0-9_+-]+:")
DATE_FORMATS = ["%B %d %Y", "%b %d %Y", "%d %B %Y", "%d %b %Y", "%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y",
                "%d-%b-%Y", "%d-%B-%Y"]


def die(msg, code=1):
    print(json.dumps({"error": msg}, ensure_ascii=False))
    sys.exit(code)


# --------------------------------------------------------------------------- config


def load_config(env_file):
    values = {}
    if env_file:
        try:
            with open(env_file, encoding="utf-8-sig") as f:
                for line in f:
                    if "=" in line and not line.lstrip().startswith("#"):
                        key, value = line.split("=", 1)
                        values[key.strip()] = value.strip().strip('"').strip("'")
        except OSError as exc:
            die(f"Can't read {env_file}: {exc}")
    for key in ("DISCORD_BOT_TOKEN", "DISCORD_GUILD_ID", "CHANNEL_PREFIX", "TIMEZONE"):
        if os.environ.get(key):
            values[key] = os.environ[key]
    if not values.get("DISCORD_BOT_TOKEN") or not values.get("DISCORD_GUILD_ID"):
        die("DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are needed (--env-file or environment).")
    values["DISCORD_BOT_TOKEN"] = values["DISCORD_BOT_TOKEN"].strip().lstrip(chr(0xFEFF))
    values.setdefault("CHANNEL_PREFIX", "daily-progress-")
    values["tz"] = load_tz(values.get("TIMEZONE", "Africa/Cairo"))
    return values


def load_tz(name):
    try:
        from zoneinfo import ZoneInfo
        return ZoneInfo(name)
    except Exception:
        return dt.datetime.now().astimezone().tzinfo


# --------------------------------------------------------------------------- discord


class Discord:
    def __init__(self, token):
        self.token = token

    def request(self, method, path, query=None, body=None):
        url = API + path
        if query:
            url += "?" + "&".join(f"{k}={v}" for k, v in query.items())
        data = json.dumps(body).encode("utf-8") if body is not None else None
        for _ in range(5):
            req = urllib.request.Request(url, data=data, method=method, headers={
                "Authorization": f"Bot {self.token}",
                "User-Agent": "DailyProgressReport (notion-sync skill, 1.0)",
                "Content-Type": "application/json",
            })
            try:
                with urllib.request.urlopen(req, timeout=30) as resp:
                    raw = resp.read()
                    return json.loads(raw) if raw else None
            except urllib.error.HTTPError as exc:
                text = exc.read().decode("utf-8", "replace")
                if exc.code == 429:
                    time.sleep(float(json.loads(text or "{}").get("retry_after", 1)) + 0.25)
                    continue
                if exc.code == 401:
                    die("Discord rejected the bot token (401). It may have been reset; update the env file.")
                if exc.code == 403:
                    die(f"The bot isn't allowed to do this in the channel (403 on {path}). It needs View Channel, "
                        "Read Message History and Send Messages there.")
                die(f"Discord {method} {path} -> {exc.code}: {text[:300]}")
            except urllib.error.URLError as exc:
                die(f"Can't reach Discord: {exc.reason}")
        die(f"Discord {method} {path}: still rate limited")

    def channels(self, guild_id, prefix):
        out = []
        for c in self.request("GET", f"/guilds/{guild_id}/channels"):
            if c.get("type") == 0 and c["name"].startswith(prefix):
                out.append({"id": c["id"], "name": c["name"], "member": member_name(c["name"], prefix),
                            "position": c.get("position", 0)})
        return sorted(out, key=lambda c: c["position"])

    def messages_since(self, channel_id, since_utc):
        after = str((int(since_utc.timestamp() * 1000) - DISCORD_EPOCH_MS) << 22)
        out = []
        while True:
            batch = self.request("GET", f"/channels/{channel_id}/messages", {"after": after, "limit": 100})
            if not batch:
                break
            batch.sort(key=lambda m: int(m["id"]))
            out.extend(batch)
            if len(batch) < 100:
                break
            after = batch[-1]["id"]
        return out


def member_name(channel_name, prefix):
    return channel_name[len(prefix):].replace("-", " ").title() if channel_name.startswith(prefix) else channel_name


def find_channel(api, cfg, wanted):
    prefix = cfg["CHANNEL_PREFIX"]
    key = wanted.strip().lstrip("#").lower()
    for c in api.channels(cfg["DISCORD_GUILD_ID"], prefix):
        if key in (c["id"], c["name"].lower(), c["name"][len(prefix):].lower(), c["member"].lower()):
            return c
    die(f"No channel '{wanted}' (looked for {prefix}<name>). Run 'channels' to list them.")


# --------------------------------------------------------------------------- report parsing


def plain(text):
    text = EMOJI_RE.sub("", text)
    text = re.sub(r"[*_~`|>#]", "", text)
    return re.sub(r"\s+", " ", text).strip()


def parse_date(line):
    """'## 📅 7-Sep-2026 [WFH]' or '📅 **October 20, 2026**' -> date; None if it isn't a date line."""
    t = plain(line)
    t = re.sub(r"^(date|day|report)\s*:?\s*", "", t, flags=re.I)
    t = re.sub(r"^(mon|tues|wednes|thurs|fri|satur|sun)day\s*,?\s*", "", t, flags=re.I)
    t = re.sub(r"(\d)(st|nd|rd|th)\b", r"\1", t).replace(",", " ")
    t = re.sub(r"\s*\[[^\]]*\]$", "", re.sub(r"\s+", " ", t).strip())
    for fmt in DATE_FORMATS:
        try:
            return dt.datetime.strptime(t, fmt).date()
        except ValueError:
            pass
    return None


def report_date(content):
    for line in content.splitlines()[:4]:
        if line.strip() and (d := parse_date(line)):
            return d
    return None


def author_name(user):
    return user.get("global_name") or user.get("username") or "Unknown"


def read_reports(api, cfg, channel, since):
    since_utc = dt.datetime.combine(since - dt.timedelta(days=1), dt.time(), cfg["tz"])
    reports, last = [], None
    for m in api.messages_since(channel["id"], since_utc):
        content = m.get("content") or ""
        if not content.strip() or m.get("type", 0) not in (0, 19):
            continue
        posted = dt.datetime.fromisoformat(m["timestamp"]).astimezone(cfg["tz"])
        day = report_date(content)
        author = author_name(m["author"])
        if day is None and last and last["author"] == author and posted - last["_posted"] < CONTINUATION:
            last["_posted"] = posted  # second half of a report split for Discord's length limit
            last["message_ids"].append(m["id"])
            continue
        last = {
            "date": (day or posted.date()).isoformat(), "date_from_text": day is not None,
            "message_ids": [m["id"]],
            "url": f"https://discord.com/channels/{cfg['DISCORD_GUILD_ID']}/{channel['id']}/{m['id']}",
            "posted_at": posted.strftime("%Y-%m-%d %H:%M"), "author": author,
            "is_bot": bool(m["author"].get("bot")), "first_line": content.strip().splitlines()[0][:120],
            "_posted": posted, "_content": content,
        }
        reports.append(last)
    return [r for r in reports if r["date"] >= since.isoformat()]


# --------------------------------------------------------------------------- commands


def cmd_channels(api, cfg, _args):
    chans = api.channels(cfg["DISCORD_GUILD_ID"], cfg["CHANNEL_PREFIX"])
    print(json.dumps([{k: c[k] for k in ("name", "id", "member")} for c in chans], ensure_ascii=False, indent=2))


def cmd_reports(api, cfg, args):
    channel = find_channel(api, cfg, args.channel)
    since = dt.date.fromisoformat(args.since) if args.since else dt.date.today() - dt.timedelta(days=60)
    reports = read_reports(api, cfg, channel, since)
    # Examples of the member's own format: human-written reports first, newest first
    ranked = sorted(reports, key=lambda r: (not r["is_bot"], r["_posted"]), reverse=True)
    examples = [{"date": r["date"], "author": r["author"], "is_bot": r["is_bot"], "text": r["_content"]}
                for r in ranked[:args.examples]]
    if len(examples) < args.examples and not reports:
        older = read_reports(api, cfg, channel, since - dt.timedelta(days=365))
        examples = [{"date": r["date"], "author": r["author"], "is_bot": r["is_bot"], "text": r["_content"]}
                    for r in sorted(older, key=lambda r: (not r["is_bot"], r["_posted"]), reverse=True)[:args.examples]]
    rows = [{k: v for k, v in r.items() if not k.startswith("_")} for r in reports]
    print(json.dumps({
        "channel": {k: channel[k] for k in ("name", "id", "member")},
        "since": since.isoformat(),
        "reported_dates": sorted({r["date"] for r in reports}),
        "reports": rows,
        "examples": examples,
    }, ensure_ascii=False, indent=2))


def split_message(text, limit=LIMIT):
    """Split at line breaks so each part fits in one Discord message."""
    parts, current = [], ""
    for line in text.splitlines(keepends=True):
        while len(line) > limit:  # a single very long line
            if current:
                parts.append(current)
                current = ""
            parts.append(line[:limit])
            line = line[limit:]
        if len(current) + len(line) > limit:
            parts.append(current)
            current = ""
        current += line
    if current.strip():
        parts.append(current)
    return [p.rstrip("\n") for p in parts]


def cmd_post(api, cfg, args):
    channel = find_channel(api, cfg, args.channel)
    files = []
    for path in args.file:
        try:
            with open(path, encoding="utf-8-sig") as f:
                text = f.read().strip()
        except OSError as exc:
            die(f"Can't read {path}: {exc}")
        day = report_date(text)
        if not day:
            die(f"{path} doesn't start with a date line, e.g. '## 📅 25-Oct-2026'.")
        files.append((path, day, text))

    earliest = min(day for _, day, _ in files)
    reported = {r["date"] for r in read_reports(api, cfg, channel, earliest)}
    clashes = [f"{os.path.basename(p)} ({day})" for p, day, _ in files if day.isoformat() in reported]
    if clashes and not args.allow_duplicate:
        die(f"#{channel['name']} already has a report for: {', '.join(clashes)}. Nothing was posted.")

    results = []
    for path, day, text in files:
        parts = split_message(text)
        if args.dry_run:
            results.append({"file": path, "date": day.isoformat(), "messages": len(parts),
                            "characters": [len(p) for p in parts], "text": text})
            continue
        ids = []
        for part in parts:
            msg = api.request("POST", f"/channels/{channel['id']}/messages",
                              body={"content": part, "allowed_mentions": {"parse": []}})
            ids.append(msg["id"])
        results.append({"file": path, "date": day.isoformat(), "message_ids": ids,
                        "url": f"https://discord.com/channels/{cfg['DISCORD_GUILD_ID']}/{channel['id']}/{ids[0]}"})
    print(json.dumps({"channel": channel["name"], "dry_run": args.dry_run, "posted": results},
                     ensure_ascii=False, indent=2))


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("channels", "reports", "post"):
        p = sub.add_parser(name)
        p.add_argument("--env-file", help="KEY=VALUE file with DISCORD_BOT_TOKEN and DISCORD_GUILD_ID")
        if name != "channels":
            p.add_argument("--channel", required=True, help="member name, channel name or id, e.g. injy")
    sub.choices["reports"].add_argument("--since", help="YYYY-MM-DD (default: 60 days ago)")
    sub.choices["reports"].add_argument("--examples", type=int, default=3, help="latest reports to return in full")
    sub.choices["post"].add_argument("--file", action="append", required=True, help="report text file (repeatable)")
    sub.choices["post"].add_argument("--dry-run", action="store_true")
    sub.choices["post"].add_argument("--allow-duplicate", action="store_true",
                                     help="post even if that date already has a report")
    args = ap.parse_args()
    cfg = load_config(args.env_file)
    api = Discord(cfg["DISCORD_BOT_TOKEN"])
    {"channels": cmd_channels, "reports": cmd_reports, "post": cmd_post}[args.cmd](api, cfg, args)


if __name__ == "__main__":
    main()
