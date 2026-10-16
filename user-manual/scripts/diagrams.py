"""Render simple diagrams for a manual from HTML with a headless browser.

    from diagrams import flow_png, html_png
    flow_png(["Create the course", "Add trainees", "Set up questionnaires", "Trainees answer", "Review results"],
             "diagrams/workflow_en.png")
    flow_png(["إنشاء الدورة", "إضافة المتدربين", "إعداد الاستبيانات"], "diagrams/workflow_ar.png", rtl=True, font="Dubai")
    html_png("<div id='c'>...any HTML/SVG...</div>", "diagrams/arch.png", selector="#c")

A "flow" is a row of numbered chevrons - good for the "how the app is used" overview in the introduction.
Keep step titles short (2-4 words); the chevrons are sized for titles, not sentences.
"""
import os
import tempfile

from playwright.sync_api import sync_playwright

PALETTE = ["#133355", "#1C4677", "#265A94", "#2F6FB5", "#3D7FC4", "#4B8ED2", "#5A9CDB"]

FLOW = """<html><head><meta charset="utf-8"><style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body { background: #fff; font-family: %(font)s; color: #1F2933; }
#c { width: %(width)spx; display: flex; align-items: stretch; padding: 4px; direction: %(dir)s; }
.s { flex: 1; margin: 0 -5px; padding: 12px 30px 12px 34px; color: #fff; min-height: 96px;
     display: flex; flex-direction: column; justify-content: center;
     clip-path: polygon(0 0, calc(100%% - 22px) 0, 100%% 50%%, calc(100%% - 22px) 100%%, 0 100%%, 22px 50%%); }
.rtl .s { clip-path: polygon(22px 0, 100%% 0, calc(100%% - 22px) 50%%, 100%% 100%%, 22px 100%%, 0 50%%);
          padding: 12px 34px 12px 30px; }
.s:first-child { clip-path: polygon(0 0, calc(100%% - 22px) 0, 100%% 50%%, calc(100%% - 22px) 100%%, 0 100%%); }
.rtl .s:first-child { clip-path: polygon(22px 0, 100%% 0, 100%% 100%%, 22px 100%%, 0 50%%); }
.n { font-size: 24px; font-weight: 800; color: %(accent)s; line-height: 1; }
.h { font-size: 16px; font-weight: 700; margin-top: 5px; line-height: 1.2; }
</style></head><body><div id="c" class="%(cls)s">%(parts)s</div></body></html>"""


def flow_html(steps, rtl=False, font=None, colors=None, accent="#DAA520", width=None):
    colors = colors or PALETTE
    parts = "".join(f'<div class="s" style="background:{colors[i % len(colors)]}"><div class="n">{i + 1}</div>'
                    f'<div class="h">{h}</div></div>' for i, h in enumerate(steps))
    fam = f"'{font}', 'Segoe UI', Arial, sans-serif" if font else "'Segoe UI', Arial, sans-serif"
    return FLOW % {"font": fam, "width": width or max(600, 180 * len(steps)), "dir": "rtl" if rtl else "ltr",
                   "accent": accent, "cls": "rtl" if rtl else "", "parts": parts}


def html_png(html, out_png, selector="#c", viewport=(1520, 900), scale=2):
    """Render HTML to a PNG cropped to `selector`. Uses installed Edge/Chrome, else Playwright's Chromium."""
    os.makedirs(os.path.dirname(os.path.abspath(out_png)), exist_ok=True)
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as f:
        f.write(html)
        tmp = f.name
    try:
        with sync_playwright() as p:
            b = None
            for channel in ("msedge", "chrome", None):
                try:
                    b = p.chromium.launch(channel=channel, headless=True) if channel else p.chromium.launch(headless=True)
                    break
                except Exception:
                    continue
            if b is None:
                raise RuntimeError("no Chromium browser; run `py -m playwright install chromium`")
            pg = b.new_page(viewport={"width": viewport[0], "height": viewport[1]}, device_scale_factor=scale)
            pg.goto("file:///" + tmp.replace("\\", "/"))
            pg.wait_for_timeout(300)
            pg.locator(selector).screenshot(path=out_png)
            b.close()
    finally:
        os.unlink(tmp)
    return out_png


def flow_png(steps, out_png, **kw):
    return html_png(flow_html(steps, **kw), out_png)


if __name__ == "__main__":
    import sys
    out = sys.argv[1] if len(sys.argv) > 1 else "flow_demo.png"
    print(flow_png(["Step one", "Step two", "Step three", "Step four"], out))
