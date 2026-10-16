#!/usr/bin/env python3
"""Surgical DOCX editing.

Editing a .docx the user already has beats regenerating it: their styles, headers,
numbering and layout survive. This module unpacks the archive, edits word/document.xml
directly, and repacks.

The problem it solves: Word splits a single sentence across multiple <w:r> runs at
unpredictable points, so a plain search-and-replace that works on one paragraph fails
silently on the next. merge_runs() joins adjacent runs that share formatting, which
makes most replacements work. When one still fails, dump the raw XML around the target
before concluding the text is absent -- it is usually split by a page-break marker or a
language switch.

Typical use:

    from docx_surgery import Docx
    d = Docx.open('offer.docx', workdir='/tmp/work')
    d.merge_runs()
    d.replace('old wording', 'new wording')
    d.set_row_cells('HW-01', ['1,683,555', '5,050,666'])   # last N cells of that row
    d.clone_row_after('Total', [['New line', '92,000']])
    d.replace_image('image1.png', '/tmp/new_diagram.png')
    d.save('offer_v2.docx')
"""

from __future__ import annotations

import re
import shutil
import subprocess
import zipfile
from pathlib import Path

TXT = re.compile(r'(<w:t(?: [^>]*)?>)(.*?)(</w:t>)', re.S)
RUN = re.compile(r'<w:r>(<w:rPr>.*?</w:rPr>)?(.*?)</w:r>', re.S)


def esc(s: str) -> str:
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


class Docx:
    def __init__(self, root: Path, source: Path):
        self.root = Path(root)
        self.source = Path(source)
        self.doc = self.root / 'word' / 'document.xml'
        self.xml = self.doc.read_text(encoding='utf-8')

    # ---------------------------------------------------------------- lifecycle
    @classmethod
    def open(cls, path: str | Path, workdir: str | Path) -> 'Docx':
        root = Path(workdir)
        if root.exists():
            shutil.rmtree(root)
        root.mkdir(parents=True)
        with zipfile.ZipFile(path) as z:
            z.extractall(root)
        return cls(root, Path(path))

    def save(self, out_path: str | Path) -> Path:
        """Write document.xml back, validate it, and repack preserving entry set."""
        self.doc.write_text(self.xml, encoding='utf-8')
        self.validate()
        out_path = Path(out_path)
        if out_path.exists():
            out_path.unlink()
        with zipfile.ZipFile(out_path, 'w', zipfile.ZIP_DEFLATED) as z:
            for f in sorted(self.root.rglob('*')):
                if f.is_file():
                    z.write(f, f.relative_to(self.root).as_posix())
        self._check_entries(out_path)
        return out_path

    def validate(self) -> None:
        """Fail loudly on malformed XML rather than producing a file Word refuses."""
        try:
            from lxml import etree
            etree.parse(str(self.doc))
        except ImportError:
            import xml.etree.ElementTree as ET
            ET.parse(str(self.doc))

    def _check_entries(self, out_path: Path) -> None:
        """Guard against dropping parts Word needs. Directory entries are ignored --
        the original may carry them and a rebuilt archive normally does not."""
        def files(p):
            return {n for n in zipfile.ZipFile(p).namelist() if not n.endswith('/')}
        missing = files(self.source) - files(out_path)
        if missing:
            raise RuntimeError(f'lost archive entries: {sorted(missing)}')

    # ------------------------------------------------------------------- text
    _SIMPLE_RUN = re.compile(
        r'<w:r>(<w:rPr>.*?</w:rPr>)?<w:t(?: [^>]*)?>(.*?)</w:t></w:r>', re.S)

    def merge_runs(self) -> None:
        """Join adjacent runs with identical formatting so replacements match.

        Single left-to-right pass. A repeated global regex substitution is the obvious
        implementation and is quadratic -- on a document of any size it appears to hang.
        """
        parts, pos = [], 0
        pending_rpr, pending_text = None, []

        def flush():
            if pending_text:
                rpr = pending_rpr or ''
                parts.append(f'<w:r>{rpr}<w:t xml:space="preserve">'
                             f'{"".join(pending_text)}</w:t></w:r>')

        for m in self._SIMPLE_RUN.finditer(self.xml):
            gap = self.xml[pos:m.start()]
            rpr, text = m.group(1) or '', m.group(2)
            if pending_text and gap == '' and rpr == pending_rpr:
                pending_text.append(text)          # contiguous, same formatting
            else:
                flush()
                parts.append(gap)
                pending_rpr, pending_text = rpr, [text]
            pos = m.end()
        flush()
        parts.append(self.xml[pos:])
        self.xml = ''.join(parts)

    def text(self) -> str:
        """Readable paragraph-per-line dump, for reading and grepping."""
        lines = []
        for para in re.split(r'</w:p>', self.xml):
            t = ''.join(re.findall(r'<w:t(?: [^>]*)?>(.*?)</w:t>', para, re.S))
            t = (t.replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>'))
            if t.strip():
                lines.append(t.strip())
        return '\n'.join(lines)

    def replace(self, old: str, new: str, count: int = 1, required: bool = True) -> bool:
        o, n = esc(old), esc(new)
        if o not in self.xml:
            if required:
                raise AssertionError(f'not found: {old[:90]}')
            return False
        self.xml = self.xml.replace(o, n, count)
        return True

    def context(self, needle: str, width: int = 500) -> str:
        """Raw XML around a string -- use when a replacement unexpectedly fails."""
        i = self.xml.index(esc(needle))
        return self.xml[max(0, i - width // 4): i + width]

    # ------------------------------------------------------------------ tables
    def _row_bounds(self, anchor: str, nth: int = 1) -> tuple[int, int]:
        """Bounds of the <w:tr> whose cell text is exactly `anchor`."""
        needle = '>' + esc(anchor) + '<'
        i, pos = -1, 0
        for _ in range(nth):
            i = self.xml.index(needle, pos)
            pos = i + 1
        return self.xml.rindex('<w:tr', 0, i), self.xml.index('</w:tr>', i) + len('</w:tr>')

    def set_row_cells(self, anchor: str, values: list[str], nth: int = 1) -> None:
        """Set the LAST len(values) text nodes of the row containing `anchor`.

        Anchoring on the row's own label and writing from the right is what makes this
        robust: it does not care how many description cells precede the numbers.
        """
        a, b = self._row_bounds(anchor, nth)
        row = self.xml[a:b]
        matches = list(TXT.finditer(row))
        if len(matches) < len(values):
            raise ValueError(f'row {anchor!r} has {len(matches)} text nodes, '
                             f'cannot set {len(values)}')
        targets = matches[len(matches) - len(values):]
        out, pos = '', 0
        for m, v in zip(targets, values):
            out += row[pos:m.start(2)] + esc(v)
            pos = m.end(2)
        self.xml = self.xml[:a] + out + row[pos:] + self.xml[b:]

    def clone_row_after(self, anchor: str, rows: list[list[str]], nth: int = 1) -> None:
        """Clone the anchor row once per entry, filling text nodes left to right."""
        a, b = self._row_bounds(anchor, nth)
        tpl = self.xml[a:b]
        block = ''
        for vals in rows:
            res, pos, i = '', 0, 0
            for m in TXT.finditer(tpl):
                res += tpl[pos:m.start(2)] + (esc(vals[i]) if i < len(vals) else '')
                pos = m.end(2)
                i += 1
            block += res + tpl[pos:]
        self.xml = self.xml[:b] + block + self.xml[b:]

    def row_text(self, anchor: str, nth: int = 1) -> list[str]:
        """Cell texts of a row -- use to inspect structure before editing."""
        a, b = self._row_bounds(anchor, nth)
        return re.findall(r'<w:t(?: [^>]*)?>(.*?)</w:t>', self.xml[a:b], re.S)

    # ------------------------------------------------------- reshaping a table
    #
    # Changing a table's shape is where DOCX editing usually goes wrong, because the
    # column count lives in two places: <w:tblGrid> describes the columns, and every row
    # carries one <w:tc> per column. Word renders cells the grid does not describe, so
    # removing a gridCol alone leaves the old cell on the page. Both have to move.

    def _table_bounds(self, anchor: str) -> tuple[int, int]:
        i = self.xml.index('>' + esc(anchor) + '<')
        return (self.xml.rindex('<w:tbl>', 0, i),
                self.xml.index('</w:tbl>', i) + len('</w:tbl>'))

    def table_grid(self, anchor: str) -> list[int]:
        """Column widths in twips -- read this before reshaping anything."""
        ts, te = self._table_bounds(anchor)
        grid = re.search(r'<w:tblGrid>.*?</w:tblGrid>', self.xml[ts:te], re.S).group(0)
        return [int(w) for w in re.findall(r'<w:gridCol w:w="(\d+)"', grid)]

    def table_text(self, anchor: str) -> list[list[str]]:
        """Every row's cell texts -- the fastest way to see what you are editing."""
        ts, te = self._table_bounds(anchor)
        out = []
        for r in re.findall(r'<w:tr\b.*?</w:tr>', self.xml[ts:te], re.S):
            out.append([''.join(re.findall(r'<w:t(?: [^>]*)?>(.*?)</w:t>', c, re.S))
                        for c in re.findall(r'<w:tc>.*?</w:tc>', r, re.S)])
        return out

    @staticmethod
    def _keep_whole(row_head: str) -> str:
        """cantSplit: a priced or specified line broken across a page reads as truncated."""
        if '<w:cantSplit/>' in row_head:
            return row_head
        if '<w:trPr>' in row_head:
            return row_head.replace('<w:trPr>', '<w:trPr><w:cantSplit/>', 1)
        return row_head + '<w:trPr><w:cantSplit/></w:trPr>'

    def _write_table(self, ts: int, te: int, rows_xml: str, widths: list[int]) -> None:
        tbl = self.xml[ts:te]
        props = tbl[len('<w:tbl>'):tbl.index('<w:tr')]
        grid = ('<w:tblGrid>' + ''.join(f'<w:gridCol w:w="{w}"/>' for w in widths)
                + '</w:tblGrid>')
        props = re.sub(r'<w:tblGrid>.*?</w:tblGrid>', grid, props, flags=re.S)
        self.xml = self.xml[:ts] + '<w:tbl>' + props + rows_xml + '</w:tbl>' + self.xml[te:]

    def keep_columns(self, anchor: str, ncols: int, widths: list[int],
                     drop_last_row: bool = False, cant_split: bool = True) -> None:
        """Keep the first `ncols` cells of every row and re-lay the grid.

        This is how a priced table becomes an unpriced one: value columns sit at the
        end, so keeping the leading columns drops them. Use drop_last_row when the
        table's final row was a totals row with nothing left to total.
        """
        ts, te = self._table_bounds(anchor)
        rows = re.findall(r'<w:tr\b.*?</w:tr>', self.xml[ts:te], re.S)
        if drop_last_row:
            rows = rows[:-1]
        out = ''
        for r in rows:
            cells = re.findall(r'<w:tc>.*?</w:tc>', r, re.S)
            if len(cells) < ncols:
                raise ValueError(f'{anchor}: a row has {len(cells)} cells, need {ncols}')
            head = r[:r.index('<w:tc>')]
            if cant_split:
                head = self._keep_whole(head)
            kept = ''.join(re.sub(r'<w:tcW w:w="\d+"', f'<w:tcW w:w="{w}"', c, count=1)
                           for c, w in zip(cells[:ncols], widths))
            out += head + kept + '</w:tr>'
        self._write_table(ts, te, out, widths)

    def rebuild_table(self, anchor: str, header: list[str], rows: list[list[str]],
                      widths: list[int], cant_split: bool = True,
                      font_half_points: int | None = None) -> None:
        """Replace a table's contents with new rows, keeping its look.

        New cells are cloned from the table's OWN header and data cells, so fonts,
        shading, cell margins and RTL settings survive -- building a <w:tc> from scratch
        is what makes a rebuilt table look foreign in the document.

        font_half_points shrinks this table alone (Word sizes in half-points: 24 = 12pt,
        18 = 9pt). A table that gained columns usually needs it; decide from the rendered
        PDF rather than guessing, since a header wrapping mid-word is the visible symptom.
        """
        ts, te = self._table_bounds(anchor)
        tbl = self.xml[ts:te]
        src = re.findall(r'<w:tr\b.*?</w:tr>', tbl, re.S)
        if len(src) < 2:
            raise ValueError(f'{anchor}: need a header row and at least one data row to '
                             'clone cell formatting from')
        head_tc = re.search(r'<w:tc>.*?</w:tc>', src[0], re.S).group(0)
        data_tc = re.search(r'<w:tc>.*?</w:tc>', src[1], re.S).group(0)
        m = re.search(r'<w:trPr>.*?</w:trPr>', src[0], re.S)
        head_pr = m.group(0) if m else ''

        def cell(tpl: str, width: int, text: str) -> str:
            c = re.sub(r'<w:tcW w:w="\d+"', f'<w:tcW w:w="{width}"', tpl, count=1)
            runs = re.findall(r'<w:r>.*?</w:r>', c, re.S)
            keep = re.sub(r'(<w:t(?: [^>]*)?>).*?(</w:t>)',
                          lambda mo: mo.group(1) + esc(text) + mo.group(2),
                          runs[0], count=1, flags=re.S)
            body = re.sub(r'<w:r>.*?</w:r>', '', c, flags=re.S)
            return body.replace('</w:p>', keep + '</w:p>', 1)

        def row(tpl: str, values: list[str], trpr: str) -> str:
            return ('<w:tr>' + trpr
                    + ''.join(cell(tpl, w, v) for v, w in zip(values, widths))
                    + '</w:tr>')

        keep = '<w:trPr><w:cantSplit/></w:trPr>' if cant_split else ''
        body = row(head_tc, header, self._keep_whole(head_pr) if cant_split else head_pr)
        for values in rows:
            body += row(data_tc, values, keep)
        if font_half_points:
            body = re.sub(r'<w:sz w:val="\d+"/>', f'<w:sz w:val="{font_half_points}"/>',
                          body)
            body = re.sub(r'<w:szCs w:val="\d+"/>', f'<w:szCs w:val="{font_half_points}"/>',
                          body)
        self._write_table(ts, te, body, widths)

    def label_headers(self, mapping: dict[str, str]) -> int:
        """Rewrite header-row labels across every table -- e.g. bilingual column names.

        Only each table's first row is touched, so a word that also appears in the body
        is left alone. Returns the number of tables changed.
        """
        hits = 0

        def patch(mo):
            nonlocal hits
            tbl = mo.group(0)
            first = re.search(r'<w:tr\b.*?</w:tr>', tbl, re.S)
            if not first:
                return tbl
            row = first.group(0)
            new = row
            for old, label in mapping.items():
                new = new.replace('>' + esc(old) + '<', '>' + esc(label) + '<')
            if new != row:
                hits += 1
            return tbl[:first.start()] + new + tbl[first.end():]

        self.xml = re.sub(r'<w:tbl>.*?</w:tbl>', patch, self.xml, flags=re.S)
        return hits

    # ------------------------------------------- paragraphs and the contents page
    def _para_bounds(self, pos: int) -> tuple[int, int]:
        """A paragraph opens as <w:p> or <w:p ...>; take whichever is nearer."""
        start = max(self.xml.rfind('<w:p>', 0, pos), self.xml.rfind('<w:p ', 0, pos))
        return start, self.xml.index('</w:p>', pos) + len('</w:p>')

    def set_paragraph_text(self, needle: str, text: str) -> None:
        """Replace a whole paragraph's text, keeping its first run's formatting.

        Use this instead of chained replacements when a paragraph is being rewritten
        wholesale -- it does not care how Word split the old sentence into runs.
        """
        a, b = self._para_bounds(self.xml.index(esc(needle)))
        para = self.xml[a:b]
        runs = re.findall(r'<w:r>.*?</w:r>', para, re.S)
        if not runs:
            raise ValueError(f'paragraph at {needle!r} has no runs')
        keep = re.sub(r'(<w:t(?: [^>]*)?>).*?(</w:t>)',
                      lambda mo: mo.group(1) + esc(text) + mo.group(2),
                      runs[0], count=1, flags=re.S)
        para = re.sub(r'<w:r>.*?</w:r>', '', para, flags=re.S)
        self.xml = self.xml[:a] + para.replace('</w:p>', keep + '</w:p>', 1) + self.xml[b:]

    def paragraph_after_table(self, anchor: str) -> str:
        """Text of the note paragraph following the table containing `anchor`."""
        _, te = self._table_bounds(anchor)
        p = re.search(r'<w:p\b.*?</w:p>', self.xml[te:], re.S).group(0)
        return ''.join(re.findall(r'<w:t(?: [^>]*)?>(.*?)</w:t>', p, re.S))

    def drop_paragraph(self, needle: str) -> None:
        """Delete the paragraph containing `needle` -- e.g. a contents entry whose
        heading no longer exists."""
        a, b = self._para_bounds(self.xml.index(esc(needle)))
        self.xml = self.xml[:a] + self.xml[b:]

    def refresh_toc(self) -> int:
        """Mark field results stale so Word rebuilds page numbers when the file opens.

        The table of contents is cached text plus cached page numbers and it does not
        update itself: after moving sections, every page number in it is a lie until a
        reader presses F9. This makes Word do it for them. Renamed or deleted headings
        still need their cached entry text fixed or dropped by hand.
        """
        def mark(m):
            tag = m.group(0)
            if 'w:dirty="true"' in tag:
                return tag
            # drop any existing w:dirty first: two of the same attribute is malformed XML
            tag = re.sub(r'\s+w:dirty="[^"]*"', '', tag)
            return tag[:-2].rstrip() + ' w:dirty="true"/>'

        before = self.xml
        self.xml = re.sub(r'<w:fldChar\b[^>]*w:fldCharType="begin"[^>]*/>', mark, self.xml)
        return len(re.findall(r'w:dirty="true"', self.xml)) - \
            len(re.findall(r'w:dirty="true"', before))

    # ----------------------------------------------------------------- images
    def replace_image(self, media_name: str, new_png: str | Path) -> None:
        """Swap an embedded image in place, keeping its relationship and sizing.

        Match the new image's aspect ratio to the old one first (see image_extent)
        so nothing needs repositioning.
        """
        target = self.root / 'word' / 'media' / media_name
        if not target.exists():
            raise FileNotFoundError(target)
        shutil.copy(new_png, target)

    def image_extents(self) -> list[tuple[int, int]]:
        """EMU width/height of each inline drawing, in document order."""
        return [(int(a), int(b)) for a, b in
                re.findall(r'<wp:extent cx="(\d+)" cy="(\d+)"', self.xml)]

    # ---------------------------------------------------------------- helpers
    def add_paragraph_after(self, anchor: str, text: str, bold: bool = False,
                            size: int = 22, rtl: bool = False, align: str = 'both') -> None:
        """Insert a paragraph after the one containing `anchor`."""
        i = self.xml.index(esc(anchor))
        end = self.xml.index('</w:p>', i) + len('</w:p>')
        b = '<w:b/><w:bCs/>' if bold else ''
        d = '<w:rtl/>' if rtl else ''
        bidi = '<w:bidi/>' if rtl else ''
        p = (f'<w:p><w:pPr>{bidi}<w:jc w:val="{align}"/>'
             f'<w:rPr>{d}{b}<w:sz w:val="{size}"/><w:szCs w:val="{size}"/></w:rPr></w:pPr>'
             f'<w:r><w:rPr>{d}{b}<w:sz w:val="{size}"/><w:szCs w:val="{size}"/></w:rPr>'
             f'<w:t xml:space="preserve">{esc(text)}</w:t></w:r></w:p>')
        self.xml = self.xml[:end] + p + self.xml[end:]


def to_pdf(docx_path: str | Path, outdir: str | Path) -> Path:
    """Render to PDF via LibreOffice, so the result can be looked at."""
    outdir = Path(outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    subprocess.run(['soffice', '--headless', '--norestore', '--convert-to', 'pdf',
                    '--outdir', str(outdir), str(docx_path)],
                   check=True, capture_output=True, timeout=600)
    return outdir / (Path(docx_path).stem + '.pdf')


if __name__ == '__main__':
    import sys
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(0)
    d = Docx.open(sys.argv[1], workdir='/tmp/_docx_dump')
    print(d.text())
