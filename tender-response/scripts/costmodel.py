#!/usr/bin/env python3
"""Scaffolding for a tender cost model workbook.

Every bid rebuilds the same spine: an assumptions sheet whose cells everything else
references, priced sheets keyed by the offer's own line codes, a services sheet costing
hours at a rate that lives in one place, and a summary that pulls from all of them. This
module is that spine, so a new model starts from conventions instead of from formatting.

    from costmodel import Model, EGP, USD2, PCT

    m = Model('Cost model V1 - Enterprise edition',
              'Prices the stack the RFI names. Prepared 3 March 2027.')
    A = m.assumptions([
        ('USD -> EGP exchange rate', 50.26, '#,##0.00', 'XE.com mid-market, 16 Aug 2026 - <url>'),
        ('Channel margin - hardware', 0.15, PCT, 'ESTIMATE - range 12%-25%. Replace with quotes.'),
        ('Implementation hourly rate (local currency)', 2500, '#,##0.00', 'Flat rate, all roles.'),
    ])
    h = m.sheet('Hardware', 'US list prices and shipping weights, both from vendor pages')
    m.header(h, 4, ['Code', 'Item', 'Specification priced', 'Qty', 'Unit USD', 'Line USD'])
    m.put(h, 5, 1, 'HW-01', align='center')
    ...
    m.put(h, 5, 6, '=D5*E5', fmt=USD2)                 # formula: black
    m.put(h, 5, 5, 28007.46, font=m.INPUT, fmt=USD2)   # typed input: blue
    m.save('Cost_Model.xlsx')                           # embeds cached values

Colour carries meaning, which is what lets someone audit the model without reading every
formula: blue is a number a human typed, black is calculated here, green comes from
another sheet, and a yellow fill marks an assumption that still needs validating.
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

FONT = 'Arial'
NAVY = '1F3864'
LIGHT = 'F2F5FA'
YELLOW = 'FFF2CC'

USD = '$#,##0;($#,##0);-'
USD2 = '$#,##0.00;($#,##0.00);-'
EGP = '#,##0;(#,##0);-'
KG = '#,##0.00;(#,##0.00);-'
PCT = '0.0%'

_thin = Side(style='thin', color='BFBFBF')
BOX = Border(left=_thin, right=_thin, top=_thin, bottom=_thin)


class Model:
    INPUT = Font(name=FONT, size=10, color='0000FF')     # a human typed this
    CALC = Font(name=FONT, size=10)                      # computed on this sheet
    LINK = Font(name=FONT, size=10, color='008000')      # pulled from another sheet
    BOLD = Font(name=FONT, size=10, bold=True)
    WARN = Font(name=FONT, size=10, bold=True, color='C00000')
    HEAD = Font(name=FONT, size=10, bold=True, color='FFFFFF')
    TITLE = Font(name=FONT, size=13, bold=True, color=NAVY)
    SUB = Font(name=FONT, size=10, italic=True, color='595959')

    def __init__(self, title: str, subtitle: str = '') -> None:
        self.wb = openpyxl.Workbook()
        self.a = self.wb.active
        self.a.title = 'Assumptions'
        self._title(self.a, title, subtitle)

    def _title(self, ws, title: str, subtitle: str) -> None:
        ws['A1'] = title
        ws['A1'].font = self.TITLE
        if subtitle:
            ws['A2'] = subtitle
            ws['A2'].font = self.SUB
            # Deliberately NOT wrapped: column A is narrow, and a wrapped subtitle in an
            # unmerged cell grows row 2 tall enough to push the whole sheet out of view.
            # It reads as an empty sheet, and people report it as one.

    # ------------------------------------------------------------------ sheets
    def sheet(self, name: str, subtitle: str = '', title: str | None = None):
        ws = self.wb.create_sheet(name)
        self._title(ws, title or name, subtitle)
        return ws

    def header(self, ws, row: int, labels: list[str]) -> None:
        for i, label in enumerate(labels, 1):
            c = ws.cell(row=row, column=i, value=label)
            c.font = self.HEAD
            c.fill = PatternFill('solid', fgColor=NAVY)
            c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
            c.border = BOX
        ws.freeze_panes = ws.cell(row=row + 1, column=1).coordinate

    def put(self, ws, row: int, col: int, value, font=None, fmt: str | None = None,
            fill: str | None = None, wrap: bool = False, align: str | None = None):
        c = ws.cell(row=row, column=col, value=value)
        c.font = font or self.CALC
        c.border = BOX
        if fmt:
            c.number_format = fmt
        if fill:
            c.fill = PatternFill('solid', fgColor=fill)
        c.alignment = Alignment(
            wrap_text=wrap, vertical='center',
            horizontal=align or ('right' if isinstance(value, (int, float)) else 'left'))
        return c

    def widths(self, ws, spec: dict[str, int]) -> None:
        for col, w in spec.items():
            ws.column_dimensions[col].width = w

    # ------------------------------------------------------------- assumptions
    def assumptions(self, rows: list[tuple], start: int = 6) -> dict[str, str]:
        """Write the assumptions table; return {label: absolute ref} for referencing.

        Everything downstream points at these cells instead of repeating a number, so
        re-rating the bid is one edit. Returned refs are absolute ('Assumptions!$B$7')
        and safe to paste straight into a formula string.
        """
        self.header(self.a, start, ['Assumption', 'Value', 'Basis / source'])
        refs: dict[str, str] = {}
        for i, (label, value, fmt, basis) in enumerate(rows):
            r = start + 1 + i
            self.put(self.a, r, 1, label, wrap=True)
            self.put(self.a, r, 2, value, font=self.INPUT, fmt=fmt, fill=YELLOW,
                     align='center')
            self.put(self.a, r, 3, basis, wrap=True)
            refs[label] = f'Assumptions!$B${r}'
        self.widths(self.a, {'A': 46, 'B': 60, 'C': 62})
        return refs

    def notes(self, rows: list[tuple[str, str]], start_after: int = 2) -> None:
        """Design decisions that must survive to the purchase order, on the same sheet
        as the numbers they justify."""
        r = self.a.max_row + start_after
        self.header(self.a, r, ['Configuration note', '', ''])
        for key, text in rows:
            r += 1
            self.put(self.a, r, 1, key, font=self.BOLD, wrap=True)
            c = self.a.cell(row=r, column=2, value=text)
            c.font = self.CALC
            c.border = BOX
            c.alignment = Alignment(wrap_text=True, vertical='top')
            self.a.merge_cells(start_row=r, start_column=2, end_row=r, end_column=3)
            self.a.cell(row=r, column=3).border = BOX
            self.a.row_dimensions[r].height = 58

    # ------------------------------------------------------------------- output
    def save(self, path: str | Path, embed: bool = True) -> Path:
        """Save, then embed cached values so Excel shows numbers in Protected View.

        Without this every computed cell reads 0 or blank until the recipient enables
        editing and recalculates -- and the first thing they see is a column of zeros.
        """
        path = Path(path)
        self.wb.save(path)
        if embed:
            script = Path(__file__).with_name('embed_values.py')
            r = subprocess.run([sys.executable, str(script), str(path)],
                               capture_output=True, text=True)
            print(r.stdout.strip() or r.stderr.strip())
        return path
