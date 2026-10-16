"""Look at the built manual the way a reader will, before handing it over.

    py review.py pages manual.pdf [--out review/] [--rtl]      render every page + contact sheets of 24 pages
    py review.py find manual.pdf "Admin Panel" "/Admin"        which pages contain each text
    py review.py zoom manual.pdf 8 [--y 380 470] [--out z.png]  one page (or a horizontal band) at 3x
    py review.py shots shots/ [--out shots_sheet.png]          sizes of all screenshots + a labelled contact sheet

Read the sheets first for layout problems (half-empty pages, oversized figures, headings stranded at the
bottom of a page), then zoom into the spots that need a closer look (mixed Arabic/Latin lines, tables, code).
"""
import argparse
import glob
import os
import sys

from PIL import Image, ImageDraw

try:
    import pymupdf
except ImportError:  # older PyMuPDF
    import fitz as pymupdf


def pages(pdf, out, rtl=False, zoom=1.1, per_sheet=24, cols=8):
    os.makedirs(out, exist_ok=True)
    d = pymupdf.open(pdf)
    files = []
    for i, p in enumerate(d):
        f = os.path.join(out, f"p{i + 1:02d}.png")
        p.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom)).save(f)
        files.append(f)
    sheets = []
    for k in range(0, len(files), per_sheet):
        ims = [Image.open(f).convert("RGB") for f in files[k:k + per_sheet]]
        w, h = ims[0].size
        s = 0.28
        tw, th = int(w * s), int(h * s)
        rows = (len(ims) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * (tw + 8), rows * (th + 22)), (120, 120, 120))
        dr = ImageDraw.Draw(sheet)
        for j, im in enumerate(ims):
            c = (cols - 1 - j % cols) if rtl else j % cols   # RTL documents read right to left
            x, y = c * (tw + 8), (j // cols) * (th + 22)
            sheet.paste(im.resize((tw, th)), (x, y + 18))
            dr.text((x + 4, y + 3), f"p{k + j + 1}", fill="white")
        f = os.path.join(out, f"sheet{k // per_sheet + 1}.png")
        sheet.save(f)
        sheets.append(f)
    print(f"{len(files)} pages -> {out}")
    for s in sheets:
        print("sheet:", s)


def find(pdf, texts):
    d = pymupdf.open(pdf)
    for t in texts:
        hits = [i + 1 for i, p in enumerate(d) if t in p.get_text()]
        print(f"{t!r}: {hits}")


def zoom(pdf, page, y=None, out=None, factor=3):
    d = pymupdf.open(pdf)
    p = d[page - 1]
    clip = pymupdf.Rect(p.rect.x0, y[0], p.rect.x1, y[1]) if y else None
    out = out or os.path.splitext(pdf)[0] + f"_p{page}{'_' + str(y[0]) if y else ''}.png"
    p.get_pixmap(matrix=pymupdf.Matrix(factor, factor), clip=clip).save(out)
    print(out, "(page height", round(p.rect.height), "pt)")


def shots(folder, out=None, tw=520, cols=3):
    files = sorted(f for f in glob.glob(os.path.join(folder, "*.png")) if not os.path.basename(f).startswith("_"))
    for f in files:
        with Image.open(f) as im:
            print(f"{os.path.basename(f):45s} {im.width}x{im.height}  {os.path.getsize(f) // 1024} KB")
    if not files:
        return
    thumbs = []
    for f in files:
        im = Image.open(f).convert("RGB")
        thumbs.append((os.path.basename(f)[:-4], im.resize((tw, max(1, int(im.height * tw / im.width))))))
    rows = [thumbs[i:i + cols] for i in range(0, len(thumbs), cols)]
    H = sum(min(900, max(t.height for _, t in row)) + 30 for row in rows)
    S = Image.new("RGB", (cols * (tw + 16), H), "white")
    dr = ImageDraw.Draw(S)
    y = 0
    for row in rows:
        x = 0
        for name, t in row:
            dr.text((x + 4, y + 4), name, fill=(200, 0, 0))
            S.paste(t.crop((0, 0, t.width, min(900, t.height))), (x, y + 22))
            x += tw + 16
        y += min(900, max(t.height for _, t in row)) + 30
    out = out or os.path.join(folder, "_sheet.png")
    S.save(out)
    print("sheet:", out)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("pages"); a.add_argument("pdf"); a.add_argument("--out"); a.add_argument("--rtl", action="store_true")
    a = sub.add_parser("find"); a.add_argument("pdf"); a.add_argument("texts", nargs="+")
    a = sub.add_parser("zoom"); a.add_argument("pdf"); a.add_argument("page", type=int)
    a.add_argument("--y", type=float, nargs=2); a.add_argument("--out")
    a = sub.add_parser("shots"); a.add_argument("folder"); a.add_argument("--out")
    args = ap.parse_args()
    if args.cmd == "pages":
        pages(args.pdf, args.out or os.path.splitext(args.pdf)[0] + "_review", rtl=args.rtl)
    elif args.cmd == "find":
        find(args.pdf, args.texts)
    elif args.cmd == "zoom":
        zoom(args.pdf, args.page, args.y, args.out)
    else:
        shots(args.folder, args.out)


if __name__ == "__main__":
    main()
