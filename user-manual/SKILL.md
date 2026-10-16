---
name: user-manual
description: Create or update an illustrated end-user manual (Word .docx plus a PDF) for a web application or a Python app, in Arabic (right-to-left), English or French. The manual is built from the running app, with real screenshots carrying numbered markers, step-by-step procedures, tables explaining every control and field, role and permission matrices, warnings for irreversible actions, a FAQ and an auto-filled table of contents. Use this whenever the user asks for a user manual, user guide, admin guide, training handbook, help document, "دليل المستخدم", "دليل الاستخدام", "guide d'utilisation" or "manuel utilisateur", wants documentation with screenshots of their app, or asks to update or refresh an existing manual after features changed, even if they don't say "manual" (e.g. "document how admins use the system with pictures", "make a guide we can hand to trainees"). Not for API references, READMEs, code comments or developer docs.
---

# User manual

Build a manual people can follow with the app open next to them: every screen they will meet, shown as it
really looks, with numbered markers tied to tables that explain each control, plus the procedures,
rules and pitfalls that matter. The output is a Word document (and a PDF) per language, built by a Python
script, so the manual can be rebuilt after every release instead of being rewritten.

Scripts are in `scripts/` next to this file, references in `references/`, the starter build script in
`assets/manual_template.py`.

## Step 0: ask which language(s)

Before any other work, ask which language(s) to produce, unless the request already says. Use
AskUserQuestion with `multiSelect: true` and the options **Arabic**, **English** and **French** ("all"
means selecting all three). Each language is a separate document with its own screenshots, so this choice
drives most of the effort. Don't ask about things you can learn from the code (roles, features, UI
languages). If the audience or scope is genuinely unclear (e.g. admins only, or end users too), ask in
the same AskUserQuestion call.

## Step 1: set up the manual's source folder in the project

Everything that produces the manual lives in the project, by default `docs/manual-src/`, because
the session scratchpad is cleaned up between sessions. A manual whose scripts and seed data are lost has to be
rebuilt from scratch at the next release.

```
docs/manual-src/
  lib/            copies of scripts/docxlib.py, capture.py, finalize.py, review.py (+ annotate.py, diagrams.py if used)
  build_<lang>.py one build script per language (from assets/manual_template.py)
  capture_*.py    screenshot scripts, one per area or role
  seed/           demo-data scripts (SQL, fixtures, Excel files for import screens)
  shots/<lang>/   screenshots, same file names in every language
  diagrams/       generated diagrams
  out/            built .docx/.pdf (copied to docs/ at the end)
```

Copying `lib/` makes the project self-sufficient: anyone can rebuild the manual without this skill. If
`docs/manual-src/` already exists, this is an update: use the project's own `lib/` copies (they produced the
current document) and follow "Updating an existing manual" in `references/manual-structure.md`. If the project
keeps docs elsewhere, follow its convention and say where in the report.

## Step 2: survey the app

Read the code before opening a browser. Build a feature inventory:
- routes/pages and controllers/views (or Streamlit pages, Qt windows, CLI commands)
- roles and what each one can do (authorization attributes, permission checks)
- forms and their validation rules
- limits: lockout, file sizes, rate limits, time windows
- languages the UI supports, and in which areas
- anything destructive: deletes and what cascades with them

Check `git log` for recent feature work. Look for an existing manual in `docs/`. Note the brand colours in the CSS
(header colour and its accent) for the builder's `primary` and `accent`, and the logo file for the cover.

## Step 3: run a throwaway demo instance with fictional data

Follow `references/screenshots.md` sections 1–2:
- Build from the **current** code into the scratchpad.
- Run it on a spare port as a background task, against its **own** database (`<App>_DocsDemo` or a scratch SQLite file).
- Create demo accounts per role.
- Seed plausible fictional data, through the UI where practical and by script for volume.

Never touch the user's real databases or running services.

## Step 4: walk every feature and verify behaviour

Use each feature as each role, including the unhappy paths:
- required fields left empty and invalid formats
- duplicates
- deleting something with dependants
- a role trying something it shouldn't

The manual describes what the app **does**, so this walk is where its facts come from.

When something looks like a bug, list it for the user rather than quietly documenting it. Examples:
- a form that fails silently
- a delete that takes more with it than expected
- an action that can be repeated when it shouldn't be

The user may want it fixed first. If it stays, the manual documents it honestly as a warning with the
workaround. (In past manuals this walk found several real bugs that were fixed before the manual shipped.)

## Step 5: outline and shot list

Draft the outline from `references/manual-structure.md` (blueprint plus the per-screen pattern) and list the
screenshots each section needs. The outline and section numbers are the same in every language. For a large
app, show the user the outline before writing everything.

## Step 6: capture screenshots

Write `capture_*.py` scripts using `lib/capture.py` (`references/screenshots.md` sections 3–7):
- One viewport: 1440×900 at scale 1.5.
- Crop to the subject, with numbered markers in the language's reading order.
- Capture the result states and the error messages users actually see.
- Repeat per language with the UI switched to that language, into `shots/<lang>/` with the same names.

Desktop Python apps: capture with Qt `grab()` or pywinauto + ImageGrab, then add markers with `lib/annotate.py`.
CLI apps: real command output in code blocks.

Look at every shot you take (`py lib/review.py shots shots/<lang>`) before writing around it.

## Step 7: write the build script(s)

Copy `assets/manual_template.py` to `build_<lang>.py` and write the manual (`references/docxlib-api.md` for every
call, `references/manual-structure.md` for structure, style and per-language conventions). Write each
language natively, not as a literal translation. Missing screenshots render as red placeholders, so you can
build drafts early.

## Step 8: build, finalize, review, and fix in a loop

```
py docs/manual-src/build_ar.py
py docs/manual-src/lib/finalize.py docs/manual-src/out/<file>.docx     # Word fills TOC + page numbers, exports PDF
py docs/manual-src/lib/review.py pages docs/manual-src/out/<file>.pdf --rtl
```

Look at the contact sheets and zoom into risky lines, following `references/review-checklist.md`. That file
also lists known pitfalls and fixes: RTL slashes and dates, TOC placeholder, Word COM failures, stale builds,
`networkidle` with websockets, `sqlcmd -I`.

Repeat until the checklist passes. Finalizing needs Word on Windows. Without it, the script makes a review PDF with
LibreOffice and the TOC must be updated in Word later (Ctrl+A, F9); say so in the report.

## Step 9: deliver, clean up, report

- Copy the final `.docx` (and `.pdf` if wanted) to the project's `docs/` as `<App>_User-Manual_<LANG>.docx`. If a
  file of that name exists, it's the previous version being replaced; mention it.
- Stop the demo instance and drop its database. Leave the user's services alone.
- Don't commit unless asked. Point out that `docs/manual-src/` should be committed so the manual can be updated
  later, and give its size (screenshots can be tens of MB; the user may prefer to ignore `shots/`).
- Report briefly:
  - where each file is, its page count, and what the manual covers
  - bugs or odd behaviour found during the walk, and how the manual treats each
  - anything not verified or not captured (e.g. a language the app's UI doesn't support)
  - whether the TOC was finalized in Word

## Updating an existing manual

When the user asks to update or refresh a manual, see "Updating an existing manual" in
`references/manual-structure.md`:
- Diff the code since the manual's date.
- Re-verify the changed behaviour on a fresh demo instance.
- Retake all screenshots.
- Edit the affected sections, FAQ and cross-references, and bump the cover version and date.
- Report what changed section by section.
