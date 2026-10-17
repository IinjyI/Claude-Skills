"""Finish a manual built with docxlib: let Word fill in the table of contents and page numbers, save, and
export a PDF for review.

    py finalize.py manual.docx            # updates fields, saves, writes manual.pdf next to it
    py finalize.py manual.docx --no-pdf

python-docx can only write field codes; Word computes the TOC entries and page numbers. Without Word
(no pywin32, or not on Windows) the script falls back to LibreOffice for the review PDF, but the TOC
stays a placeholder until someone opens the file in Word and presses F9 (or right-click > Update Field).
"""
import argparse
import os
import shutil
import subprocess
import sys


def finalize(docx_path, pdf_path=None):
    """Update the TOC and every field in Word, save, optionally export a PDF. Returns the page count."""
    import pythoncom
    import win32com.client

    pythoncom.CoInitialize()
    word = win32com.client.DispatchEx("Word.Application")
    word.Visible = False
    word.DisplayAlerts = 0
    try:
        doc = word.Documents.Open(os.path.abspath(docx_path), ReadOnly=False, AddToRecentFiles=False)
        for i in range(1, doc.TablesOfContents.Count + 1):
            doc.TablesOfContents(i).Update()
        doc.Fields.Update()
        # Updating the TOC can move pages, so refresh its page numbers once more.
        for i in range(1, doc.TablesOfContents.Count + 1):
            doc.TablesOfContents(i).UpdatePageNumbers()
        doc.Save()
        if pdf_path:
            doc.ExportAsFixedFormat(os.path.abspath(pdf_path), 17)  # 17 = wdExportFormatPDF
        pages = doc.ComputeStatistics(2)  # 2 = wdStatisticPages
        doc.Close(False)
        return pages
    finally:
        word.Quit()


def libreoffice_pdf(docx_path, pdf_path):
    """Fallback PDF for review when Word is unavailable. The TOC is NOT updated by this route."""
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        for guess in (r"C:\Program Files\LibreOffice\program\soffice.exe",
                      r"C:\Program Files (x86)\LibreOffice\program\soffice.exe"):
            if os.path.exists(guess):
                soffice = guess
                break
    if not soffice:
        return False
    out_dir = os.path.dirname(os.path.abspath(pdf_path))
    subprocess.run([soffice, "--headless", "--convert-to", "pdf", "--outdir", out_dir, os.path.abspath(docx_path)],
                   check=True, capture_output=True)
    produced = os.path.join(out_dir, os.path.splitext(os.path.basename(docx_path))[0] + ".pdf")
    if os.path.abspath(produced) != os.path.abspath(pdf_path):
        shutil.move(produced, pdf_path)
    return True


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("docx")
    ap.add_argument("--pdf", help="PDF path (default: next to the .docx)")
    ap.add_argument("--no-pdf", action="store_true")
    a = ap.parse_args()
    pdf = None if a.no_pdf else (a.pdf or os.path.splitext(a.docx)[0] + ".pdf")
    try:
        pages = finalize(a.docx, pdf)
        print(f"pages: {pages}")
        if pdf:
            print(f"pdf: {pdf}")
    except Exception as e:  # Word missing, COM error, file locked by an open Word window...
        print(f"!! Word could not finalize the document: {e!r}")
        print("   If the file is open in Word, close it and run again.")
        if pdf and libreoffice_pdf(a.docx, pdf):
            print(f"   Review PDF written with LibreOffice (table of contents not updated): {pdf}")
        print("   Open the .docx in Word and press Ctrl+A, F9 to fill in the table of contents.")
        sys.exit(1)


if __name__ == "__main__":
    main()
