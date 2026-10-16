#!/usr/bin/env python3
"""Render an HTML diagram to PNG through headless Chromium.

Browsers shape text correctly -- cursive scripts join, right-to-left runs order
properly -- which plotting libraries generally do not. That is the whole reason this
route exists, along with real layout control and CSS.

    python render_diagram.py arch.html out.png
    python render_diagram.py arch.html out.png --ratio 1.478 --scale 3

--ratio matches the output to the aspect ratio of the space it has to fill. When
replacing an image inside an existing .docx, read the existing <wp:extent cx cy> and
pass cx/cy, so the swap needs no repositioning.

The page should contain one element with id="stage" holding the whole diagram; the
screenshot is taken of that element, so page margins never appear in the output.
"""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path


def check_fonts(script_lang: str | None) -> None:
    """Warn early if no font covers the script -- the failure is silent otherwise."""
    if not script_lang:
        return
    try:
        out = subprocess.run(['fc-list', f':lang={script_lang}', 'family'],
                             capture_output=True, text=True, timeout=30).stdout
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return
    if not out.strip():
        print(f'warning: no font found for lang={script_lang}. Text may render as '
              f'boxes. GNU FreeFont (FreeSerif) covers many scripts and is present '
              f'on most Linux images.', file=sys.stderr)
    else:
        families = sorted({line.split(':')[0].strip() for line in out.splitlines() if line.strip()})
        print(f'fonts for {script_lang}: {", ".join(families[:8])}', file=sys.stderr)


def render(html: Path, out: Path, width: int, ratio: float | None,
           scale: int, selector: str) -> None:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sys.exit('playwright is required: pip install playwright --break-system-packages')

    height = int(round(width / ratio)) if ratio else width
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': width + 2, 'height': height + 2},
                                device_scale_factor=scale)
        page.goto(f'file://{html.resolve()}')
        page.wait_for_timeout(400)
        target = page.locator(selector)
        if target.count() == 0:
            print(f'note: {selector} not found, capturing full page', file=sys.stderr)
            page.screenshot(path=str(out), full_page=True)
        else:
            target.screenshot(path=str(out))
        browser.close()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('html')
    ap.add_argument('out')
    ap.add_argument('--width', type=int, default=1720,
                    help='CSS pixel width of the stage element')
    ap.add_argument('--ratio', type=float,
                    help='target width/height; match the space in the document')
    ap.add_argument('--scale', type=int, default=2,
                    help='device scale factor; 2 or 3 keeps print sharp')
    ap.add_argument('--selector', default='#stage')
    ap.add_argument('--lang', help='script to font-check, e.g. ar, he, fa')
    args = ap.parse_args()

    check_fonts(args.lang)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    render(Path(args.html), out, args.width, args.ratio, args.scale, args.selector)

    try:
        from PIL import Image
        w, h = Image.open(out).size
        print(f'{out}  {w}x{h}  ratio {w / h:.4f}')
    except ImportError:
        print(out)

    print('\nLook at the rendered image before using it. Check that arrows point at '
          'what they claim to, that no label was truncated, and that every product '
          'name matches the current version of the offer.', file=sys.stderr)


if __name__ == '__main__':
    main()
