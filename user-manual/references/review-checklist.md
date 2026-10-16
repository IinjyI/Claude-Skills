# Review checklist and known pitfalls

Look at the rendered pages yourself before reporting. A manual that builds without errors can still have a
stranded heading, a reversed path or a placeholder table of contents.

```
py lib/review.py pages out/X.pdf [--rtl]       # p01.png ... and sheet1.png, sheet2.png ...
py lib/review.py find out/X.pdf "missing screenshot" "Update Field" "localhost"
py lib/review.py zoom out/X.pdf 8 --y 380 470   # a band of page 8 at 3x
```

## Checklist

**Whole document (contact sheets)**
- [ ] The table of contents shows entries and page numbers, not the "Update Field" placeholder.
- [ ] No `[... missing screenshot ...]` placeholders (`find` for "missing screenshot").
- [ ] No half-empty pages from unnecessary `page_break=True` or oversized figures. Lower `max_h_cm` or
      drop the break.
- [ ] No heading alone at the bottom of a page (headings keep with the next paragraph, but a heading
      followed by a tall figure can still strand).
- [ ] Page count and file size are sensible. More than about 10 MB usually means full-page shots at a higher scale.

**Screenshots**
- [ ] The UI is in the manual's language, uses fictional data, and has no developer artefacts (debug
      toolbars, stack traces, "localhost", test names like "asdf").
- [ ] Marker numbers match the table rows below the figure, are in reading order, and don't cover the label
      they point to.
- [ ] Each figure shows what the text around it describes: the state after the step, the actual error message.
- [ ] Every screenshot was retaken from the current build (dates and labels are consistent across figures).

**Text**
- [ ] UI labels match the screenshots exactly.
- [ ] Cross-references ("section 7.3") point to the right sections after any restructuring.
- [ ] Numbers (limits, durations, sizes) match the code and what you observed.
- [ ] The cover version and date are updated, and the fictional-data note is present.

**RTL (Arabic). Zoom into every line that mixes Arabic with Latin, digits or code**
- [ ] Paths and routes keep their punctuation on the correct side: `/Admin`, not `Admin/`.
- [ ] Dates and version numbers aren't reversed (`2026-09-30`, not `30-09-2026` built from reversed parts).
- [ ] Latin phrases don't break awkwardly across lines. If one does, shorten it or move it to the end
      of the sentence.
- [ ] Table columns run right to left, and code columns (`ltr_cols`) stay left to right.

## Known pitfalls and their fixes

| Symptom | Cause | Fix |
|---------|-------|-----|
| `/Admin` renders as `Admin/` in Arabic | A leading neutral character takes the paragraph's RTL direction | Already handled for `code` (docxlib wraps it in LRM marks). In plain text, put such strings in backticks. |
| Dates or "Base URL" reversed in Arabic | Digits/Latin inside an RTL run | Handled by docxlib's LTR islands. If something slips through, put it in backticks. |
| Literal backticks or asterisks in the output | Nested markup, e.g. `` **`x`** `` | Don't nest markup. Use one or the other. |
| The table of contents says "Right-click and choose Update Field" | finalize.py wasn't run, or Word failed | Run finalize.py. If the .docx is open in Word, close it first (COM can't save a file that's open). Without Word: open the file and press Ctrl+A, F9. |
| finalize.py fails with a COM error | Word isn't installed, a hidden dialog is open, or the file is locked | Close Word (check Task Manager for a stray WINWORD.EXE you started), then re-run. The LibreOffice fallback gives a review PDF without the TOC. |
| Screenshots show old labels or behaviour | The demo instance was built before the latest code changes | Rebuild/publish from the current code, restart the instance, retake all shots. |
| Rebuild fails: file in use / DLL locked | Your earlier demo instance is still running | Stop that background task first. Never kill processes you didn't start. |
| `page.goto` waits forever | The app keeps a websocket open, so `networkidle` never arrives | `go(page, path, wait="load", settle_ms=2500)` or `wait_for_selector`. |
| Charts captured half-drawn | Chart animation | `page.wait_for_timeout(2500)` before the shot. |
| `sqlcmd` seeding fails with QUOTED_IDENTIFIER (Msg 1934) | `sqlcmd` defaults it to OFF, and filtered indexes need it ON | `sqlcmd -I -b -f 65001 ...` |
| Arabic seed text arrives as `?` | Script read in the ANSI code page | `sqlcmd -f 65001`, and `N'...'` literals. |
| .docx is 10+ MB | Huge PNGs | docxlib compresses automatically; also avoid `scale=2` and full-page shots where a crop works. |
| The source scripts vanished between sessions | They lived in the session scratchpad, which gets cleaned | Keep everything under `docs/manual-src/` in the project (SKILL.md, step 1). |
