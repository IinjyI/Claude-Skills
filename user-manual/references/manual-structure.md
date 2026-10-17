# Manual structure and writing rules

## Contents
1. Outline blueprint
2. The pattern for one screen
3. Writing rules
4. Language conventions (Arabic, English, French)
5. Updating an existing manual

---

## 1. Outline blueprint

Organise by what people do, in the order they do it, grouped by audience. Staff/admin chapters come
first; the end-user guide (trainee, customer, employee...) is one self-contained chapter near the end with
a page break before it, because it often gets printed and handed out on its own.

| # | Chapter | Contents |
|---|---------|----------|
| — | Cover | Organisation, document title, app name, version, date (month and year), audience, the note that all data in the screenshots is fictional |
| — | Contents | `b.toc()`, filled in by finalize.py |
| 1 | Introduction | What the app is for (2–3 sentences); the two or three parts of the app; a workflow diagram with a table mapping each stage to its chapter; roles table plus a permissions matrix (✔ / — / "own records only"); requirements (browser, site address, how accounts are obtained) |
| 2 | Signing in and finding your way | Sign-in, lockout rules, how each role reaches its area, the layout (sidebar/menu with numbered markers), language and theme switches, changing the password, signing out |
| 3… | One chapter per major area or task | Follow the main workflow: set up → add people → configure → people use it → monitor/report. Each chapter follows the screen pattern below |
| n-3 | Reports, statistics, exports | What each chart/table means, filters, export formats and their limits |
| n-2 | Activity log / settings | Admin-only pages |
| n-1 | What other roles see | Short chapter showing the restricted views (one screenshot per role) |
| n | End-user guide | Everything the end user does, written for them ("you"), from sign-in to their main task, with the confirmation they see at the end |
| last | FAQ and troubleshooting | Symptom in the user's words → cause and fix, with section references |

Scale it to the app: a small tool may need five chapters, a large system fifteen. Don't keep a chapter
just because the blueprint has it.

## 2. The pattern for one screen

1. **Purpose and how to get there**: one sentence.
2. **Screenshot** of the screen or the relevant part of it, with numbered red markers on the controls you
   are about to explain. Crop to the part that matters. Use the full page only for overviews.
3. **Numbered table**: `No. | Element | What it does`. The numbers are the markers, in reading order
   for the manual's language. Explain only what is marked, and mark only what you explain.
4. **Procedure** with `b.steps([...])`: imperative, one action per step, the result of the last step stated.
5. **Field table** for forms: `Field | Description`. Say whether it's required, its format and limits, and
   where the value shows up later.
6. **Callouts** for what the reader would otherwise get wrong:
   - `note`: a useful fact.
   - `tip`: a shortcut.
   - `warning`: surprising behaviour.
   - `danger`: irreversible loss.
   Use them sparingly so they stay noticeable.

## 3. Writing rules

- **Describe what the running app does**, verified on the demo instance, not what the code or the
  requirements suggest. If you couldn't verify something, leave it out or say it plainly.
- **Bugs aren't features.** When a behaviour looks wrong (a form that fails silently, a delete that
  takes more data with it than expected, a duplicate submission), tell the user before documenting it,
  because they may fix it first. If it stays, document it honestly as a warning with the workaround.
- **Give the real numbers**: "five wrong passwords lock the account for 15 minutes", "files up to 5 MB, PDF,
  JPG or PNG". Find them in the code, then confirm them in the app.
- **Quote UI labels exactly** as they appear on screen in that language, inside `[[ ]]`. If the app shows a
  label in another language (an English-only login page in an Arabic manual), quote it as shown.
- **Cross-reference by section number**: "(section 7.3)", "(الفقرة 7.3)", "(section 7.3)" in French as well. After
  restructuring, search the script for references and check each one.
- **Use a placeholder address**: the real production URL if you know it, otherwise
  `https://<app>.example.local`. Never `localhost`.
- **No internals** in a user manual (tables, classes, HTTP codes). The exception is an admin who
  needs a fact to act on, such as "the export is a UTF-8 CSV that opens correctly in Excel".
- **Use fictional people** in screenshots and examples, with names and organisations plausible for the app's real
  audience. No real persons. Follow the user's own naming conventions for stakeholders (check memory/CLAUDE.md).
- **Keep sentences short and Latin fragments short in RTL text.** A long Latin phrase inside Arabic wraps
  awkwardly.
- **Don't nest markup**: `**`x`**` prints literal backticks. Pick one.

## 4. Language conventions

Produce each language natively, not as a word-for-word translation. Keep the **same outline, section
numbers, figure order and screenshot names** in every language, so cross-references and the shot list stay
aligned and the versions can be compared.

### Arabic (`DocBuilder.for_lang("ar")`)
- Modern Standard Arabic. Imperative for instructions: «اضغط»، «اختر»، «أدخل»، «افتح».
- Use the app's own spelling of role names and terms (e.g. if the UI says «مسئول», write «مسئول»), and
  keep one term per concept throughout.
- `[[label]]` renders as bold «label». Latin words, numbers, dates, paths and `code` are isolated as
  left-to-right runs automatically. Check the zoomed render anyway (review-checklist.md).
- Dates as the UI displays them (usually `2026-09-30`); Western digits if the UI uses them.
- Section references: «(الفقرة 7.3)», «(الفصل 9)». Figures: «الشكل 12». Tables: «جدول».
- Cover labels: الجهة، الوثيقة، الإصدار، التاريخ، الفئة المستهدفة. Fictional-data note: «جميع الأسماء والبيانات
  الظاهرة في صور هذا الدليل بيانات افتراضية أُعدّت لأغراض التوضيح فقط.»

### English (`for_lang("en")`)
- "Select" for buttons and menu items. Use "click" only where a mouse action is the point. Use "enter" for typing.
- Sentence-case headings. Match the app's spelling (British or American) and set `lang="en-US"` if it's American.
- Cover labels: Organisation, Document, Version, Date, Audience.

### French (`for_lang("fr")`)
- Address the reader as "vous", with the imperative: « Cliquez sur », « Sélectionnez », « Saisissez ».
- `[[label]]` renders as « label » with non-breaking spaces. Put a non-breaking space (` `) before
  `: ; ? !` and inside « » that you type yourself.
- Sentence-case headings. Section references: « (section 7.3) », « (chapitre 9) ». Tables: « Tableau ».
- Cover labels: Organisation, Document, Version, Date, Public visé. Note: « Tous les noms et données visibles dans les
  captures d'écran sont fictifs et ont été créés à titre d'illustration. »

## 5. Updating an existing manual

1. Find the source: `docs/manual-src/` (or wherever the last report said). If only the .docx exists,
   rebuild its outline from the document (`python-docx` paragraphs with Heading styles) into a new build
   script, then continue.
2. Find what changed since the manual's date: `git log --since=<date> --stat`, plus the diff of
   views/templates, routes/controllers, models, migrations and localization files. List each user-visible
   change: new screen, new field, changed rule, removed option, renamed label.
3. Re-run the demo instance from the **current** code and re-verify every changed behaviour.
4. Retake **all** screenshots, not just the changed ones. Unrelated screens drift too (labels, counts, styling).
   Add new shots for new features.
5. Edit the affected sections, the FAQ and the cross-references. Bump the cover version (1.0 → 1.1) and the date.
6. Build, finalize, review, deliver. In the report, list what changed in the manual, section by section.
