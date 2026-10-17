#!/usr/bin/env python3
"""Extract a tender document to text plus page images.

Both outputs matter. Text is greppable; page images are the only reliable way to read
tables and architecture drawings, which are exactly where mandatory hardware and
software lists live. Right-to-left scripts in particular extract badly -- reversed,
with broken glyph joins -- while the rendered page is perfectly legible.

    python extract_tender.py tender.pdf --outdir /tmp/tender
    python extract_tender.py tender.pdf --outdir /tmp/tender --pages 15-18 --dpi 140

Produces:
    /tmp/tender/text.txt        line-numbered plain text
    /tmp/tender/pages/p-NN.png  one image per page

Then read the images for any page containing a table or a figure.
"""

from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path


def pdf_text(src: Path, out: Path) -> None:
    if shutil.which('pdftotext'):
        subprocess.run(['pdftotext', '-layout', str(src), str(out)], check=True)
        return
    try:
        import pypdf
    except ImportError:
        sys.exit('need pdftotext (poppler-utils) or pypdf')
    reader = pypdf.PdfReader(str(src))
    out.write_text('\n'.join(p.extract_text() or '' for p in reader.pages),
                   encoding='utf-8')


def pdf_pages(src: Path, outdir: Path, dpi: int, first: int | None, last: int | None) -> int:
    outdir.mkdir(parents=True, exist_ok=True)
    if not shutil.which('pdftoppm'):
        print('pdftoppm not available -- skipping page images', file=sys.stderr)
        return 0
    cmd = ['pdftoppm', '-r', str(dpi), '-png']
    if first:
        cmd += ['-f', str(first)]
    if last:
        cmd += ['-l', str(last)]
    cmd += [str(src), str(outdir / 'p')]
    subprocess.run(cmd, check=True)
    return len(list(outdir.glob('p-*.png')))


def docx_text(src: Path, out: Path) -> None:
    with zipfile.ZipFile(src) as z:
        xml = z.read('word/document.xml').decode('utf-8')
    lines = []
    for para in re.split(r'</w:p>', xml):
        t = ''.join(re.findall(r'<w:t(?: [^>]*)?>(.*?)</w:t>', para, re.S))
        t = t.replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>')
        if t.strip():
            lines.append(t.strip())
    out.write_text('\n'.join(lines), encoding='utf-8')


def docx_pages(src: Path, outdir: Path, dpi: int) -> int:
    """Render a DOCX by way of PDF, so tables can be read as pictures too."""
    if not shutil.which('soffice'):
        return 0
    tmp = outdir.parent / '_pdf'
    tmp.mkdir(parents=True, exist_ok=True)
    subprocess.run(['soffice', '--headless', '--norestore', '--convert-to', 'pdf',
                    '--outdir', str(tmp), str(src)],
                   check=True, capture_output=True, timeout=600)
    pdf = tmp / (src.stem + '.pdf')
    return pdf_pages(pdf, outdir, dpi, None, None) if pdf.exists() else 0


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('source')
    ap.add_argument('--outdir', default='/tmp/tender')
    ap.add_argument('--dpi', type=int, default=110,
                    help='page image resolution; raise for dense tables')
    ap.add_argument('--pages', help='page range, e.g. 15-18 (PDF only)')
    args = ap.parse_args()

    src = Path(args.source)
    outdir = Path(args.outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    text = outdir / 'text.txt'
    pages = outdir / 'pages'

    first = last = None
    if args.pages:
        parts = args.pages.split('-')
        first = int(parts[0])
        last = int(parts[-1])

    if src.suffix.lower() == '.pdf':
        pdf_text(src, text)
        n = pdf_pages(src, pages, args.dpi, first, last)
    elif src.suffix.lower() in ('.docx', '.doc'):
        docx_text(src, text)
        n = docx_pages(src, pages, args.dpi)
    else:
        sys.exit(f'unsupported file type: {src.suffix}')

    body = text.read_text(encoding='utf-8')
    print(f'text  : {text}  ({len(body.splitlines())} lines)')
    print(f'pages : {pages}  ({n} images)')
    print('\nRead the page images for any page with a table or a diagram -- '
          'extracted text is unreliable there, and that is where the mandatory '
          'hardware and software lists usually are.')


if __name__ == '__main__':
    main()
