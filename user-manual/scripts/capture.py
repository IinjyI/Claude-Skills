"""Playwright helpers for capturing manual screenshots of a running web app.

Import from a capture script that lives next to the manual source:

    import sys; sys.path.insert(0, r"<skill>/scripts")
    from capture import *
    configure(base="http://localhost:5199", shots="docs/manual-src/shots")
    with sync_playwright() as p:
        b = launch(p)
        page = new_context(b, locale="ar-EG", cookies={"lang": "ar"}).new_page()
        login(page, "admin", "Demo@2026")
        go(page, "/Admin")
        mark(page, [{"sel": "a[href='/Admin/AddUser']", "num": 1}, {"sel": "input[name=q]", "num": 2}])
        shot(page, "a05_users", selector="main .card")
        clear_marks(page)

Markers are red rounded boxes with numbered badges drawn into the page itself, so they scale with the
screenshot. Number them in reading order for the manual's language (right-to-left for Arabic) and keep
the numbers identical to the "No." column of the table that explains them.
"""
import os
import sys

from playwright.sync_api import sync_playwright  # noqa: F401  (re-exported for capture scripts)

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

CFG = {"base": "http://localhost:5000", "shots": os.path.abspath("shots")}


def configure(base=None, shots=None):
    """Set the app's base URL and the folder screenshots are written to."""
    if base:
        CFG["base"] = base.rstrip("/")
    if shots:
        CFG["shots"] = os.path.abspath(shots)
    os.makedirs(CFG["shots"], exist_ok=True)


MARK_JS = r"""
(items) => {
  const missing = [];
  for (const it of items) {
    const el = document.querySelector(it.sel);
    if (!el) { missing.push(it.sel); continue; }
    const r = el.getBoundingClientRect();
    const pad = it.pad ?? 4;
    if (it.box !== false) {
      const box = document.createElement('div');
      box.className = 'doc-mark';
      Object.assign(box.style, {
        position: 'absolute', left: (r.left + scrollX - pad) + 'px', top: (r.top + scrollY - pad) + 'px',
        width: (r.width + 2 * pad) + 'px', height: (r.height + 2 * pad) + 'px',
        border: '3px solid #E53935', borderRadius: '10px', zIndex: 99998, pointerEvents: 'none',
        boxSizing: 'border-box'
      });
      document.body.appendChild(box);
    }
    if (it.num == null) continue;
    const size = it.size || 30;
    const side = it.side || 'right';
    const cx = r.left + scrollX + r.width / 2, cy = r.top + scrollY + r.height / 2;
    let left, top;
    if (side === 'right') { left = r.right + scrollX + pad - size / 2; top = r.top + scrollY - pad - size / 2; }
    else if (side === 'left') { left = r.left + scrollX - pad - size / 2; top = r.top + scrollY - pad - size / 2; }
    else if (side === 'top') { left = cx - size / 2; top = r.top + scrollY - pad - size - 2; }
    else if (side === 'bottom') { left = cx - size / 2; top = r.bottom + scrollY + pad + 2; }
    else if (side === 'outleft') { left = r.left + scrollX - pad - size - 6; top = cy - size / 2; }
    else if (side === 'outright') { left = r.right + scrollX + pad + 6; top = cy - size / 2; }
    const b = document.createElement('div');
    b.className = 'doc-mark';
    b.textContent = it.num;
    Object.assign(b.style, {
      position: 'absolute', left: left + 'px', top: top + 'px', width: size + 'px', height: size + 'px',
      borderRadius: '50%', background: '#E53935', color: '#fff',
      font: `700 ${Math.round(size * 0.53)}px/${size}px "Segoe UI", Arial, sans-serif`,
      textAlign: 'center', zIndex: 99999, boxShadow: '0 2px 6px rgba(0,0,0,.35)', pointerEvents: 'none',
      direction: 'ltr'
    });
    document.body.appendChild(b);
  }
  return missing;
}
"""


def launch(p, headless=True):
    """Chromium-based browser: installed Edge or Chrome first (no download needed), then Playwright's own."""
    for channel in ("msedge", "chrome", None):
        try:
            return p.chromium.launch(channel=channel, headless=headless) if channel else p.chromium.launch(headless=headless)
        except Exception as e:
            last = e
    raise RuntimeError(f"no Chromium browser available; run `py -m playwright install chromium` ({last})")


def new_context(browser, locale="en-GB", timezone=None, dark=False, cookies=None, local_storage=None,
                width=1440, height=900, scale=1.5):
    """A browser context sized for documentation shots.

    locale        sets Accept-Language / navigator.language - many apps pick their UI language from it.
    cookies       {name: value} set for the app's origin, e.g. {"lang": "fr"} or {"darkMode": "true"}.
    local_storage {key: value} written before any page script runs (SPAs often keep language/theme there).
    dark          also emulates prefers-color-scheme: dark, for apps that follow the OS theme.
    1440x900 at 1.5x gives sharp text at A4 width without huge files; keep it the same for every shot.
    """
    ctx = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=scale,
                              locale=locale, timezone_id=timezone, accept_downloads=True,
                              color_scheme="dark" if dark else "light")
    if cookies:
        ctx.add_cookies([{"name": k, "value": str(v), "url": CFG["base"]} for k, v in cookies.items()])
    if local_storage:
        js = "".join(f"localStorage.setItem({k!r}, {str(v)!r});" for k, v in local_storage.items())
        ctx.add_init_script(js)
    return ctx


def go(page, path, wait="networkidle", settle_ms=0):
    """Open a path on the app. Use wait="load" plus settle_ms for apps that keep a socket open
    (Streamlit, Blazor Server, live-reload dev servers), where networkidle never arrives."""
    page.goto(CFG["base"] + path if path.startswith("/") else path)
    page.wait_for_load_state(wait)
    if settle_ms:
        page.wait_for_timeout(settle_ms)


USER_FIELDS = ["#UserName", "#Username", "#username", "#Email", "#email", "input[name=username]",
               "input[name=email]", "input[type=email]", "input[name=login]"]
PASS_FIELDS = ["#Password", "#password", "input[name=password]", "input[type=password]"]


def login(page, user, pw, path="/Account/Login", user_sel=None, pass_sel=None, submit_sel="button[type=submit]"):
    """Sign in through the real login form. Pass explicit selectors when the guesses do not match."""
    go(page, path)

    def first(cands):
        for c in cands:
            if page.query_selector(c):
                return c
        raise RuntimeError(f"no login field matched {cands}; pass user_sel/pass_sel")

    page.fill(user_sel or first(USER_FIELDS), user)
    page.fill(pass_sel or first(PASS_FIELDS), pw)
    page.click(submit_sel)
    page.wait_for_load_state("networkidle")


def mark(page, items):
    """items: [{sel, num?, side?: right|left|top|bottom|outleft|outright, pad?, size?, box?: bool}]"""
    missing = page.evaluate(MARK_JS, items)
    if missing:
        print("  !! missing selectors:", missing)
    return missing


def clear_marks(page):
    page.evaluate("document.querySelectorAll('.doc-mark').forEach(e => e.remove())")


def _path(name):
    os.makedirs(CFG["shots"], exist_ok=True)
    return os.path.join(CFG["shots"], name + ".png")


def shot(page, name, selector=None, margin=18, full_page=False, clip=None):
    """Screenshot the viewport, the full page, or an element's box expanded by `margin` CSS px."""
    path = _path(name)
    if selector:
        box = page.evaluate(
            """(sel) => { const el = document.querySelector(sel); if (!el) return null;
                 const r = el.getBoundingClientRect();
                 return {x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height,
                         dw: document.documentElement.scrollWidth, dh: document.documentElement.scrollHeight}; }""",
            selector)
        if box is None:
            raise RuntimeError("selector not found: " + selector)
        x = max(0, box["x"] - margin)
        y = max(0, box["y"] - margin)
        w = min(box["dw"] - x, box["w"] + 2 * margin)
        h = min(box["dh"] - y, box["h"] + 2 * margin)
        page.screenshot(path=path, full_page=True, clip={"x": x, "y": y, "width": w, "height": h})
    elif clip:
        page.screenshot(path=path, full_page=True, clip=clip)
    else:
        page.screenshot(path=path, full_page=full_page)
    print("  shot:", name)
    return path


def shot_union(page, name, selectors, margin=18, max_height=None):
    """Screenshot the box covering every selector (first match of each), e.g. a form's header to its button."""
    box = page.evaluate(
        """(sels) => { let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity;
             for (const s of sels) { const el = document.querySelector(s); if (!el) continue;
               const r = el.getBoundingClientRect();
               x1 = Math.min(x1, r.left + scrollX); y1 = Math.min(y1, r.top + scrollY);
               x2 = Math.max(x2, r.right + scrollX); y2 = Math.max(y2, r.bottom + scrollY); }
             return {x1, y1, x2, y2, dw: document.documentElement.scrollWidth, dh: document.documentElement.scrollHeight}; }""",
        selectors)
    if box["x1"] == float("inf") or box["x1"] is None:
        raise RuntimeError(f"none of the selectors matched: {selectors}")
    x = max(0, box["x1"] - margin)
    y = max(0, box["y1"] - margin)
    w = min(box["dw"] - x, box["x2"] - box["x1"] + 2 * margin)
    h = min(box["dh"] - y, box["y2"] - box["y1"] + 2 * margin)
    if max_height:
        h = min(h, max_height)
    path = _path(name)
    page.screenshot(path=path, full_page=True, clip={"x": x, "y": y, "width": w, "height": h})
    print("  shot:", name)
    return path


def set_id(page, js_expr, new_id):
    """Give the element returned by a JS expression an id, so selector-based helpers can target elements
    that have no stable selector (the 3rd row of a table, the badge that contains some text...)."""
    ok = page.evaluate(f"(id) => {{ const el = {js_expr}; if (!el) return false; el.id = id; return true; }}", new_id)
    if not ok:
        print("  !! set_id found nothing for", js_expr)
    return ok


def hide(page, selector):
    """Hide volatile or distracting elements (toasts, clocks, cookie banners, dev toolbars) before a shot."""
    page.evaluate("(s) => document.querySelectorAll(s).forEach(e => e.style.display = 'none')", selector)
