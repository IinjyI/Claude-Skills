#!/usr/bin/env python3
"""Recalculate an XLSX through LibreOffice and print the computed values.

openpyxl writes formulas but never evaluates them, so a model built with openpyxl has
no values until something calculates it. This converts through LibreOffice, which does,
then dumps what the formulas actually produce.

Use it to prove the model reconciles before quoting any figure in the offer.

    python recalc.py Cost_Model.xlsx
    python recalc.py Cost_Model.xlsx --sheet Summary --max-col 4
    python recalc.py Cost_Model.xlsx --find 101882741
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


def recalculate(src: Path) -> Path:
    """Round-trip through LibreOffice so formulas get evaluated."""
    if not shutil.which('soffice'):
        sys.exit('LibreOffice (soffice) is required to evaluate formulas')
    tmp = Path(tempfile.mkdtemp(prefix='recalc_'))
    staged = tmp / src.name
    shutil.copy(src, staged)
    subprocess.run(['soffice', '--headless', '--norestore', '--convert-to', 'xlsx',
                    '--outdir', str(tmp / 'out'), str(staged)],
                   check=True, capture_output=True, timeout=600)
    result = tmp / 'out' / src.name
    if not result.exists():
        sys.exit('conversion produced no output')
    return result


def fmt(v, width: int) -> str:
    if v is None:
        return ''
    if isinstance(v, float) and v == int(v):
        v = int(v)
    if isinstance(v, (int, float)):
        return f'{v:,.2f}'.rstrip('0').rstrip('.') if isinstance(v, float) else f'{v:,}'
    return str(v)[:width]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('workbook')
    ap.add_argument('--sheet', action='append',
                    help='sheet to dump; repeatable; default all')
    ap.add_argument('--max-col', type=int, default=6)
    ap.add_argument('--max-row', type=int, default=200)
    ap.add_argument('--width', type=int, default=60, help='truncate text cells')
    ap.add_argument('--find', help='report every cell whose value contains this')
    args = ap.parse_args()

    try:
        import openpyxl
    except ImportError:
        sys.exit('openpyxl is required')

    src = Path(args.workbook)
    wb = openpyxl.load_workbook(recalculate(src), data_only=True)
    sheets = args.sheet or wb.sheetnames

    hits = 0
    for name in sheets:
        if name not in wb.sheetnames:
            print(f'-- no sheet {name!r}; have {wb.sheetnames}', file=sys.stderr)
            continue
        ws = wb[name]
        print(f'\n===== {name} =====')
        for row in ws.iter_rows(min_row=1, max_row=min(ws.max_row, args.max_row),
                                max_col=args.max_col):
            cells = [fmt(c.value, args.width) for c in row]
            if not any(cells):
                continue
            line = ' | '.join(cells).rstrip(' |')
            if args.find:
                if args.find.replace(',', '') in line.replace(',', ''):
                    print(f'{row[0].row:>4}  {line}')
                    hits += 1
            else:
                print(f'{row[0].row:>4}  {line}')

    if args.find:
        print(f'\n{hits} cell(s) matching {args.find!r}')
        print('Cross-check this figure against every other document before delivery.')


if __name__ == '__main__':
    main()
