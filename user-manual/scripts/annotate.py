"""Draw the manual's numbered markers onto an existing image - for screenshots that do not come from a
browser page (desktop Python apps, terminal captures, photos of a device), where capture.mark() cannot run.

    py annotate.py in.png out.png marks.json
    py annotate.py in.png out.png '[{"box": [120, 80, 300, 44], "num": 1}, {"box": [120, 140, 300, 44], "num": 2, "side": "left"}]'

Each mark: box = [x, y, width, height] in image pixels; num (optional) = badge number;
side = right (default) | left | top | bottom; box_outline = false to draw only the badge.
The look matches capture.py (red #E53935 rounded box, white number in a red disc), so mixed manuals stay consistent.
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

RED = (229, 57, 53)


def _font(px):
    for name in ("segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"):
        for folder in (r"C:\Windows\Fonts", "/usr/share/fonts/truetype/dejavu", "/Library/Fonts"):
            path = os.path.join(folder, name)
            if os.path.exists(path):
                return ImageFont.truetype(path, px)
    return ImageFont.load_default()


def annotate(src, dst, marks, scale=None):
    """scale: marker size relative to a 1440 px wide capture; defaults to image width / 1440 * 1.5."""
    im = Image.open(src).convert("RGB")
    s = scale or max(1.0, im.width / 1440 * 1.5)
    d = ImageDraw.Draw(im)
    pad, size, stroke = round(4 * s), round(30 * s), max(2, round(3 * s))
    font = _font(round(size * 0.53))
    for m in marks:
        x, y, w, h = m["box"]
        if m.get("box_outline", True):
            d.rounded_rectangle([x - pad, y - pad, x + w + pad, y + h + pad], radius=round(10 * s), outline=RED, width=stroke)
        if m.get("num") is None:
            continue
        side = m.get("side", "right")
        if side == "right":
            cx, cy = x + w + pad, y - pad
        elif side == "left":
            cx, cy = x - pad, y - pad
        elif side == "top":
            cx, cy = x + w / 2, y - pad - size / 2 - 2
        else:
            cx, cy = x + w / 2, y + h + pad + size / 2 + 2
        r = size / 2
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=RED)
        d.text((cx, cy), str(m["num"]), fill="white", font=font, anchor="mm")
    im.save(dst)
    return dst


if __name__ == "__main__":
    src, dst, spec = sys.argv[1], sys.argv[2], sys.argv[3]
    marks = json.load(open(spec, encoding="utf-8")) if os.path.exists(spec) else json.loads(spec)
    print(annotate(src, dst, marks))
