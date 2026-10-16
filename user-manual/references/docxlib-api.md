# docxlib API

`scripts/docxlib.py` builds the .docx: A4, 2.1 cm side margins, so the content width is **16.8 cm**
(`b.content_width_cm`). The page numbers and the table of contents are Word fields, which `finalize.py` fills in.

## Create

```python
b = DocBuilder.for_lang("ar")                     # or "en", "fr"
b = DocBuilder.for_lang("en", primary="0B5394", accent="F1C232", lang="en-US", font="Calibri")
```

| Preset | rtl | font | Figure / Table words | Page footer | TOC title | `[[label]]` renders as |
|--------|-----|------|----------------------|-------------|-----------|------------------------|
| `ar` | yes | Dubai 11 pt | الشكل / جدول | صفحة n من N | المحتويات | bold «label» |
| `en` | no | Segoe UI 10.5 pt | Figure / Table | Page n of N | Contents | bold label |
| `fr` | no | Segoe UI 10.5 pt | Figure / Tableau | Page n sur N | Table des matières | bold « label » |

Any constructor argument can be overridden: `font`, `cs_font` (the font for Arabic script), `base_size`,
`lang`, `fig_word`, `table_word`, `page_fmt`, `toc_title`, `ui_quotes`, `primary` (headings, table headers,
step badges, labels) and `accent` (rules under headings and the header).

## Inline markup (in every text argument)

| Markup | Result |
|--------|--------|
| `**text**` | bold |
| `` `text` `` | code style (monospace, shaded); always left-to-right, even inside Arabic |
| `[[Label]]` | a UI label: bold, primary colour, with the language's quotes |
| `{{text\|https://url}}` | hyperlink |

Markup does not nest. In Arabic text, Latin words, numbers, dates and paths are split into left-to-right runs
automatically. Put anything punctuation-heavy (`/Admin`, `C:\path`, `a=b`) in backticks.

## Blocks

| Call | Notes |
|------|-------|
| `b.header_footer(text)` | Header text with an accent rule, and the footer "Page n of N" in the document's language. Not shown on the cover. |
| `b.cover(logo, title, subtitle, [(key, value), ...], note=None)` | `logo` may be None. Follow it with `b.page_break()` then `b.toc()`. |
| `b.toc(title=None, levels="1-3")` | Field from Heading 1 to 3. Shows a placeholder until finalize.py runs. |
| `b.h1(text, page_break=False)` / `h2` / `h3` | Number the headings yourself ("3.2 Adding a user"). Use `page_break=True` only for the first chapter and the end-user guide. Page breaks everywhere leave half-empty pages. |
| `b.p(text, align=None, size=None, color=None, bold=False, italic=False, before=None, after=None, keep_next=False, ltr=False)` | Paragraph. `align="center"`/`"justify"`. `ltr=True` forces a left-to-right paragraph in an RTL document. |
| `b.bullets([text, ...])` | Bulleted list. |
| `b.steps([text or [line1, line2], ...])` | Numbered procedure with badges. A list item puts a second line under the same number. |
| `b.table(headers, rows, widths_cm, size=9.5, header_fill=None, zebra="F7F9FC", ltr_cols=())` | Widths should add up to 16.8. A cell can be a list of lines. `ltr_cols=(0,)` keeps a code/identifier column left-to-right in RTL. Rows don't split across pages; the header repeats. |
| `b.callout(kind, title, body)` | `kind`: note / tip / warning / danger. `body` is a string or a list of paragraphs. |
| `b.code(text, size=8)` | Monospace block. Keep lines under about 95 characters at 8 pt. |
| `b.figure(path, caption, max_w_cm=None, max_h_cm=18.0, border=True)` | Picture with a hairline border and an auto-numbered caption. Images are downscaled and compressed automatically (256-colour PNG for UI, JPEG for photos) into a `_doc/` cache beside the image. A missing file becomes a red placeholder, listed when saving, so drafts build before the shots exist. Use `max_h_cm` (8–15) to keep short screens from filling a page. |
| `b.page_break()` | Explicit break. |
| `b.save(path, title=, subject=, author=, keywords=)` | Writes the .docx and the document properties. |

Usual figure heights: login or small dialogs 8–9 cm; one table or form section 11–14 cm; full-page overview
10 cm (wide, so the width limits it anyway); tall forms up to 17–19 cm.

## After saving

```
py lib/finalize.py out/<App>_User-Manual_AR.docx      # Word: TOC + page numbers, then PDF
py lib/review.py pages out/<App>_User-Manual_AR.pdf --rtl
```
