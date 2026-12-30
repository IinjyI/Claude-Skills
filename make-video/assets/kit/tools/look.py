"""For look.mjs.  brand <folder>: the site's main colours out of its styles, its pictures and its logo, as JSON, and the overview brand.jpg.  shots <folder>: all stills with their named places, shots.jpg."""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

def font(n, bold=False):
    for f in (("segoeuib.ttf" if bold else "segoeui.ttf"), "DejaVuSans.ttf", "Arial.ttf"):
        try: return ImageFont.truetype(f, n)
        except OSError: pass
    return ImageFont.load_default()
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
hexed = lambda c: "#" + "".join(f"{int(round(float(np.clip(x, 0, 1)) * 255)):02x}" for x in c)
def lab(c):                                                  # OKLab: distances in it are about as large as they look
    c = np.asarray(c, float); c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); l = np.cbrt(c @ np.array([[.4122214708, .2119034982, .0883024619], [.5363325363, .6806995451, .2817188376], [.0514459929, .1073969566, .6299787005]]))
    return l @ np.array([[.2104542553, 1.9779984951, .0259040371], [.7936177850, -2.4285922050, .7827717662], [-.0040720468, .4505937099, -.8086757660]])
def pixels(im, most=24):
    """the colourful colours of a picture and how much of it each covers"""
    a = np.asarray(im.convert("RGBA").resize((160, max(8, round(160 * im.height / im.width)))), float).reshape(-1, 4) / 255; n = len(a); a = a[a[:, 3] > .6][:, :3]
    if not len(a): return [], a
    L = lab(a); on = np.hypot(L[:, 1], L[:, 2]) > .07; k = np.round(L[on] / .045).astype(int); out = []
    if on.any():
        _, inv, cnt = np.unique(k, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel()
        for i in np.argsort(-cnt)[:most]: out.append((hexed(a[on][inv == i].mean(0)), cnt[i] / n))
    return out, a

mode, d = sys.argv[1], Path(sys.argv[2])
if mode == "brand":
    s = json.loads((d / "seen.json").read_text("utf8")); score = {}; grounds = {}; inks = {}
    def give(h, v, why): e = score.setdefault(h, [0, set()]); e[0] += v; e[1].add(why)
    all_ = sum(v.get("back", 0) for v in s["colours"].values()) or 1
    for h, v in s["colours"].items():
        give(h, 6 * min(1, v.get("button", 0) / 60000) ** .5 + 2 * min(1, v.get("link", 0) / 400000) ** .5 + 3.5 * min(1, v.get("back", 0) / all_ * 4) ** .5 + .8 * min(1, v.get("text", 0) / 2e6) ** .5, "button" if v.get("button") else "page"); grounds[h] = v.get("back", 0) / all_; inks[h] = v.get("text", 0)
    PLAIN = {"#007bff", "#0d6efd", "#6c757d", "#28a745", "#198754", "#dc3545", "#ffc107", "#17a2b8", "#0dcaf0", "#343a40", "#f8f9fa", "#6610f2", "#6f42c1", "#e83e8c", "#fd7e14", "#20c997"}          # what Bootstrap brings along says nothing about a brand
    for h in PLAIN & set(score): score[h][0] *= .15
    for k, h in s["named"].items():
        if h not in PLAIN: give(h, 3 if any(w in k.lower() for w in ("primary", "brand", "main")) else 2, "named")
    if s["theme"]: give(s["theme"], 2, "named")
    screens = [Image.open(d.parent / f) for f in s["files"]]
    for im in screens:
        for h, share in pixels(im)[0]: give(h, 2.6 * share ** .5 / len(screens) ** .5, "picture")
    tone, view = "none", d / "logo_view.png"
    if view.exists():
        logo = Image.open(view).convert("RGBA"); got, a = pixels(logo)
        for h, share in got[:6]: give(h, 5 * share ** .5, "logo")
        if len(a): L = lab(a); tone = "light: needs a dark ground" if L[:, 0].mean() > .86 else "dark: needs a light ground" if L[:, 0].mean() < .34 else "coloured"
    groups = []                                              # colours that look alike count together
    for h, (v, why) in sorted(score.items(), key=lambda x: -x[1][0]):
        L = lab(rgb(h)); g = next((g for g in groups if np.linalg.norm(g["L"] - L) < .065), None)
        if g: g["v"] += v * .6; g["why"] |= why
        else: groups.append(dict(h=h, L=L, v=v, why=set(why)))
    for g in groups: g["c"] = float(np.hypot(*g["L"][1:])); g["hue"] = float(np.degrees(np.arctan2(g["L"][2], g["L"][1])))
    vivid = sorted([g for g in groups if g["c"] > .055 and .22 < g["L"][0] < .95], key=lambda g: -g["v"]); turn = lambda a, b: abs((a["hue"] - b["hue"] + 180) % 360 - 180); colors = {}
    if vivid:
        main = vivid[0]; rest = [g for g in vivid[1:] if g["v"] > .08 * main["v"]]; accent = max([g for g in rest if turn(g, main) > 38 and g["c"] > .08], key=lambda g: g["v"] * (1.5 if "button" in g["why"] else 1), default=None); rest = [g for g in rest if g is not accent]
        colors = {"main": main["h"], **({"second": rest[0]["h"]} if rest else {}), **({"third": rest[1]["h"]} if len(rest) > 1 else {}), "accent": (accent or main)["h"]}
    big = sorted(grounds, key=lambda h: -grounds[h]); dark = next((h for h in big if grounds[h] > .08 and lab(rgb(h))[0] < .32), None); pale = next((h for h in big if grounds[h] > .08 and .92 < lab(rgb(h))[0] < .985), None); ink = next((h for h in sorted(inks, key=lambda h: -inks[h]) if inks[h] and lab(rgb(h))[0] < .4), None)
    if dark: colors["deep"] = dark
    if pale: colors["paper"] = pale
    if ink and ink != "#000000": colors["ink"] = ink
    seen = [g["h"] for g in vivid[:10]]
    # the overview
    o = Image.new("RGB", (1640, 1010), "#e9e9ee"); q = ImageDraw.Draw(o); o.paste(screens[0].convert("RGB").resize((1040, 585), Image.LANCZOS), (30, 30))
    if (d / "phone.jpg").exists(): p = Image.open(d / "phone.jpg").convert("RGB"); w = round(585 * p.width / p.height); o.paste(p.resize((w, 585), Image.LANCZOS), (1100, 30))
    show = {**colors, **s["kept"]}
    for i, (k, h) in enumerate(show.items()): x = 30 + i * 150; q.rounded_rectangle((x, 645, x + 138, 765), 14, fill=h, outline="#c4c4cc"); q.text((x + 4, 772), k, font=font(20, True), fill="#17181d"); q.text((x + 4, 797), h, font=font(18), fill="#4b4e58")
    for i, h in enumerate(seen): q.rounded_rectangle((30 + i * 76, 850, 98 + i * 76, 900), 10, fill=h); q.text((32 + i * 76, 904), h[1:], font=font(14), fill="#4b4e58")
    if view.exists():
        for i, c in enumerate(("#ffffff", "#15161b")): x = 1100 + i * 262; q.rounded_rectangle((x, 645, x + 250, 825), 14, fill=c); m = logo.copy(); m.thumbnail((200, 130), Image.LANCZOS); o.paste(m, (x + 125 - m.width // 2, 735 - m.height // 2), m)
    q.text((30, 945), f"{s['name']}{'  -  ' + s['host'] if s['host'] else ''}      headings: {s.get('head') or '-'}      text: {s.get('text') or '-'}", font=font(24, True), fill="#17181d"); o.save(d / "brand.jpg", quality=90); view.unlink(missing_ok=True); print(json.dumps(dict(colors=colors, seen=seen, logoTone=tone)))
elif mode == "shots":
    book = json.loads((d / "shots.json").read_text("utf8")); cells = []
    for name, b in book.items():
        im = Image.open(d.parent / b["file"]).convert("RGB"); k = min(620 / im.width, 760 / im.height); c = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); q = ImageDraw.Draw(c)
        for n, (x, y, w, h) in b["boxes"].items(): q.rectangle((x * k, y * k, (x + w) * k, (y + h) * k), outline="#ff2d6f", width=3); t = q.textbbox((0, 0), n, font=font(16, True)); q.rectangle((x * k, y * k, x * k + t[2] + 10, y * k + 24), fill="#ff2d6f"); q.text((x * k + 5, y * k + 1), n, font=font(16, True), fill="#fff")
        cells.append((c, f"{name}   {b['size'][0]} x {b['size'][1]}"))
    rows, row, w = [], [], 0
    for c in cells:
        if row and w + c[0].width > 1960: rows.append(row); row, w = [], 0
        row.append(c); w += c[0].width + 16
    rows.append(row); H = sum(max(c.height for c, _ in r) + 44 for r in rows) + 10; W = max(sum(c.width + 16 for c, _ in r) for r in rows) + 16; o = Image.new("RGB", (W, H), "#1a1b20"); q = ImageDraw.Draw(o); y = 10
    for r in rows:
        x = 16
        for c, t in r: o.paste(c, (x, y)); q.text((x, y + c.height + 6), t, font=font(18, True), fill="#e6e7ec"); x += c.width + 16
        y += max(c.height for c, _ in r) + 44
    o.save(d / "shots.jpg", quality=88)
