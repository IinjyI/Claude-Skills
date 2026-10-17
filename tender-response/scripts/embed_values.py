#!/usr/bin/env python3
"""Embed computed results into a formula workbook without disturbing its styling.

openpyxl writes formulas with no usable cached value. Excel then shows 0 or blank in
every computed cell until it recalculates -- and in Protected View, which is how most
recipients first open a file that arrived by email or download, Excel does not
calculate at all. LibreOffice always recalculates, so this defect is invisible to any
check that goes through LibreOffice and is the first thing the recipient sees.

Round-tripping the whole file through LibreOffice would embed values, but it also
rewrites number formats and column widths, so the delivered workbook stops looking like
the one that was designed.

This does the safe version: compute the values with LibreOffice, then inject them back
into the ORIGINAL file as cached <v> values beside the untouched formulas. Styling is
untouched, Excel shows real numbers immediately, and the formulas stay live.

    python embed_values.py Cost_Model.xlsx

Verify with openpyxl.load_workbook(path, data_only=True): it reads cached values only,
so whatever it returns is exactly what Excel will display before any recalculation.
"""

from __future__ import annotations

import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

# One <c> element, whether it is self-closing or has children.
CELL = re.compile(r'<c\b[^>]*?/>|<c\b[^>]*?>.*?</c>', re.S)
REF = re.compile(r'\br="([A-Z]+\d+)"')


def computed_values(src: Path) -> dict[str, dict[str, object]]:
    """{sheet title: {coordinate: value}} after a real calculation."""
    if not shutil.which('soffice'):
        sys.exit('LibreOffice (soffice) is required to compute the values')
    try:
        import openpyxl
    except ImportError:
        sys.exit('openpyxl is required')
    tmp = Path(tempfile.mkdtemp(prefix='embed_'))
    shutil.copy(src, tmp / src.name)
    subprocess.run(['soffice', '--headless', '--norestore', '--convert-to', 'xlsx',
                    '--outdir', str(tmp / 'out'), str(tmp / src.name)],
                   check=True, capture_output=True, timeout=900)
    wb = openpyxl.load_workbook(tmp / 'out' / src.name, data_only=True)
    return {ws.title: {c.coordinate: c.value
                       for row in ws.iter_rows() for c in row if c.value is not None}
            for ws in wb.worksheets}


def sheet_titles_by_part(path: Path) -> dict[str, str]:
    """Map each xl/worksheets/sheetN.xml part to its sheet title.

    Resolved through workbook.xml and its rels rather than openpyxl's ws.path, which
    reports 'sheetNone.xml' for a workbook openpyxl itself wrote.
    """
    z = zipfile.ZipFile(path)
    book = z.read('xl/workbook.xml').decode('utf-8')
    rels = z.read('xl/_rels/workbook.xml.rels').decode('utf-8')
    z.close()

    # Attribute order inside <Relationship .../> is not guaranteed, so read each
    # element and pull Id and Target out of it independently.
    target: dict[str, str] = {}
    for m in re.finditer(r'<Relationship\b[^>]*/?>', rels):
        el = m.group(0)
        rid = re.search(r'\bId="([^"]+)"', el)
        tgt = re.search(r'\bTarget="([^"]+)"', el)
        if rid and tgt:
            target[rid.group(1)] = tgt.group(1)

    out: dict[str, str] = {}
    for m in re.finditer(r'<sheet\b[^>]*>', book):
        tag = m.group(0)
        name = re.search(r'name="([^"]*)"', tag)
        rid = re.search(r'r:id="([^"]+)"', tag)
        if not (name and rid):
            continue
        t = target.get(rid.group(1), '').lstrip('/')
        part = t if t.startswith('xl/') else 'xl/' + t
        out[part] = (name.group(1).replace('&amp;', '&')
                     .replace('&lt;', '<').replace('&gt;', '>'))
    return out


def inject(path: Path) -> tuple[int, int]:
    values = computed_values(path)
    titles = sheet_titles_by_part(path)

    zf = zipfile.ZipFile(path)
    items = [(i, zf.read(i.filename)) for i in zf.infolist()]
    zf.close()

    filled = missing = 0
    tmp = path.with_suffix(path.suffix + '.tmp')
    with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as z:
        for info, data in items:
            name = info.filename
            if name in titles:
                vals = values.get(titles[name], {})

                def patch(mo):
                    nonlocal filled, missing
                    chunk = mo.group(0)
                    if '<f' not in chunk:
                        return chunk
                    m = REF.search(chunk)
                    if not m:
                        return chunk
                    chunk = re.sub(r'<v>.*?</v>', '', chunk, flags=re.S)
                    v = vals.get(m.group(1))
                    if v is None:
                        missing += 1
                        return chunk
                    if isinstance(v, bool):
                        cached, ttype = ('1' if v else '0'), 'b'
                    elif isinstance(v, (int, float)):
                        cached, ttype = f'{v:.10g}', ''
                    else:
                        cached, ttype = escape(str(v)), 'str'
                    if ttype:
                        chunk = re.sub(r'<c\b', f'<c t="{ttype}"', chunk, count=1)
                    filled += 1
                    return chunk.replace('</f>', f'</f><v>{cached}</v>', 1)

                data = CELL.sub(patch, data.decode('utf-8')).encode('utf-8')
            elif name == 'xl/workbook.xml':
                t = data.decode('utf-8')
                if 'fullCalcOnLoad' not in t:
                    t = t.replace('<calcPr ', '<calcPr fullCalcOnLoad="1" ')
                data = t.encode('utf-8')
            z.writestr(info, data)
    shutil.move(str(tmp), str(path))
    return filled, missing


def main() -> None:
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(1)
    p = Path(sys.argv[1])
    filled, missing = inject(p)
    print(f'{p}: embedded {filled} cached values '
          f'({missing} formula cells produced no result)')


if __name__ == '__main__':
    main()
