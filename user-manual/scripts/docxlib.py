"""A small python-docx layer for building illustrated user manuals in Arabic, English or French.

Handles the parts python-docx leaves out: right-to-left Arabic (bidi paragraphs, rtl runs,
complex-script fonts/sizes, bidiVisual tables, left-to-right "islands" for Latin text, numbers and
code inside Arabic), schema-ordered XML inserts, numbered step blocks, callouts, code blocks,
captioned screenshots with a hairline border, fields (PAGE/NUMPAGES/TOC) and a cover page.

Typical use:
    b = DocBuilder.for_lang("ar", primary="133355", accent="DAA520")
    b.header_footer("User manual - <app name>")
    b.cover(logo_png, "User manual", "<app name>", [("Version", "1.0")])
    b.toc()
    b.h1("1. Introduction", page_break=True); b.p("Text with [[UI label]], **bold** and `code`.")
    b.save("manual.docx")
Then run finalize.py to fill in the table of contents and page numbers in Word.
"""
import copy
import os
import re

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Emu, Pt, RGBColor
from PIL import Image

AR_RANGE = "\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff"
ARABIC = re.compile(r"[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]")
LATIN = re.compile(r"[A-Za-z]")

NAVY = "133355"
GOLD = "DAA520"
INK = "1F2933"
GRAY = "5F6B7A"
RULE = "D5DCE4"
CODE_BG = "F4F6F9"

CALLOUTS = {
    "note": ("2F6FB5", "EAF2FB"),
    "tip": ("2E7D32", "EAF6EC"),
    "warning": ("C77700", "FFF4E0"),
    "danger": ("C62828", "FDECEC"),
}

NBSP = " "

# Per-language defaults. Override any of them through DocBuilder.for_lang(code, **overrides).
LANGS = {
    "ar": dict(rtl=True, font="Dubai", cs_font="Dubai", base_size=11, lang="ar-EG", bidi_lang="ar-EG",
               fig_word="الشكل", table_word="جدول", page_fmt=("صفحة ", " من "), toc_title="المحتويات",
               ui_quotes=("«", "»"),
               toc_placeholder="(انقر بزر الماوس الأيمن واختر «تحديث الحقل» لإنشاء جدول المحتويات.)"),
    "en": dict(rtl=False, font="Segoe UI", cs_font="Dubai", base_size=10.5, lang="en-GB", bidi_lang="ar-EG",
               fig_word="Figure", table_word="Table", page_fmt=("Page ", " of "), toc_title="Contents",
               ui_quotes=("", ""),
               toc_placeholder="(Right-click and choose Update Field to build the table of contents.)"),
    "fr": dict(rtl=False, font="Segoe UI", cs_font="Dubai", base_size=10.5, lang="fr-FR", bidi_lang="ar-EG",
               fig_word="Figure", table_word="Tableau", page_fmt=("Page ", " sur "), toc_title="Table des matières",
               ui_quotes=("«" + NBSP, NBSP + "»"),
               toc_placeholder="(Cliquez avec le bouton droit et choisissez « Mettre à jour les champs ».)"),
}

# Schema orders (ECMA-376) for the elements this module inserts.
PPR_ORDER = ["pStyle", "keepNext", "keepLines", "pageBreakBefore", "framePr", "widowControl", "numPr",
             "suppressLineNumbers", "pBdr", "shd", "tabs", "suppressAutoHyphens", "kinsoku", "wordWrap",
             "overflowPunct", "topLinePunct", "autoSpaceDE", "autoSpaceDN", "bidi", "adjustRightInd",
             "snapToGrid", "spacing", "ind", "contextualSpacing", "mirrorIndents", "suppressOverlap", "jc",
             "textDirection", "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle", "rPr",
             "sectPr", "pPrChange"]
RPR_ORDER = ["rStyle", "rFonts", "b", "bCs", "i", "iCs", "caps", "smallCaps", "strike", "dstrike", "outline",
             "shadow", "emboss", "imprint", "noProof", "snapToGrid", "vanish", "webHidden", "color", "spacing",
             "w", "kern", "position", "sz", "szCs", "highlight", "u", "effect", "bdr", "shd", "fitText",
             "vertAlign", "rtl", "cs", "em", "lang", "eastAsianLayout", "specVanish", "oMath"]
TBLPR_ORDER = ["tblStyle", "tblpPr", "tblOverlap", "bidiVisual", "tblStyleRowBandSize", "tblStyleColBandSize",
               "tblW", "jc", "tblCellSpacing", "tblInd", "tblBorders", "shd", "tblLayout", "tblCellMar", "tblLook",
               "tblCaption", "tblDescription"]
TCPR_ORDER = ["cnfStyle", "tcW", "gridSpan", "hMerge", "vMerge", "tcBorders", "shd", "noWrap", "tcMar",
              "textDirection", "tcFitText", "vAlign", "hideMark"]
TRPR_ORDER = ["cnfStyle", "divId", "gridBefore", "gridAfter", "wBefore", "wAfter", "cantSplit", "trHeight",
              "tblHeader", "tblCellSpacing", "jc", "hidden"]
SECTPR_ORDER = ["headerReference", "footerReference", "footnotePr", "endnotePr", "type", "pgSz", "pgMar",
                "paperSrc", "pgBorders", "lnNumType", "pgNumType", "cols", "formProt", "vAlign", "noEndnote",
                "titlePg", "textDirection", "bidi", "rtlGutter", "docGrid", "printerSettings"]


def put(parent, tag, order, **attrs):
    """Get-or-create child `w:tag` of `parent`, inserted in schema order; set w:* attributes."""
    child = parent.find(qn("w:" + tag))
    if child is None:
        child = OxmlElement("w:" + tag)
        idx = order.index(tag)
        later = {qn("w:" + t) for t in order[idx + 1:]}
        for i, existing in enumerate(parent):
            if existing.tag in later:
                parent.insert(i, child)
                break
        else:
            parent.append(child)
    for k, v in attrs.items():
        child.set(qn("w:" + k), str(v))
    return child


def remove(parent, tag):
    for el in parent.findall(qn("w:" + tag)):
        parent.remove(el)


def rpr_fonts(rpr, font=None, cs=None, size=None, bold=None, italic=None, color=None, rtl=None, lang=None,
              bidi_lang=None, shade=None):
    if font or cs:
        rf = put(rpr, "rFonts", RPR_ORDER)
        for a in ("asciiTheme", "hAnsiTheme", "eastAsiaTheme", "cstheme"):
            if rf.get(qn("w:" + a)) is not None:
                del rf.attrib[qn("w:" + a)]
        if font:
            rf.set(qn("w:ascii"), font); rf.set(qn("w:hAnsi"), font); rf.set(qn("w:eastAsia"), font)
        if cs:
            rf.set(qn("w:cs"), cs)
    if bold is not None:
        put(rpr, "b", RPR_ORDER).set(qn("w:val"), "1" if bold else "0")
        put(rpr, "bCs", RPR_ORDER).set(qn("w:val"), "1" if bold else "0")
    if italic is not None:
        put(rpr, "i", RPR_ORDER).set(qn("w:val"), "1" if italic else "0")
        put(rpr, "iCs", RPR_ORDER).set(qn("w:val"), "1" if italic else "0")
    if color:
        put(rpr, "color", RPR_ORDER, val=color)
        c = rpr.find(qn("w:color"))
        for a in ("themeColor", "themeShade", "themeTint"):
            if c.get(qn("w:" + a)) is not None:
                del c.attrib[qn("w:" + a)]
    if size:
        half = str(int(round(size * 2)))
        put(rpr, "sz", RPR_ORDER, val=half)
        put(rpr, "szCs", RPR_ORDER, val=half)
    if shade:
        put(rpr, "shd", RPR_ORDER, val="clear", color="auto", fill=shade)
    if rtl is not None:
        if rtl:
            put(rpr, "rtl", RPR_ORDER)
        else:
            remove(rpr, "rtl")
    if lang or bidi_lang:
        el = put(rpr, "lang", RPR_ORDER)
        if lang:
            el.set(qn("w:val"), lang)
        if bidi_lang:
            el.set(qn("w:bidi"), bidi_lang)


def set_bidi(paragraph, on=True):
    ppr = paragraph._p.get_or_add_pPr()
    put(ppr, "bidi", PPR_ORDER, val="1" if on else "0")


class DocBuilder:
    def __init__(self, rtl, font, cs_font, code_font="Consolas", base_size=10.5, lang="en-US", bidi_lang="ar-EG",
                 fig_word="Figure", table_word="Table", page_fmt=("Page ", " of "), toc_title="Contents",
                 ui_quotes=None, toc_placeholder="(Right-click and choose Update Field to build the table of contents.)",
                 primary=NAVY, accent=GOLD):
        self.doc = Document()
        self.rtl = rtl
        self.font, self.cs_font, self.code_font = font, cs_font, code_font
        self.base = base_size
        self.lang, self.bidi_lang = lang, bidi_lang
        self.fig_word, self.table_word = fig_word, table_word
        self.page_fmt, self.toc_title, self.toc_placeholder = page_fmt, toc_title, toc_placeholder
        self.ui_quotes = ui_quotes if ui_quotes is not None else (("«", "»") if rtl else ("", ""))
        self.primary, self.accent = primary, accent
        self.fig_no = 0
        self.missing = []          # screenshots referenced by figure() that do not exist yet
        self._page()
        self._styles()

    @classmethod
    def for_lang(cls, code, **overrides):
        """Builder preset for "ar", "en" or "fr"; keyword arguments override the preset (fonts, colours...)."""
        if code not in LANGS:
            raise ValueError(f"unknown language {code!r}; expected one of {sorted(LANGS)}")
        return cls(**{**LANGS[code], **overrides})

    # ------------------------------------------------------------------ setup
    def _page(self):
        s = self.doc.sections[0]
        s.page_width, s.page_height = Cm(21.0), Cm(29.7)
        s.top_margin, s.bottom_margin = Cm(2.3), Cm(2.0)
        s.left_margin = s.right_margin = Cm(2.1)
        s.header_distance, s.footer_distance = Cm(1.0), Cm(1.0)
        s.different_first_page_header_footer = True
        if self.rtl:
            put(s._sectPr, "bidi", SECTPR_ORDER)
        self.content_width_cm = 21.0 - 4.2

    def _style_fonts(self, style, size, bold=None, color=None, italic=None):
        rpr = style.element.get_or_add_rPr()
        rpr_fonts(rpr, font=self.font, cs=self.cs_font, size=size, bold=bold, color=color, italic=italic)

    def _styles(self):
        st = self.doc.styles
        normal = st["Normal"]
        self._style_fonts(normal, self.base, color=INK)
        rpr_fonts(normal.element.get_or_add_rPr(), lang=self.lang, bidi_lang=self.bidi_lang)
        pf = normal.paragraph_format
        pf.space_after = Pt(6)
        pf.line_spacing = 1.18
        if self.rtl:
            put(normal.element.get_or_add_pPr(), "bidi", PPR_ORDER)

        heads = {"Heading 1": (19, self.primary, 18, 8), "Heading 2": (14.5, self.primary, 14, 5),
                 "Heading 3": (12, self.primary, 10, 4)}
        for name, (size, color, before, after) in heads.items():
            s = st[name]
            self._style_fonts(s, size, bold=True, color=color, italic=False)
            s.paragraph_format.space_before = Pt(before)
            s.paragraph_format.space_after = Pt(after)
            s.paragraph_format.keep_with_next = True
            s.paragraph_format.line_spacing = 1.1
            if self.rtl:
                put(s.element.get_or_add_pPr(), "bidi", PPR_ORDER)
        # Gold rule under level-1 headings
        ppr = st["Heading 1"].element.get_or_add_pPr()
        bdr = put(ppr, "pBdr", PPR_ORDER)
        b = OxmlElement("w:bottom")
        for k, v in (("val", "single"), ("sz", "12"), ("space", "4"), ("color", self.accent)):
            b.set(qn("w:" + k), v)
        bdr.append(b)

        cap = st["Caption"]
        self._style_fonts(cap, 9, bold=False, color=GRAY, italic=True)
        cap.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cap.paragraph_format.space_before = Pt(3)
        cap.paragraph_format.space_after = Pt(12)

        lb = st["List Bullet"]
        lb.paragraph_format.space_after = Pt(3)

        title = st["Title"]
        self._style_fonts(title, 28, bold=True, color=self.primary)
        tppr = title.element.get_or_add_pPr()
        remove(tppr, "pBdr")
        if self.rtl:
            put(tppr, "bidi", PPR_ORDER)

    # ------------------------------------------------------------------ runs
    # A left-to-right "island" inside Arabic text: Latin words, numbers, dates, versions, paths.
    # Word lays out digits in rtl runs as Arabic numbers, so "2026-09-24" would render reversed and
    # "Base URL" would swap its words; isolating each island in a non-rtl run keeps them intact.
    ISLAND = re.compile(r"[.\-/\\_@#~+]*[A-Za-z0-9À-ÖØ-öø-ɏ](?:[^؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿«»،؛؟()\[\]\n]*[A-Za-z0-9À-ÖØ-öø-ɏ/\\_%*])?")
    # Only Arabic letters open or close an RTL span; « » inside it are fine, but « » around Latin text
    # (French UI labels) must stay left-to-right or Word mirrors them.
    ARABIC_SPAN = re.compile("[" + AR_RANGE + "](?:[" + AR_RANGE + "«» ]*[" + AR_RANGE + "])?")
    DIGIT_HYPHEN = re.compile(r"(?<=\d)-(?=\d)")

    def _segments(self, text):
        """Split text into (segment, is_rtl) pieces appropriate for the document direction."""
        if self.rtl:
            out, pos = [], 0
            for m in self.ISLAND.finditer(text):
                if m.start() > pos:
                    out.append((text[pos:m.start()], True))
                out.append((m.group(0), False))
                pos = m.end()
            if pos < len(text):
                out.append((text[pos:], True))
            return out
        out, pos = [], 0
        for m in self.ARABIC_SPAN.finditer(text):
            if m.start() > pos:
                out.append((text[pos:m.start()], False))
            out.append((m.group(0), True))
            pos = m.end()
        if pos < len(text):
            out.append((text[pos:], False))
        return out

    def _run(self, para, text, bold=False, italic=False, color=None, size=None, code=False, font=None):
        if code:
            run = para.add_run()
            # Left-to-right marks keep leading/trailing punctuation ("/Admin") on the right side in RTL text.
            self._put_text(run, "\u200e" + text + "\u200e" if self.rtl else text)
            rpr_fonts(run._r.get_or_add_rPr(), font=self.code_font, cs=self.code_font, size=(size or self.base) - 1,
                      color=color or "7A2E0E", shade=CODE_BG, rtl=False)
            return run
        run = None
        for seg, is_rtl in self._segments(text):
            run = para.add_run()
            self._put_text(run, seg)
            rpr = run._r.get_or_add_rPr()
            if font:
                rpr_fonts(rpr, font=font, cs=font)
            rpr_fonts(rpr, bold=bold if bold else None, italic=italic if italic else None, color=color, size=size,
                      rtl=True if is_rtl else None)
        return run

    def _put_text(self, run, text):
        """Set run text; a hyphen between digits becomes a non-breaking hyphen so Word never wraps a date
        or a code like 2026-10-11 / UNMO-26-03 across two lines (in RTL that also scrambles its order)."""
        parts = self.DIGIT_HYPHEN.split(text)
        run.text = parts[0]
        for part in parts[1:]:
            run._r.append(OxmlElement("w:noBreakHyphen"))
            t = OxmlElement("w:t")
            t.set(qn("xml:space"), "preserve")
            t.text = part
            run._r.append(t)

    TOKEN = re.compile(r"(\*\*.+?\*\*|`[^`]+`|\[\[.+?\]\]|\{\{.+?\|.+?\}\})")

    def runs(self, para, text, size=None, color=None, bold=False, italic=False):
        """Inline markup: **bold**, `code`, [[UI label]], {{link text|url}}."""
        for part in self.TOKEN.split(text):
            if not part:
                continue
            if part.startswith("**") and part.endswith("**"):
                self._run(para, part[2:-2], bold=True, italic=italic, color=color, size=size)
            elif part.startswith("`") and part.endswith("`"):
                self._run(para, part[1:-1], code=True, size=size)
            elif part.startswith("[[") and part.endswith("]]"):
                label = part[2:-2]
                q = self.ui_quotes
                self._run(para, q[0] + label + q[1], bold=True, color=self.primary, size=size, italic=italic)
            elif part.startswith("{{") and part.endswith("}}"):
                label, url = part[2:-2].split("|", 1)
                self.hyperlink(para, label, url, size=size)
            else:
                self._run(para, part, bold=bold, italic=italic, color=color, size=size)

    def hyperlink(self, para, text, url, size=None):
        r_id = para.part.relate_to(url, RT.HYPERLINK, is_external=True)
        h = OxmlElement("w:hyperlink")
        h.set(qn("r:id"), r_id)
        r = OxmlElement("w:r")
        rpr = OxmlElement("w:rPr")
        rpr_fonts(rpr, color="1F5FAE", size=size, rtl=bool(self.rtl and ARABIC.search(text)) or None)
        u = put(rpr, "u", RPR_ORDER, val="single")
        r.append(rpr)
        t = OxmlElement("w:t")
        t.text = text
        t.set(qn("xml:space"), "preserve")
        r.append(t)
        h.append(r)
        para._p.append(h)

    # ------------------------------------------------------------------ blocks
    def p(self, text="", style=None, align=None, size=None, color=None, bold=False, italic=False,
          before=None, after=None, keep_next=False, ltr=False):
        para = self.doc.add_paragraph(style=style)
        if ltr and self.rtl:
            set_bidi(para, False)
        if align:
            para.alignment = {"center": WD_ALIGN_PARAGRAPH.CENTER, "justify": WD_ALIGN_PARAGRAPH.JUSTIFY}[align]
        if before is not None:
            para.paragraph_format.space_before = Pt(before)
        if after is not None:
            para.paragraph_format.space_after = Pt(after)
        if keep_next:
            para.paragraph_format.keep_with_next = True
        if text:
            self.runs(para, text, size=size, color=color, bold=bold, italic=italic)
        return para

    def h1(self, text, page_break=False):
        para = self.doc.add_paragraph(style="Heading 1")
        if page_break:
            para.paragraph_format.page_break_before = True
        self.runs(para, text)
        return para

    def h2(self, text):
        para = self.doc.add_paragraph(style="Heading 2")
        self.runs(para, text)
        return para

    def h3(self, text):
        para = self.doc.add_paragraph(style="Heading 3")
        self.runs(para, text)
        return para

    def bullets(self, items, size=None):
        for it in items:
            para = self.doc.add_paragraph(style="List Bullet")
            if self.rtl:
                set_bidi(para, True)
            self.runs(para, it, size=size)

    def page_break(self):
        para = self.doc.add_paragraph()
        para.add_run().add_break(WD_BREAK.PAGE)

    # --- tables -----------------------------------------------------------
    def _table(self, nrows, ncols, widths_cm, borders=True, border_color=RULE, cell_mar=(70, 110)):
        t = self.doc.add_table(rows=nrows, cols=ncols)
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        tblPr = t._tbl.tblPr
        if self.rtl:
            put(tblPr, "bidiVisual", TBLPR_ORDER)
        total = sum(widths_cm)
        put(tblPr, "tblW", TBLPR_ORDER, w=str(int(total * 567)), type="dxa")
        put(tblPr, "tblLayout", TBLPR_ORDER, type="fixed")
        tb = put(tblPr, "tblBorders", TBLPR_ORDER)
        for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
            el = OxmlElement("w:" + side)
            if borders:
                el.set(qn("w:val"), "single"); el.set(qn("w:sz"), "4"); el.set(qn("w:color"), border_color)
            else:
                el.set(qn("w:val"), "nil")
            el.set(qn("w:space"), "0")
            tb.append(el)
        mar = put(tblPr, "tblCellMar", TBLPR_ORDER)
        for side, v in (("top", cell_mar[0]), ("bottom", cell_mar[0]), ("left", cell_mar[1]), ("right", cell_mar[1])):
            el = OxmlElement("w:" + side)
            el.set(qn("w:w"), str(v)); el.set(qn("w:type"), "dxa")
            mar.append(el)
        grid = t._tbl.tblGrid
        for i, gc in enumerate(grid.findall(qn("w:gridCol"))):
            gc.set(qn("w:w"), str(int(widths_cm[i] * 567)))
        for row in t.rows:
            put(row._tr.get_or_add_trPr(), "cantSplit", TRPR_ORDER)
            for i, cell in enumerate(row.cells):
                tcPr = cell._tc.get_or_add_tcPr()
                put(tcPr, "tcW", TCPR_ORDER, w=str(int(widths_cm[i] * 567)), type="dxa")
        return t

    @staticmethod
    def shade(cell, fill):
        put(cell._tc.get_or_add_tcPr(), "shd", TCPR_ORDER, val="clear", color="auto", fill=fill)

    @staticmethod
    def valign(cell, v="center"):
        put(cell._tc.get_or_add_tcPr(), "vAlign", TCPR_ORDER, val=v)

    def _cell_text(self, cell, text, size=None, bold=False, color=None, align=None, ltr=False):
        para = cell.paragraphs[0]
        para.paragraph_format.space_after = Pt(0)
        para.paragraph_format.line_spacing = 1.1
        if self.rtl:
            set_bidi(para, not ltr)
        if align == "center":
            para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        lines = text if isinstance(text, list) else [text]
        for i, line in enumerate(lines):
            if i > 0:
                para = cell.add_paragraph()
                para.paragraph_format.space_after = Pt(0)
                para.paragraph_format.space_before = Pt(2)
                if self.rtl:
                    set_bidi(para, not ltr)
                if line.startswith("• "):
                    pass
            self.runs(para, line, size=size, bold=bold, color=color)

    def table(self, headers, rows, widths_cm, size=9.5, header_fill=None, zebra="F7F9FC", ltr_cols=()):
        """Header row + body rows. widths_cm should add up to content_width_cm (16.8 on A4).
        A cell may be a list of lines; ltr_cols lists column indexes that stay left-to-right in RTL documents."""
        header_fill = header_fill or self.primary
        t = self._table(len(rows) + 1, len(headers), widths_cm)
        hdr = t.rows[0]
        put(hdr._tr.get_or_add_trPr(), "tblHeader", TRPR_ORDER)
        for i, h in enumerate(headers):
            c = hdr.cells[i]
            self.shade(c, header_fill)
            self.valign(c)
            self._cell_text(c, h, size=size, bold=True, color="FFFFFF")
        for r, row in enumerate(rows, start=1):
            for i, val in enumerate(row):
                c = t.rows[r].cells[i]
                if zebra and r % 2 == 0:
                    self.shade(c, zebra)
                self.valign(c, "top")
                self._cell_text(c, val, size=size, ltr=i in ltr_cols)
        self._after_block()
        return t

    def _after_block(self, space=6):
        para = self.doc.add_paragraph()
        para.paragraph_format.space_after = Pt(0)
        para.paragraph_format.space_before = Pt(0)
        para.paragraph_format.line_spacing = Pt(space)
        rpr = para._p.get_or_add_pPr()
        return para

    def callout(self, kind, title, body, size=None):
        accent, fill = CALLOUTS[kind]
        t = self._table(1, 2, [0.22, self.content_width_cm - 0.22], borders=False, cell_mar=(90, 140))
        bar, cell = t.rows[0].cells
        self.shade(bar, accent)
        self.shade(cell, fill)
        bar.paragraphs[0].paragraph_format.space_after = Pt(0)
        para = cell.paragraphs[0]
        para.paragraph_format.space_after = Pt(2)
        if self.rtl:
            set_bidi(para, True)
        if title:
            self.runs(para, title, bold=True, color=accent, size=size)
        items = body if isinstance(body, list) else [body]
        first = not title
        for item in items:
            if first:
                q = para; first = False
            else:
                q = cell.add_paragraph()
                q.paragraph_format.space_after = Pt(2)
                if self.rtl:
                    set_bidi(q, True)
            self.runs(q, item, size=size)
        self._after_block(8)
        return t

    def steps(self, items, size=None):
        """Numbered procedure: navy number badge + step text, one row per step."""
        t = self._table(len(items), 2, [0.95, self.content_width_cm - 0.95], borders=False, cell_mar=(55, 110))
        for i, item in enumerate(items):
            num, cell = t.rows[i].cells
            self.shade(num, self.primary)
            self.valign(num, "center")
            self.shade(cell, "F7F9FC" if i % 2 == 0 else "FFFFFF")
            self.valign(cell, "center")
            np_ = num.paragraphs[0]
            np_.alignment = WD_ALIGN_PARAGRAPH.CENTER
            np_.paragraph_format.space_after = Pt(0)
            r = np_.add_run(str(i + 1))
            rpr_fonts(r._r.get_or_add_rPr(), font="Segoe UI", cs="Segoe UI", bold=True, color="FFFFFF", size=11)
            lines = item if isinstance(item, list) else [item]
            for j, line in enumerate(lines):
                para = cell.paragraphs[0] if j == 0 else cell.add_paragraph()
                para.paragraph_format.space_after = Pt(1)
                para.paragraph_format.line_spacing = 1.12
                if self.rtl:
                    set_bidi(para, True)
                self.runs(para, line, size=size)
        # thin white separators between the rows
        tb = t._tbl.tblPr.find(qn("w:tblBorders"))
        ih = tb.find(qn("w:insideH"))
        ih.set(qn("w:val"), "single"); ih.set(qn("w:sz"), "12"); ih.set(qn("w:color"), "FFFFFF")
        self._after_block(8)
        return t

    def code(self, text, size=8):
        t = self._table(1, 1, [self.content_width_cm], border_color="D0D7DE", cell_mar=(90, 140))
        cell = t.rows[0].cells[0]
        self.shade(cell, CODE_BG)
        para = cell.paragraphs[0]
        para.paragraph_format.space_after = Pt(0)
        para.paragraph_format.line_spacing = 1.0
        if self.rtl:
            set_bidi(para, False)
        para.alignment = WD_ALIGN_PARAGRAPH.LEFT if not self.rtl else None
        lines = text.strip("\n").split("\n")
        for i, line in enumerate(lines):
            r = para.add_run()
            if i > 0:
                r.add_break()
            t_el = OxmlElement("w:t")
            t_el.text = line
            t_el.set(qn("xml:space"), "preserve")
            r._r.append(t_el)
            rpr_fonts(r._r.get_or_add_rPr(), font=self.code_font, cs=self.code_font, size=size, color="1F2933", rtl=False)
        self._after_block(8)
        return t

    # --- figures ------------------------------------------------------------
    def figure(self, path, caption, max_w_cm=None, max_h_cm=18.0, border=True):
        max_w_cm = max_w_cm or self.content_width_cm
        if not os.path.exists(path):
            # Draft mode: a red placeholder instead of a crash, listed again by save().
            self.missing.append(path)
            self.fig_no += 1
            self.p(f"[{self.fig_word} {self.fig_no}: missing screenshot {os.path.basename(path)}]",
                   align="center", color="C62828", bold=True)
            cap = self.doc.add_paragraph(style="Caption")
            if self.rtl:
                set_bidi(cap, True)
            self.runs(cap, f"{self.fig_word} {self.fig_no}: {caption}", italic=True)
            return self.fig_no
        path, (w, h) = self._compact_image(path)
        ratio = h / w
        width_cm = max_w_cm
        if width_cm * ratio > max_h_cm:
            width_cm = max_h_cm / ratio
        para = self.doc.add_paragraph()
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        para.paragraph_format.keep_with_next = True
        para.paragraph_format.space_before = Pt(4)
        para.paragraph_format.space_after = Pt(0)
        run = para.add_run()
        pic = run.add_picture(path, width=Cm(width_cm))
        if border:
            self._pic_border(run)
        self.fig_no += 1
        cap = self.doc.add_paragraph(style="Caption")
        if self.rtl:
            set_bidi(cap, True)
        self.runs(cap, f"{self.fig_word} {self.fig_no}: {caption}", italic=True)
        return self.fig_no

    @staticmethod
    def _compact_image(path, max_w=1700):
        """Downscale to ~250 dpi at full width; 256-colour PNG for UI shots, JPEG for photographic ones."""
        cache = os.path.join(os.path.dirname(path), "_doc")
        os.makedirs(cache, exist_ok=True)
        with Image.open(path) as src:
            im = src.convert("RGB")
        if im.width > max_w:
            im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
        sample = im.resize((min(400, im.width), max(1, round(im.height * min(400, im.width) / im.width))))
        photographic = len(set(sample.getdata())) > 12000
        stem = os.path.splitext(os.path.basename(path))[0]
        if photographic:
            out = os.path.join(cache, stem + ".jpg")
            im.save(out, "JPEG", quality=88, subsampling=0, optimize=True)
        else:
            out = os.path.join(cache, stem + ".png")
            im.quantize(256, method=Image.Quantize.MEDIANCUT).save(out, "PNG", optimize=True)
        return out, im.size

    @staticmethod
    def _pic_border(run):
        A = "http://schemas.openxmlformats.org/drawingml/2006/main"
        PIC = "http://schemas.openxmlformats.org/drawingml/2006/picture"
        spPr = run._r.find(".//{%s}spPr" % PIC)
        if spPr is None:
            return
        ln = spPr.makeelement("{%s}ln" % A, {"w": "9525"})
        fill = ln.makeelement("{%s}solidFill" % A, {})
        clr = fill.makeelement("{%s}srgbClr" % A, {"val": "B8C2CE"})
        fill.append(clr)
        ln.append(fill)
        spPr.append(ln)

    # --- fields / header / footer ----------------------------------------------
    @staticmethod
    def field(para, instr, placeholder="1", rpr_cb=None):
        def mk(tag, **attrs):
            el = OxmlElement(tag)
            for k, v in attrs.items():
                el.set(qn(k), v)
            return el
        runs = []
        for kind in ("begin", "instr", "separate", "text", "end"):
            r = OxmlElement("w:r")
            if rpr_cb:
                rpr = OxmlElement("w:rPr"); rpr_cb(rpr); r.append(rpr)
            if kind == "instr":
                it = OxmlElement("w:instrText"); it.set(qn("xml:space"), "preserve"); it.text = f" {instr} "
                r.append(it)
            elif kind == "text":
                t = OxmlElement("w:t"); t.text = placeholder; r.append(t)
            else:
                r.append(mk("w:fldChar", **{"w:fldCharType": kind}))
            para._p.append(r)
            runs.append(r)
        return runs

    def header_footer(self, header_text, page_fmt=None):
        page_fmt = page_fmt or self.page_fmt
        s = self.doc.sections[0]
        hp = s.header.paragraphs[0]
        if self.rtl:
            set_bidi(hp, True)
        self.runs(hp, header_text, size=8.5, color=GRAY)
        ppr = hp._p.get_or_add_pPr()
        bdr = put(ppr, "pBdr", PPR_ORDER)
        b = OxmlElement("w:bottom")
        for k, v in (("val", "single"), ("sz", "6"), ("space", "4"), ("color", self.accent)):
            b.set(qn("w:" + k), v)
        bdr.append(b)

        fp = s.footer.paragraphs[0]
        fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        if self.rtl:
            set_bidi(fp, True)
        style = lambda rpr: rpr_fonts(rpr, font=self.font, cs=self.cs_font, size=8.5, color=GRAY)
        self._run(fp, page_fmt[0], size=8.5, color=GRAY)
        self.field(fp, "PAGE", rpr_cb=style)
        self._run(fp, page_fmt[1], size=8.5, color=GRAY)
        self.field(fp, "NUMPAGES", rpr_cb=style)

    def toc(self, title=None, levels="1-3"):
        """Table-of-contents field. Word fills it in; run finalize.py (or press F9 in Word) after saving."""
        para = self.doc.add_paragraph()
        para.paragraph_format.space_after = Pt(10)
        self.runs(para, title or self.toc_title, size=18, bold=True, color=self.primary)
        tp = self.doc.add_paragraph()
        self.field(tp, f'TOC \\o "{levels}" \\h \\z \\u', placeholder=self.toc_placeholder)

    # --- cover ----------------------------------------------------------------
    def cover(self, logo, title, subtitle, meta, note=None):
        """Cover page: optional logo, title, subtitle, a key/value table (version, date, audience...) and a note."""
        para = self.doc.add_paragraph()
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        para.paragraph_format.space_before = Pt(30)
        if logo and os.path.exists(logo):
            para.add_run().add_picture(logo, width=Cm(4.6))
        tp = self.doc.add_paragraph(style="Title")
        tp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        tp.paragraph_format.space_before = Pt(26)
        tp.paragraph_format.space_after = Pt(6)
        self.runs(tp, title)
        sp = self.p(subtitle, align="center", size=15, color=GRAY, after=4)
        rule = self.doc.add_paragraph()
        rule.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = rule.add_run("━━━━━━━━━━")
        rpr_fonts(r._r.get_or_add_rPr(), color=self.accent, size=14)
        rule.paragraph_format.space_after = Pt(30)
        widths = [5.0, 9.0]
        t = self._table(len(meta), 2, widths, border_color="E1E6ED")
        for i, (k, v) in enumerate(meta):
            kc, vc = t.rows[i].cells
            self.shade(kc, "F1F4F8")
            self._cell_text(kc, k, size=10, bold=True, color=self.primary)
            self._cell_text(vc, v, size=10)
        if note:
            spacer = self.doc.add_paragraph(); spacer.paragraph_format.space_before = Pt(60)
            self.p(note, align="center", size=9, color=GRAY)

    def save(self, path, title=None, subject=None, author=None, keywords=None):
        cp = self.doc.core_properties
        if title: cp.title = title
        if subject: cp.subject = subject
        cp.author = author or ""
        cp.last_modified_by = author or ""
        if keywords: cp.keywords = keywords
        cp.comments = ""
        self.doc.save(path)
        if self.missing:
            print(f"!! {len(self.missing)} missing screenshot(s), shown as red placeholders:")
            for m in self.missing:
                print("   -", m)
