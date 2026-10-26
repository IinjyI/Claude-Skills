#!/usr/bin/env python3
"""
Collect the work done in a folder from its Claude Code session history, for a folder
that has no git repo. Each prompt the person typed, with everything Claude did until
the next prompt, is one unit of work, the way a commit is in a repo.

    python collect_sessions.py --dir <folder> [--synced "cc-1a2b3c4 cc-..."]
                               [--since YYYY-MM-DD] [--until YYYY-MM-DD]
                               [--claude-home ~/.claude] [--ledger FILE]
    python collect_sessions.py --session current|<session id> [--dir <folder>] [--since ...] [--until ...]
    python collect_sessions.py --all-folders [--since YYYY-MM-DD] [--until YYYY-MM-DD]
    python collect_sessions.py --dir <folder> --record "cc-1a2b3c4 cc-..." --task <task URL> [--task ...]

Each unit gets a key, "cc-" + the first 7 hex characters of its prompt id. The key never
goes to Notion. After a write, --record saves it in a local ledger (default
~/.claude/notion-sync/synced-units.json) with the Notion task(s) it went into. Every run
reads the ledger, so a logged unit comes back "synced" with its "tasks" and is never
logged twice. --synced still takes keys from older tasks that kept them in Commits.

Prints JSON. Without --since and with nothing synced yet, prints "first_sync": true with
counts per month instead of the units, so the caller can ask where to start.

--session reads one transcript instead of every session in the folder: "current" is the
session running now (the most recently written transcript), or give a session id or its
first characters. Its work may span folders; --dir (default: the session's starting folder)
only decides which saved files count as "files_saved". The whole session is returned unless
--since/--until narrow it.

--all-folders reads every session, whatever folder it ran in. Each unit then carries its own
"folder", and "git_repo" when that folder is inside a git repo (whose commits may already
record the same work). The window works as for one folder: --since/--until, or resume 14 days
before the newest unit already logged, or "first_sync" when nothing is logged yet.

The output holds prompt text, commands and file paths from the transcripts. It is for
the caller to read and summarise; nothing in it should be copied into Notion verbatim.
"""
import argparse
import datetime as dt
import json
import os
import re
import subprocess
import sys
from collections import Counter, OrderedDict

# Tools that change files: the path is in the tool input.
EDIT_TOOLS = {'Write', 'Edit', 'MultiEdit', 'NotebookEdit'}
# Tools that run commands.
COMMAND_TOOLS = {'Bash', 'PowerShell'}
# A tool that publishes or writes somewhere else (a page, a document, a ticket) is a deliverable.
DELIVERABLE_NAME = re.compile(r'(create|update|batch|publish|write|send|upload|post|insert|append|delete|move|duplicate)', re.I)
DELIVERABLE_TOOLS = {'Artifact'}
# The sync itself (and its old name, still in past sessions) is not work to log.
SYNC_COMMANDS = {'/notion-sync', '/notion-commit-sync'}
# Built-in commands that only manage the session. They don't start a new piece of work: what
# Claude does after them (for example, carrying on after /compact) belongs to the request before.
SESSION_COMMANDS = {
    '/compact', '/clear', '/login', '/logout', '/model', '/skills', '/config', '/cost', '/help', '/status',
    '/resume', '/memory', '/permissions', '/mcp', '/doctor', '/fast', '/effort', '/context', '/usage',
    '/exit', '/theme', '/vim', '/terminal-setup', '/add-dir', '/agents', '/hooks', '/ide', '/plugin',
    '/release-notes', '/statusline', '/upgrade', '/export', '/bashes', '/rewind', '/output-style',
    '/privacy-settings', '/tasks', '/todos', '/files', '/keybindings',
}

TAGS = re.compile(r'<(system-reminder|command-message|local-command-caveat|local-command-stdout|bash-stdout|bash-stderr|pasted_content[^>]*)>.*?</\1[^>]*>', re.S)
NOT_PROMPT = ('This session is being continued from a previous conversation', '[Request interrupted', '<task-notification>',
              '<local-command-stdout>', '<bash-stdout>', 'Caveat: The messages below')


DEFAULT_LEDGER = os.path.join(os.path.expanduser('~'), '.claude', 'notion-sync', 'synced-units.json')
UNIT_KEY = re.compile(r'cc-[0-9a-f]{7}')


def die(msg):
    print(json.dumps({'error': msg}))
    sys.exit(1)


def load_ledger(path):
    """Units already logged: key -> {dir, tasks, logged}."""
    try:
        with open(path, encoding='utf-8') as fh:
            return json.load(fh).get('units', {})
    except FileNotFoundError:
        return {}
    except ValueError:
        die(f'The ledger is not valid JSON: {path}')


def record(path, folder, keys, tasks):
    """Add units to the ledger with the Notion task(s) they went into."""
    units = load_ledger(path)
    today = dt.date.today().isoformat()
    for k in keys:
        u = units.setdefault(k, {'dir': folder, 'tasks': [], 'logged': today})
        for t in tasks:
            if t not in u['tasks']:
                u['tasks'].append(t)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as fh:
        json.dump({'note': 'Claude Code units already logged to Notion, written by collect_sessions.py --record. '
                           'Kept locally so nothing Claude-specific has to be stored in Notion.',
                   'units': units}, fh, indent=1, ensure_ascii=False)
    os.replace(tmp, path)
    print(json.dumps({'recorded': keys, 'tasks': tasks, 'ledger': path, 'units_in_ledger': len(units)}, ensure_ascii=False))


def norm(path):
    return os.path.normcase(os.path.normpath(path)) if path else ''


def inside(path, folder):
    p, f = norm(path), norm(folder)
    return p == f or p.startswith(f.rstrip('\\/') + os.sep)


def local(ts):
    """ISO timestamp (UTC, 'Z') -> aware local datetime."""
    return dt.datetime.fromisoformat(ts.replace('Z', '+00:00')).astimezone()


def text_of(content):
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return '\n'.join(b.get('text', '') for b in content if isinstance(b, dict) and b.get('type') == 'text')
    return ''


def is_tool_result(content):
    return isinstance(content, list) and content and all(isinstance(b, dict) and b.get('type') == 'tool_result' for b in content)


def clean_prompt(text):
    """Readable prompt: slash command and its arguments kept, injected blocks dropped."""
    cmd = re.search(r'<command-name>(.*?)</command-name>', text, re.S)
    args = re.search(r'<command-args>(.*?)</command-args>', text, re.S)
    if cmd:
        body = f"{cmd.group(1).strip()} {args.group(1).strip() if args else ''}".strip()
        return body, cmd.group(1).strip()
    body = TAGS.sub('', text)
    body = re.sub(r'<[^>]+>', '', body)
    body = re.sub(r'\s+', ' ', body).strip()
    # A command typed as plain text ("/compact").
    first = body.split(' ', 1)[0] if body.startswith('/') else ''
    return body, (first if re.fullmatch(r'/[\w:-]+', first) else None)


def short(s, n):
    s = re.sub(r'\s+', ' ', s or '').strip()
    return s if len(s) <= n else s[: n - 1] + '…'


def session_files(claude_home, folder):
    """Every session transcript whose working directory is the folder or inside it."""
    root = os.path.join(claude_home, 'projects')
    if not os.path.isdir(root):
        return []
    found = []
    for d in sorted(os.listdir(root)):
        pdir = os.path.join(root, d)
        if not os.path.isdir(pdir):
            continue
        for name in os.listdir(pdir):
            if not name.endswith('.jsonl'):
                continue
            path = os.path.join(pdir, name)
            cwd = None
            with open(path, encoding='utf-8', errors='replace') as fh:
                for i, line in enumerate(fh):
                    if i > 400:
                        break
                    m = re.search(r'"cwd":"((?:[^"\\]|\\.)*)"', line)
                    if m:
                        cwd = json.loads(f'"{m.group(1)}"')
                        break
            if cwd and inside(cwd, folder):
                found.append(path)
    return found


def find_session(claude_home, which):
    """One transcript: 'current' is the one being written right now (the newest), else an id or its prefix."""
    root = os.path.join(claude_home, 'projects')
    paths = [os.path.join(dp, n) for dp, _, names in os.walk(root) for n in names
             if n.endswith('.jsonl') and 'subagents' not in dp.lower()]
    if which == 'current':
        return max(paths, key=os.path.getmtime) if paths else None
    hits = [p for p in paths if os.path.basename(p).startswith(which)]
    if len(hits) > 1:
        die(f'Session id "{which}" matches {len(hits)} transcripts; give more of it.')
    return hits[0] if hits else None


def all_session_files(claude_home, since=None):
    """Every top-level session transcript, whatever its folder. With --since, transcripts last
    written before that day can't hold work from it, so they are skipped unread."""
    root = os.path.join(claude_home, 'projects')
    if not os.path.isdir(root):
        return []
    cutoff = dt.datetime.fromisoformat(since).timestamp() - 86400 if since else None
    found = []
    for d in sorted(os.listdir(root)):
        pdir = os.path.join(root, d)
        if not os.path.isdir(pdir):
            continue
        for name in os.listdir(pdir):
            path = os.path.join(pdir, name)
            if name.endswith('.jsonl') and (cutoff is None or os.path.getmtime(path) >= cutoff):
                found.append(path)
    return found


def git_root(folder):
    if not folder or not os.path.isdir(folder):
        return None
    out = subprocess.run(['git', '-C', folder, 'rev-parse', '--show-toplevel'], capture_output=True, text=True)
    return out.stdout.strip() or None if out.returncode == 0 else None


def walkable(folder):
    """Worth scanning for saved files: not the home folder or a drive root, where a scan
    would mostly find unrelated files."""
    if not folder or not os.path.isdir(folder):
        return False
    f = norm(folder)
    return f != norm(os.path.expanduser('~')) and os.path.dirname(f.rstrip('\\/')) != f.rstrip('\\/')


def session_cwd(path):
    with open(path, encoding='utf-8', errors='replace') as fh:
        for i, line in enumerate(fh):
            if i > 400:
                break
            m = re.search(r'"cwd":"((?:[^"\\]|\\.)*)"', line)
            if m:
                return json.loads(f'"{m.group(1)}"')
    return None


def read_units(path, folder):
    """The prompts in one transcript, each with what was done for it."""
    units = []
    cur = None
    title = None
    session = os.path.splitext(os.path.basename(path))[0]

    def close():
        if cur:
            units.append(cur)

    with open(path, encoding='utf-8', errors='replace') as fh:
        for line in fh:
            try:
                r = json.loads(line)
            except ValueError:
                continue
            kind = r.get('type')
            if kind == 'ai-title' and r.get('aiTitle'):
                title = r['aiTitle']
                continue
            if kind not in ('user', 'assistant') or r.get('isSidechain'):
                continue
            ts = r.get('timestamp')
            msg = r.get('message') or {}
            content = msg.get('content')

            if kind == 'user':
                if cur and ts:
                    cur['_last'] = ts
                if r.get('isMeta') or r.get('isCompactSummary') or is_tool_result(content):
                    continue
                raw = text_of(content)
                if not raw.strip():
                    continue
                if raw.lstrip().startswith('[Request interrupted'):
                    if cur:
                        cur['interrupted'] = True
                    continue
                if raw.lstrip().startswith(NOT_PROMPT):
                    continue
                prompt, command = clean_prompt(raw)
                if not prompt or command in SESSION_COMMANDS:
                    continue
                pid = (r.get('promptId') or r.get('uuid') or '').replace('-', '')
                if cur and cur['key'] == f'cc-{pid[:7]}':
                    continue  # the same prompt recorded twice
                close()
                cur = {
                    'key': f'cc-{pid[:7]}', 'session': session[:8], 'cwd': r.get('cwd'), 'start': ts, '_last': ts,
                    'prompt': prompt, 'command': command, 'edits': [], 'edits_elsewhere': [], 'commands': [],
                    'deliverables': [], 'outcome': '', 'interrupted': False,
                }
                continue

            # Assistant: what Claude did for the current prompt.
            if not cur:
                continue
            if ts:
                cur['_last'] = ts
            for b in content if isinstance(content, list) else []:
                if not isinstance(b, dict):
                    continue
                if b.get('type') == 'text' and b.get('text', '').strip():
                    cur['outcome'] = b['text']
                if b.get('type') != 'tool_use':
                    continue
                name, args = b.get('name', ''), b.get('input') or {}
                if name in EDIT_TOOLS:
                    fp = args.get('file_path') or args.get('notebook_path') or ''
                    if not fp:
                        continue
                    if inside(fp, folder):
                        rel = os.path.relpath(fp, folder)
                        if rel not in cur['edits']:
                            cur['edits'].append(rel)
                    elif not re.search(r'[\\/](Temp|tmp)[\\/]|[\\/]\.claude[\\/]projects[\\/]', fp, re.I) and fp not in cur['edits_elsewhere']:
                        cur['edits_elsewhere'].append(fp)
                elif name in COMMAND_TOOLS:
                    cur['commands'].append(short(args.get('command', ''), 140))
                elif name in DELIVERABLE_TOOLS or (name.startswith('mcp__') and DELIVERABLE_NAME.search(name.split('__')[-1])):
                    target = args.get('title') or args.get('file_path') or args.get('url') or ''
                    cur['deliverables'].append(f"{name.replace('mcp__', '')}{': ' + short(str(target), 80) if target else ''}")
    close()
    for u in units:
        u['session_title'] = title
    return units, title


SKIP_DIRS = {'node_modules', '__pycache__', 'venv', '.venv', 'dist', 'build'}


def saved_files(folder, limit=50000):
    """(mtime, relative path) of the folder's files, hidden and generated folders left out."""
    out = []
    if not os.path.isdir(folder):
        return out
    for root, dirs, names in os.walk(folder):
        dirs[:] = [d for d in dirs if not d.startswith('.') and d not in SKIP_DIRS]
        for n in names:
            if n.startswith('~$') or n.startswith('.'):
                continue  # Office lock files and hidden files
            path = os.path.join(root, n)
            try:
                out.append((os.path.getmtime(path), os.path.relpath(path, folder)))
            except OSError:
                pass
            if len(out) >= limit:
                return out
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dir', help='folder whose sessions to read (default with --session: the session\'s own folder)')
    ap.add_argument('--session', help='only this session: "current" (the one running now) or a session id or its prefix')
    ap.add_argument('--all-folders', action='store_true', help='every session, whatever folder it ran in')
    ap.add_argument('--synced', default='')
    ap.add_argument('--since')
    ap.add_argument('--until')
    ap.add_argument('--claude-home', default=os.path.join(os.path.expanduser('~'), '.claude'))
    ap.add_argument('--ledger', default=DEFAULT_LEDGER)
    ap.add_argument('--record', help='unit keys to add to the ledger after they were written to Notion')
    ap.add_argument('--task', action='append', default=[], help='Notion task URL the recorded units went into (repeatable)')
    a = ap.parse_args()
    session_path = None
    if a.session:
        session_path = find_session(a.claude_home, a.session)
        if not session_path:
            die(f'No Claude Code session "{a.session}" under {os.path.join(a.claude_home, "projects")}.')
    if not (a.dir or session_path or a.all_folders):
        die('--dir is needed (or --session, or --all-folders).')
    if a.all_folders and not session_path and not a.dir:
        folder = None  # each unit is judged against its own session's folder
    else:
        folder = os.path.abspath(a.dir or session_cwd(session_path) or os.getcwd())

    if a.record is not None:
        keys = list(OrderedDict.fromkeys(UNIT_KEY.findall(a.record)))
        if not keys:
            die('--record needs at least one cc- key.')
        if not a.task:
            die('--record needs the Notion task URL the units went into (--task).')
        record(a.ledger, folder, keys, a.task)
        return

    ledger = load_ledger(a.ledger)
    synced = set(UNIT_KEY.findall(a.synced)) | set(ledger)

    is_git = git_root(folder) is not None if folder else None
    author = {}
    for key in ('name', 'email'):
        try:
            v = subprocess.run(['git', 'config', '--global', f'user.{key}'], capture_output=True, text=True).stdout.strip()
        except OSError:
            v = ''
        author[key] = v or None
    author['os_user'] = os.environ.get('USERNAME') or os.environ.get('USER')

    if session_path:
        files = [session_path]
    elif folder:
        files = session_files(a.claude_home, folder)
    else:
        files = all_session_files(a.claude_home, a.since)
    units = OrderedDict()
    sessions = []
    for path in files:
        home = folder or session_cwd(path) or ''  # the folder this session's work is judged against
        found, title = read_units(path, home)
        if found:
            sessions.append({'id': os.path.basename(path)[:8], 'title': title, 'folder': home, 'prompts': len(found),
                             'first': local(found[0]['start']).date().isoformat(), 'last': local(found[-1]['_last']).date().isoformat()})
        for u in found:
            u['folder'] = home
            units.setdefault(u['key'], u)  # a resumed session repeats earlier prompts

    # Files last saved while a prompt was being worked on: catches work done through commands
    # and scripts too. A file saved again later only shows under the later prompt.
    saved_cache, git_cache = {}, {}
    for u in units.values():
        f = u['folder']
        if f not in saved_cache:
            saved_cache[f] = saved_files(f) if walkable(f) else []
            git_cache[f] = git_root(f)
        lo = local(u['start']).timestamp()
        hi = local(u['_last']).timestamp() + 120
        hits = sorted(rel for t, rel in saved_cache[f] if lo <= t <= hi)
        u['files_saved'] = hits[:15]
        u['files_saved_count'] = len(hits)
        u['git_repo'] = git_cache[f]  # set when the session ran inside a repo: its commits may already record this work

    for u in units.values():
        u['date'] = local(u['start']).date().isoformat()
        u['end_date'] = local(u['_last']).date().isoformat()
        u['outcome'] = short(u['outcome'], 700)
        u['prompt'] = short(u['prompt'], 500)
        cmds = u.pop('commands')
        u['commands'] = cmds[:6]
        u['command_count'] = len(cmds)
        del u['_last']
        if u['key'] in synced:
            u['status'], u['skip_reason'] = 'synced', None
            if u['key'] in ledger:
                u['tasks'] = ledger[u['key']].get('tasks', [])
        elif u['command'] in SYNC_COMMANDS:
            u['status'], u['skip_reason'] = 'skip', 'tracker-sync'
        elif not (u['edits'] or u['deliverables'] or cmds or u['edits_elsewhere'] or u['files_saved']):
            u['status'], u['skip_reason'] = 'skip', 'no-changes'
        else:
            u['status'], u['skip_reason'] = 'new', None
            # Commands only: may be real work (a script that built something) or just looking around.
            u['commands_only'] = not (u['edits'] or u['deliverables'] or u['edits_elsewhere'] or u['files_saved'])

    out = {'dir': folder or 'all folders', 'is_git': is_git, 'author': author, 'claude_home': a.claude_home, 'ledger': a.ledger,
           'ledger_units_here': (sum(1 for v in ledger.values() if inside(v.get('dir') or '', folder)) if folder else len(ledger)),
           'sessions': sessions,
           'session_only': os.path.basename(session_path)[:8] if session_path else None}
    items = sorted(units.values(), key=lambda u: u['start'])
    if not items:
        out.update({'units': [], 'message': 'No Claude Code sessions were found for this folder.'})
        print(json.dumps(out, indent=1, ensure_ascii=False))
        return

    since, until, reason = a.since, a.until, 'explicit --since' if a.since else None
    if session_path and not since:
        # One session asked for by name: all of it, whatever is already synced (statuses still say so).
        since, reason = items[0]['date'], f'the whole session {os.path.basename(session_path)[:8]}'
    if not since:
        done = [u for u in items if u['status'] == 'synced']
        if not done:
            per_month = Counter(u['date'][:7] for u in items if u['status'] != 'skip')
            out.update({
                'first_sync': True, 'total_units': sum(per_month.values()), 'skipped': sum(1 for u in items if u['status'] == 'skip'),
                'oldest': items[0]['date'], 'newest': items[-1]['date'], 'units_per_month': dict(sorted(per_month.items())),
                'message': 'Nothing from this folder is in Notion yet. Ask the user where to start, then rerun with --since.',
            })
            print(json.dumps(out, indent=1, ensure_ascii=False))
            return
        newest = max(u['date'] for u in done)
        since = (dt.date.fromisoformat(newest) - dt.timedelta(days=14)).isoformat()
        reason = f'14 days before the newest unit already in Notion ({newest})'

    window = [u for u in items if u['date'] >= since and (not until or u['date'] <= until)]
    out.update({'first_sync': False, 'since': since, 'until': until, 'window_reason': reason,
                'counts': dict(Counter(u['status'] for u in window)), 'units': window})
    print(json.dumps(out, indent=1, ensure_ascii=False))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
