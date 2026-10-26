# Discord daily reports

Each member posts one report per working day in their own `#daily-progress-<name>` channel. The manager reads them, and the Reporting-Bot's `/report` command turns them into Word documents per member, day or month. So a report must be one message per day, start with its date line, keep the member's sections, and hold only that member's work.

The script used below is `<skill-dir>/scripts/discord_reports.py`. Every call takes `--env-file` (see "Known setup" in SKILL.md).

## D1. Find the channel and what it already has

```bash
python <skill-dir>/scripts/discord_reports.py reports --env-file <env> --channel <first name> [--since YYYY-MM-DD]
```

- **Channel.** Use the user's first name, taken from their git `user.name` or the Notion assignee they map to ("Injy I. ElSherbini" → `injy`). `channels` lists every daily-progress channel. If none matches, ask.
- **What it returns.**
  - `reported_dates`: the days that already have a report, whoever posted it.
  - `reports`: one row per report, with author, bot flag and link.
  - `examples`: the latest reports in full, human-written first. These show the member's own format.

## D2. The window

- **By source** (step 0):
  - **This session**: the days the session covers.
  - **A day range**: those days.
  - **Commits** and **All recent sessions**: the default window below.

  Whichever it is, skip the days that already have a report.
- **Default window.** From the day after the newest reported date, up to today.
- **Long gap or nothing to anchor on.** If the newest report is more than 14 days old, or there is none in the last 60 days, ask where to start, as for a first sync. Offer the day after their last report (with how many days in between have work) and a recent cut-off such as the start of this week. A backlog of weeks posted in one go floods the channel, so let the user choose.
- **A named period.** When the user names one ("this week", "since the 20th"), use it, but skip the days in it that already have a report and say which.
- **Collecting commits.** Pass the window to `collect_commits.py` or `collect_sessions.py` as `--since`/`--until`.
  - The `synced` status refers to Notion only. A commit already in a Notion task still belongs on that day's Discord report. For Discord, use every commit or unit in the window that isn't `skip`.
  - When syncing both, run the collector once with the Notion `--synced` list and the earlier of the two windows. Notion then takes the `new` ones, and Discord takes every non-skipped one in its own window.

## D3. Only the user's own work

- **Commits.** Keep only the user's commits. Match the author name and email to the user the same way assignees are matched ("IinjyI", `injy.elsherbini@…` → Injy). Teammates write their own reports, and their work in the user's channel would be credited to the user.
- **Claude Code units.** All of them are the user's.

## D4. Build each day's report

**One report per day with work.** Group commits by their `date` and units by their `date`. Skip days with no work; whether a quiet day needs a post is the user's call.

**Items.** Write one line per piece of work that day, grouped as for Notion tasks but within the day.
- A feature worked on over three days appears on each of those days: **In Progress** on the earlier days, **Completed** on the last. The exception is when the last day's commits say it continues ("WIP", "work on", "part 1"); then it stays In Progress.
- Write the line as the user would write it for the team: a short description in the team's terms. Don't copy the commit subject; the Notion page keeps the verbatim subjects, and the report is the person's own summary.
- Add the project when the day spans several ("SCADAML: trip speed calculation").

**Format.** Copy the latest human-written example exactly:
- the date line (`## 📅 7-Sep-2026`, or `📅 **October 20, 2026**`)
- heading levels, emoji, section names and their order
- bullet and tag style (`- [Bug Fix] - …`)
- placeholder text such as "None / @mention if you need assistance", and a closing `---`

The `/report` export reads these reports, so a date line in the member's usual format is one it already knows.

**Tags.** Reuse the member's own tag words from the examples (for example Feature, Bug Fix, Tender, Meeting, Assisting). New feature → their feature word. Bug fix → their bug word. Improvement → their closest word, or "Improvement".

**Blockers, Need Help, Overtime and day tags** (such as `[WFH]` or `[RDO]` after the date). Commits and sessions can't tell you these. Leave them as the template has them (empty or the placeholder), and ask in the plan. Fill in whatever the user says.

**Work without commits.** Meetings, reviews and helping a teammate leave no commits. Say in the plan that the user can add lines for them.

**No example to copy** (a new channel). Use this template:

```
## 📅 25-Oct-2026

### ✅ Completed
- [Feature] - …

### 🔄 In Progress
- [Feature] - …

### 🚧 Blockers


### 🆘 Need Help
None / @mention if you need assistance

### ⏱️ Overtime

---
```

**Privacy.** The same rules as for Notion apply: no "Claude", AI or assistant wording, no `cc-` keys, no local folder paths, no prompt text and nothing pasted into a session. The channel is read by the team and their manager.

## D5. Show the plan and wait

For each day, show its date and the report in a fenced block, exactly as it will be posted. Below the reports:
- the channel and the window used
- days skipped because they already have a report, and who posted it
- days in the window with no work
- the questions: blockers, need help, overtime, day tags, and lines to add for work without commits
- once: the reports are posted by the Reporting-Bot, not the user's own account, because a bot can't post as a person. They still count as the user's reports, because the channel is theirs.

Ask for a go-ahead and stop.

## D6. Post, then verify

1. Write each approved report to its own UTF-8 file named `report-YYYY-MM-DD.md`, in a scratch or temp folder, not the repo.
2. Post them all in one call, oldest first:

   ```bash
   python <skill-dir>/scripts/discord_reports.py post --env-file <env> --channel <name> --file report-2026-10-21.md --file report-2026-10-22.md
   ```

   - The script splits a report longer than Discord's 2000-character limit at line breaks, and never pings anyone mentioned.
   - It refuses, and posts nothing, if any day already has a report. That means someone posted after you read the channel: read it again, drop that day, and post the rest.
   - Add `--dry-run` to check lengths without posting.
3. Verify by running `reports` again for the window. Every posted date must now be in `reported_dates`. Give the user the links from the post output.

If a posted report turns out wrong, the user can delete the bot's message in Discord, and that day can then be posted again.
