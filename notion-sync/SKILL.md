---
name: notion-sync
description: 'Turn a git repo''s commits into tasks in the Notion "Projects & Tasks" tracker, into daily progress reports in the user''s #daily-progress Discord channel, or both; it asks which first. Notion: tasks grouped by feature with state, assignee, dates, commits, project and parent task, continuing earlier tasks and skipping logged commits. Discord: one report per day in the user''s own format, posted by the Reporting-Bot, never twice for a day. For a folder with no git repo, it reads that folder''s Claude Code session history instead. Use whenever the user wants Notion, the task board or their Discord daily report to reflect what was committed or worked on, even if they never say "sync". Examples: "sync my commits to notion", "post my daily progress to discord", "write my daily report from today''s commits", "log this week''s work in notion and discord", "update notion with what Salma pushed", "log what I did in the Recruits folder", "log this session''s work". Not for commit messages, changelogs or release notes.'
---

# Commits and Claude Code work → Notion tasks and Discord daily reports

Commits are written for developers. The Notion tracker and the Discord daily-progress channels are read by the team and their manager to see what got done, by whom and when. The job is to translate one into the other: group commits into the pieces of work a person would name in a stand-up, and record each piece once.

The same work goes to two places, each in its own shape:
- **Notion**: tasks in the "Projects & Tasks" tracker, placed in the project's task tree.
- **Discord**: the user's daily progress report, one message per day in their `#daily-progress-<name>` channel. See `references/discord.md`.

Both are shared, so everything goes through a plan the user approves before anything is written or posted.

A folder without a git repo has no commits, but if the user worked in it with Claude Code, its session history records what was done. Then each prompt the user typed, with everything Claude did until the next prompt, plays the part of a commit (see "No git repo: the Claude Code history").

## Known setup

These are the ones in use so far. Fetch them to confirm; if a fetch fails, search Notion for "Projects & Tasks".

- Workspace "MIT". Page "Projects & Tasks" holds two databases:
  - **Projects** `collection://30f2e415-a2c4-8124-a1fa-000bc1d005e3` (title `Project name`). Unfiltered "Board" view: `view://30f2e415-a2c4-81ee-ac02-000cab4f9b58`.
  - **Tasks** `collection://30f2e415-a2c4-81f6-9d12-000b1d6b1a75` (title `Task name`; relations `Project`, `Parent-task`, `Sub-tasks`; text `Commits`). Unfiltered "All" view: `view://30f2e415-a2c4-8109-b4ee-000c3c5544ab`.
- Repo → project matches confirmed so far: `SCADAML` → SCADAML; `HR-Microservice` → Odoo, under its HR task; folder `D:\MIT\Recruits` (no repo, Claude Code history) → MIT Project IV, under its "Tender and cost estimation" task; folder `D:\MIT\Internal\Quality` (no repo, Claude Code history) → Managerial Tasks. When you confirm a new match with the user, mention that it can be added here.
- Claude Code units already logged are kept in a local ledger, `~/.claude/notion-sync/synced-units.json`, not in Notion. It sits outside the skill folder, so reinstalling the skill keeps it.
- Repo-specific runtime paths. Commits touching only these are app state, not work. Pass them to the script as `--runtime-glob`:
  - SCADAML: `data/loggers/*`, `data/storage/*`
- Discord: MIT's server, where each member has a `#daily-progress-<first name>` channel (`daily-progress-injy`, `-salma`, `-ziad`).
  - The user's Notion, git and Discord accounts belong to the same person under the same email, so the user's reports go in the channel named after their first name.
  - Posting goes through the Reporting-Bot. Its token and server ID are in `D:\MIT\Internal\Automation\.env`; pass that as `--env-file`.
  - If the file is missing, ask where it is. Never ask the user to paste the token into the chat.

## Workflow

### 0. Ask where to sync, and where the work comes from

Before reading or collecting anything, ask two questions. Put them in a single call of the question tool if there is one, so the user is interrupted once.

**Where to sync: Notion, Discord, or both.**
- List first, as the recommendation, the destination their request named (both, if it named both or neither).
- Ask even when the request names one. The same work usually belongs in both places, and the user decides per run.
- Skip this question only when the user has already answered it explicitly for this run ("both, no need to ask", "just Discord, don't ask", or an answer to this question earlier in the conversation).

**Where the work comes from.**

| Choice | What is read | How |
|---|---|---|
| **Commits** (only when the folder is a git repo; recommended there) | the repo's commits | step 3 |
| **This session** | everything done in the current Claude Code conversation, whatever folders it touched | `collect_sessions.py --session current` |
| **All recent sessions** | every session in **all folders**, picking up after the last sync | `collect_sessions.py --all-folders` |
| **A day range** | every session in **all folders** between two dates | `collect_sessions.py --all-folders --since … --until …` |

- Recommend **Commits** in a repo. Outside a repo, recommend **All recent sessions**.
- For a day range, ask for the dates if the answer didn't include them. The user can type them with the answer (for example "20–26 Oct").
- Skip this question when the request already says where the work is ("my latest commits", "from this session", "since Monday"). A request that names one folder ("the Recruits folder's work in July") reads only that folder: `collect_sessions.py --dir <folder>`, with `--since`/`--until` for a period.
- In a repo, a session choice replaces the commits for this run; never use both, or the same work counts twice. If the same work is already in Notion through its commits, say so in the plan.

**Sessions from all folders.** Each unit carries its `folder`, and `git_repo` when that folder is inside a repo.
- **Folders.** List the folders found, with how many new units each has, at the top of the plan. Let the user drop any that aren't work for the tracker (a personal site, a scratch folder).
- **Units in a git repo.** Their commits are the record there. For Notion, leave out a repo's units when that repo's commits from the same days are already in a task's `Commits`. Check with `collect_commits.py --repo <git_repo> --synced … --since … --until …`, and say in the plan which repos were left out and why. If the commits aren't in Notion yet, offer to sync that repo from its commits instead. Discord keeps these units: a daily report covers everything done that day.
- **Projects.** Match each folder to its project as in step 1. Ask about the ones that match none, all together in the plan.

Then follow the parts that apply:

| Step | Notion | Discord |
|---|---|---|
| 1. Find the repo and its project | yes | yes (the project gives each line its context) |
| 2. Read what Notion already has | yes | skip |
| 3. Collect the commits or Claude Code units | yes | yes, with the window and author filter in `references/discord.md` |
| 4–6. Plan, approve, write | Notion tasks | daily reports, per `references/discord.md` |

For **both**:
- Collect once and build both plans from the same commits or units.
- Show them together for a single approval.
- Write Notion first, then post to Discord, so a Notion failure doesn't leave the channel ahead of the tracker.

### 1. Find the repo and its project

Use the repo the user names, or the current directory. Check it with `git -C <folder> rev-parse --show-toplevel`; do this before asking step 0's questions, since it decides whether **Commits** is offered. If that fails (no repo, or the folder no longer exists), or the user chose a session source in step 0, follow "No git repo: the Claude Code history" for step 3 and the task fields; everything else stays the same. Don't use the history for a folder that is a repo unless the user chose it: its commits already record that work, and logging both would count it twice.

With **This session**, **All recent sessions** or **A day range**, the work may span several folders and projects. Match each piece to its project, and ask when a piece fits none.

Read all projects from the Projects database (view mode, as in step 2) and match them against the repo's folder name and its `origin` remote name. Repo names and project names often differ (folder `PPE`, remote `PPE-Full-App`, project "AI PPE"). Pick the clear match and state it in the plan. If two projects fit, or none does, ask the user; don't guess, because a wrong project buries the tasks where nobody looks.

### 2. Read what Notion already has

Fetch the Tasks data source for its live schema. Assignee options, tags and statuses change as the team changes, so never rely on a remembered list. If there is no `Commits` property, stop and ask before adding one: it is a schema change to a shared database. Once approved, add it with `ADD COLUMN "Commits" RICH_TEXT`.

Then read every task through an **unfiltered view**:
- Call `notion-query-data-sources` with `mode: "view"`, the view URL and `page_size: 100`.
- Follow `next_cursor` until `has_more` is false.
- Keep only the rows whose `Project` contains this project's page id.

Use view mode, not SQL or rows mode. On this Notion plan, SQL and rows queries draw on a small shared workspace quota that runs out within a session; view mode has no quota. If you don't know a view, fetch the *database* URL (not the `collection://` one) to list its views, and pick one without filters. Rows omit empty relations, so a missing `Parent-task` means top-level. If a query fails with `usage_limit_reached`, follow the error's own guidance: tell the user once, offering to try again later or its recovery link. Don't retry the same call in a loop.

From these rows you get three things:
- the hashes already logged (all `Commits` values joined)
- the task tree that new tasks hang from (`Parent-task`)
- the tasks earlier syncs created (`Commits` set), which new commits may continue

For a folder without a repo, the logged units and the tasks they went into come from the local ledger instead; `collect_sessions.py` reads it for you.

### 3. Collect the commits

```bash
python <skill-dir>/scripts/collect_commits.py --repo <path> --synced "<all hashes from step 2>" --check-remote [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--runtime-glob "<glob>"]
```

- **Unfetched work.** `remote_check.unfetched` lists branches where origin has commits this clone hasn't fetched; teammates push all the time, and a sync that misses their work looks broken.
  - When the list isn't empty, run `git fetch origin` and rerun the script. Fetching only updates remote-tracking refs, never the user's branches or working tree.
  - If fetching isn't possible (no network, or no credentials), say which branches are behind.

- **Window.** With no `--since`, the script resumes 14 days before the newest commit already in Notion, so commits pushed late from other branches still show up. Pass `--since`/`--until` when the user names a period ("July's commits", "since the last release").
- **First sync.** If nothing in Notion anchors the window, the script returns `"first_sync": true` with commit counts per month and per author instead of commits. Ask the user where to start, offering the full history (with its count) and a sensible recent cut-off. Then rerun with `--since`.
- **Statuses.** Each commit comes back as `new`, `synced`, or `skip` with a `skip_reason`: stash, empty, runtime-state-only, housekeeping-only, or rebased-duplicate with `duplicate_of`.
  - Trust the skip reasons, but use judgment on the rest. A commit whose subject says it only checks in state ("Local historian DB state…") and whose remaining files are generated is still noise.
  - A rebased duplicate goes into the same task as its original, so both hashes count as synced.
- **Nothing new.** If no commit is `new`, say so plainly and stop. That is the expected result when the tracker is already up to date.

Read the bodies and file lists, not just subjects. Terse subjects ("fix bug in stds count") only make sense next to their neighbours, and files touched tell you which module the work belongs to.

### No git repo: the Claude Code history

```bash
python <skill-dir>/scripts/collect_sessions.py --dir <folder> --synced "<all keys from step 2>" [--since YYYY-MM-DD] [--until YYYY-MM-DD]
python <skill-dir>/scripts/collect_sessions.py --session current --synced "<all keys from step 2>"
python <skill-dir>/scripts/collect_sessions.py --all-folders --synced "<all keys from step 2>" [--since YYYY-MM-DD] [--until YYYY-MM-DD]
```

With `--dir`, the script finds every session whose working folder is this folder or inside it, under `~/.claude/projects`. With `--all-folders`, it reads every session, whatever its folder. With `--session current`, it reads only the conversation running now, and returns all of it unless `--since`/`--until` narrow it. `session_only` names the session, so say which one in the plan. Each prompt the user typed is one **unit**, keyed `cc-` + 7 characters of its prompt id.

In the current session, the sync's own prompt is skipped as `tracker-sync`. Prompts that only talked about the work ("you add it", pasted IDs) come back `no-changes`.

The key never goes to Notion. After the write, it is recorded in the local ledger together with the task it went into (step 6). The script reads the ledger, so a logged unit comes back `synced`, and its `tasks` say which Notion task holds it. `--synced` still takes `cc-` keys from older tasks that kept them in `Commits`. The window and first-sync rules work as for commits.

For each unit it reports:
- `prompt`: the request
- `outcome`: Claude's last reply for it
- `files_saved`: files in the folder last saved during it
- `edits`: files Claude's edit tools touched
- `deliverables`: pages, documents and artifacts it published
- `commands`, `interrupted`, `session_title`

`files_saved` catches work done through scripts. A file saved again later shows only under the later unit, so for older units the outcome says more than the file list.

Units come back as `new`, `synced`, or `skip`:
- `no-changes`: a question or a command that changed nothing.
- `tracker-sync`: this sync itself.

A `new` unit with `commands_only` ran commands but saved nothing in the folder. Read its outcome: a filled form or a built file saved elsewhere is work; looking around is not. Output Claude kept in its temporary scratch folder still counts when the outcome says it was delivered.

Fill the task fields from the units:
- **Grouping.** Short follow-ups belong to the unit they continue, so merge them into its task; a follow-up that only approves something ("yes") adds its key and nothing else. Examples: "continue", "complete the response", "yes", "make them word docx". The session title helps name the task.
- **Status.** Done when the outcome says the work was finished. In Progress when the last unit ended interrupted, with an API error, or asking the user something before going on.
- **Assignee.** The history is the user's own, so map `author.name` (their git name) or `author.os_user` to an Assignee option. If neither matches, ask.
- **Dates.** Start date is the first unit's `date`; Completed on is the last unit's `end_date`.
- **Tags.** Type tag by what was produced: New Feature for a new document, form or tool; Improvement for revisions.
- **Commits.** Leave it empty. The units' keys go in the ledger instead.
- **Page body.**

  ```
  **Work log**
  - <mention-date start="YYYY-MM-DD"/> · <what was done, in a few words of your own>
  ```

Nothing in Notion may show that the work came from Claude. That means no "Claude", "Claude Code", AI or assistant wording, no `cc-` keys and no local folder paths, in the name, Summary, body or any property. The board is the team's and their manager's record of the user's work.

Write each line the way the user would write their own work log ("Finished the cost model"), not like a chat ("explained the tab", "continued after an interrupted reply"). Write it from the outcome in your own words, never the prompt or command text. Transcripts hold whatever was pasted into the session: passwords, salaries, ID numbers, other people's documents. None of that belongs on a shared board, and a short description of the deliverable is what the team needs anyway.

In the plan (which only the user sees), say the source is the Claude Code history and list how many units were skipped and why.

### 4. Build the plan

**Group into tasks.** One task is one piece of work someone would recognize.
- Merge commits that build or fix the same feature, even across days. For example, "fix bug in STDS and JOINTS logic", "edit STDs formula", "fix bug in stds count", "STDs out logic done" and "make STDS calculation based on Imperial Units" become one task, "Stands (STDs) and joints count".
- Split a commit whose message delivers clearly separate features, such as "Add widget copy/paste, depth channels as a source, and text channel values".
- A commit may feed two tasks; list it in both.

**Continue earlier tasks.** If new commits extend a task an earlier sync created, plan an **update** instead of a new task. A sync-created task is one with `Commits` set, or, for units, one listed in the `tasks` of an earlier synced unit. Append the hashes and the commit lines (or the work-log lines) in its body, move `Completed on`, and change its status only if the commits finish it, for example a Hydraulics task "In Progress" plus a commit "finish ECD calculation". Leave manually created tasks (no `Commits`) alone; new work under them becomes a sub-task. People own those tasks, and silently rewriting them erodes trust in the board.

**Fields for each new task:**
- **Task name**: a short noun phrase in the team's own terms (STDs, BD/MD, WOB, ECD), sentence case, like the existing tasks. Not the raw commit subject.
- **Status**: `Done` once committed on any branch. Use `In Progress` when the latest commit says work continues ("work on", "WIP", "started", "initial", "partial", "part 1"). Don't infer other statuses from commits.
- **Assignee**: map each author to an Assignee option by first name, checking the author name and the email local part, ignoring case and punctuation ("IinjyI" → Injy, "Salma_ Abdelaleem" → Salma). List every author who contributed. If an author has no option, leave that person out and flag it. Don't create options without asking.
- **Start date**: the first commit's author date. **Completed on**: the last commit's date, only when Done. Leave **Due** empty; commits don't say what was promised. Both dates use `is_datetime` 0.
- **Tags**: only existing options. Use one type tag (New Feature, Bug or Improvement), plus a stack tag when one matches the repo (e.g. Python). If nothing fits, use no tags.
- **Summary**: one sentence on what changed for someone using the software.
- **Commits**: the 7-character hashes of every commit in the task, space-separated.
- **Project**: the project page URL.
- **Parent-task**: the most specific existing task the work belongs under, e.g. leaf "Lag" over its parent "Calculations". Read the task tree from step 2. Use the files touched to decide which module a commit belongs to. If nothing fits, leave it top-level and say so.

**Page body:**

```
**Commits** (branch `<ref>`)
- `<short>` · <mention-date start="YYYY-MM-DD"/> · <commit subject, verbatim>
```

Keep subjects verbatim, typos included; it's the record. For very long subjects, quote the relevant part with "…".

### 5. Show the plan and wait

Present one compact table, then anything that needs a decision:

| # | Action | Task | Status | Assignee | Start → Done | Parent | Commits |
|---|---|---|---|---|---|---|---|
| 1 | new | Trip speed (tripping in / out) | Done | Salma | 09-01 → 09-14 | Calculations | 9eaa31d 927eaf7 02ab7a7 bb9076a |
| 2 | update | Hydraulics tab: hydrostatic pressure and ECD | In Progress → Done | Salma | 10-05 → 10-20 | (unchanged) | +a1b2c3d |

Below the table:
- the project matched and the commit window used
- skipped commits with their reasons
- authors with no Assignee option
- placements that could reasonably go elsewhere

For Discord, the plan is each day's report exactly as it will be posted (see `references/discord.md`). When syncing both, show the Notion table first and the Discord reports after it, and ask once.

Ask for a go-ahead and stop. If the user adjusts something, update the plan; show it again only if the change was large.

### 6. Write, then verify

- **Create** new tasks with `notion-create-pages`, parent `{"data_source_id": "<tasks id>"}`, up to 20 pages per call, `allow_async: false`. Set every property in that one call, `Parent-task` and `Commits` included:
  - relations: arrays of page URLs
  - multi-selects: arrays of option names
  - dates: `date:<Name>:start` and `date:<Name>:is_datetime`
  - `Commits` and `Summary`: plain strings (`Commits` holds git hashes only; leave it out for tasks made from units)
- **Update** continued tasks with `notion-update-page`:
  - `update_properties` for Commits, dates and status
  - `insert_content` at the end of the body for the new commit or work-log lines
- **Record** the units once their task is written, one call per task (a unit that fed two tasks gets both `--task`s):

  ```bash
  python <skill-dir>/scripts/collect_sessions.py --dir <folder> --record "cc-1a2b3c4 cc-..." --task <task URL>
  ```

  Pass the units' own `folder` as `--dir` (with sessions from all folders, record each folder's units separately).

  Include the keys of approval-only follow-ups merged into the task. A unit that isn't recorded comes back as new next time.
- **Verify** against the write responses. `notion-create-pages` echoes each page's stored properties. Check three things:
  - every planned hash appears in some task's `Commits`
  - every planned unit was recorded (the `--record` output lists it)
  - every new task has the planned parent and project

  Fetch any task you updated and confirm the change landed. Fix gaps before reporting; never report a write that didn't land.

### 7. Report

Keep it short:
- what was created and updated, with counts by assignee and status
- which parents received tasks
- the days posted to Discord, with a link to each report
- anything flagged
- a link to the project page

## Things to avoid

- Starting before the user has chosen Notion, Discord or both, and where the work comes from.
- Writing or posting anything before the user approves the plan, or editing manually created tasks beyond receiving new sub-tasks.
- Posting a second report for a day that already has one in the channel, or posting teammates' work in the user's channel.
- Logging a commit twice. The `Commits` column is the single source of truth for what is synced from git, and the local ledger for Claude Code units. Every hash you write must land in `Commits`, and every unit in the ledger.
- Anything on the board or in a Discord report that shows the work came from Claude: the word "Claude", AI wording, `cc-` keys, local folder paths (see "No git repo: the Claude Code history").
- One task per commit by default. The tracker becomes unreadable, and the team stops opening it.
- Inventing schema: new statuses, tags, assignee options or properties need the user's say-so.
- Copying prompt text, commands or file contents from Claude Code transcripts into Notion or Discord.
