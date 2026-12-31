"""For style.mjs: looks at the films and pictures a style is taken from. Claude cannot hear and sees only single pictures, so it gets both: sheets to look at, and numbers for the rest
(how long scenes stay, the ground and the colours, how fast the music is, on which notes it ends). Results are printed as JSON.
python style.py film <film> <folder> <name>                    <name>.jpg the whole film, <name>_large.jpg moments and the last card, <name>_turns.jpg how scenes change
python style.py stills <folder> <name> <seconds> <picture> ... the same for a film that could only be opened in the browser: no sound, no movement
python style.py pictures <folder> <name> <picture> ...         pictures and pages: a sheet and their colours
python style.py look <out.jpg> <film@seconds or picture> ...   the style's own picture, out of the best moments"""
import atexit, json, re, shutil, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

KIT = Path(__file__).resolve().parent.parent / "assets/kit/tools"; NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
run = lambda *a, **k: subprocess.run(list(map(str, a)), capture_output=True, **k); slashes = lambda p: str(p).replace("\\", "/")
hexed = lambda c: "#" + "".join(f"{int(np.clip(round(float(x)), 0, 255)):02x}" for x in c); rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
def lab(c):                                                  # OKLab: distances in it are about as large as they look
    c = np.asarray(c, float) / 255; c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); l = np.cbrt(c @ np.array([[.4122214708, .2119034982, .0883024619], [.5363325363, .6806995451, .2817188376], [.0514459929, .1073969566, .6299787005]]))
    return l @ np.array([[.2104542553, 1.9779984951, .0259040371], [.7936177850, -2.4285922050, .7827717662], [-.0040720468, .4505937099, -.8086757660]])

def groups(px, near=.045, most=12):
    """colours that look alike, counted together: [(hex, share, brightness 0 to 1, how colourful)]"""
    px = np.asarray(px, float).reshape(-1, 3); L = lab(px); key = np.round(L / .03).astype(int); _, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); out = []
    mean = np.stack([np.bincount(inv, px[:, i]) for i in range(3)], 1) / cnt[:, None]; ml = lab(mean)
    for i in np.argsort(-cnt):
        g = next((g for g in out if np.linalg.norm(g["L"] - ml[i]) < near), None)
        if g: g["n"] += cnt[i]
        elif len(out) < 60: out.append(dict(c=mean[i], L=ml[i], n=int(cnt[i])))
    return [(hexed(g["c"]), g["n"] / len(px), float(g["L"][0]), float(np.hypot(*g["L"][1:]))) for g in sorted(out, key=lambda g: -g["n"])[:most]]

def colours(frames):
    """what lies behind everything (read off the rim of the pictures), what is written with, and what stands out"""
    n, h, w, _ = frames.shape; b = max(2, round(h * .05)); rim = np.concatenate([frames[:, :b].reshape(n, -1, 3), frames[:, -b:].reshape(n, -1, 3), frames[:, :, :b].reshape(n, -1, 3), frames[:, :, -b:].reshape(n, -1, 3)], 1); ground = {}
    for r in rim: g = groups(r, most=1)[0]; k = next((k for k in ground if np.linalg.norm(lab(rgb(k)) - lab(rgb(g[0]))) < .06), g[0]); ground[k] = ground.get(k, 0) + 1 / n
    ground = sorted(ground.items(), key=lambda x: -x[1])[:4]; dark = lab(rgb(ground[0][0]))[0] < .5
    px = frames[::max(1, n // 60)].reshape(-1, 3); L = lab(px); much = np.hypot(L[:, 1], L[:, 2]); pen = px[(much < .045) & (L[:, 0] > .9) if dark else (much < .1) & (L[:, 0] < .42)]; ink = groups(pen, most=1)[0][0] if len(pen) > 50 else ("#ffffff" if dark else "#16171b")
    vivid = [c for c, s, l, k in groups(px[much > .085], near=.07, most=8) if .25 < l < .96] if (much > .085).sum() > 80 else []
    return dict(ground=[[c, round(s, 2)] for c, s in ground], dark=bool(dark), ink=ink, vivid=vivid)

def font(n):
    for f in ("segoeui.ttf", "DejaVuSans.ttf", "Arial.ttf"):
        try: return ImageFont.truetype(f, n)
        except OSError: pass
    return ImageFont.load_default()
def lay(pics, out, cols, wide, quality=86, words=True):
    w0, h0 = pics[0][0].size; high = round(wide * h0 / w0); low = 28 if words else 8; rows = -(-len(pics) // cols); s = Image.new("RGB", (cols * (wide + 8) + 8, rows * (high + low) + 8), (24, 25, 30)); d = ImageDraw.Draw(s)
    for i, (im, cap) in enumerate(pics):
        x, y = 8 + i % cols * (wide + 8), 8 + i // cols * (high + low); s.paste(im.convert("RGB").resize((wide, high), Image.LANCZOS), (x, y))
        if words: d.text((x + 2, y + high + 3), cap, font=font(15), fill=(225, 226, 232))
    Path(out).parent.mkdir(parents=True, exist_ok=True); s.save(out, quality=quality, optimize=True)

# ---------- a film ----------
def about(src):
    q = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", src, text=True, encoding="utf8").stdout or "{}"); v = next((s for s in q.get("streams", []) if s["codec_type"] == "video"), None)
    if not v or "duration" not in q.get("format", {}): sys.exit(f"{src} is no film that can be read.")
    turned = any(abs(int(d.get("rotation", 0))) in (90, 270) for d in v.get("side_data_list", [])); W, H = (v["height"], v["width"]) if turned else (v["width"], v["height"]); num, den = map(int, v["r_frame_rate"].split("/")); return float(q["format"]["duration"]), W, H, round(num / max(1, den)), any(s["codec_type"] == "audio" for s in q["streams"])
def changes(a, fps):
    """when one scene has turned into another, however softly: the half seconds before and after that moment differ more than a scene does within itself"""
    s = a[:, ::4, ::4].astype(np.float32).reshape(len(a), -1); k = max(2, round(.5 * fps)); n = len(s); nov = np.zeros(n); out = []
    for i in range(k, n - k): nov[i] = np.abs(s[i:i + k].mean(0) - s[i - k:i].mean(0)).mean()
    least = max(7.0, 2.2 * float(np.median(nov)))
    for i in np.argsort(-nov):
        if nov[i] < least: break
        if all(abs(i - j) > 1.1 * fps for j in out): out.append(int(i))
    return [round(i / fps, 2) for i in sorted(out)]
def moment(src, t, wide, out): run("ffmpeg", "-v", "error", "-y", "-ss", f"{max(0, t):.2f}", "-i", src, "-frames:v", "1", "-vf", f"scale={wide}:-2:flags=lanczos", "-q:v", "2", out); return Path(out).exists()
def spread(l, n): return l if len(l) <= n else [l[round(i * (len(l) - 1) / (n - 1))] for i in range(n)]

def film(src, folder, name):
    D, W, H, rate, has = about(src); fps = 8 if D < 240 else 4; tall = H > W; w = 144 if tall else 256; h = round(w * H / W / 2) * 2; keep = Path(folder); keep.mkdir(parents=True, exist_ok=True); every = max(1.0, D / 48); big = 720 if tall else 1280
    raw = run("ffmpeg", "-v", "error", "-y", "-i", src, "-filter_complex", f"[0:v]split=2[a][b];[a]fps={fps},scale={w}:{h}:flags=area[s];[b]fps=1/{every:.4f}:round=near,scale={big}:-2:flags=bicubic[l]", "-map", "[s]", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1", "-map", "[l]", "-q:v", "3", keep / f"_{name}_w%03d.jpg").stdout
    a = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3); seen = sorted(keep.glob(f"_{name}_w*.jpg")); cuts = [c for c in changes(a, fps) if c < D - .8]; d = np.abs(np.diff(a[:, ::2, ::2].astype(np.int16), axis=0)).mean((1, 2, 3)); still = d < .25; longest = n = 0
    for s in still: n = n + 1 if s else 0; longest = max(longest, n)
    edges = [0, *cuts, D]; long = np.diff(edges); lay([(Image.open(f), f"{i * every + every / 2:.1f} s") for i, f in spread(list(enumerate(seen)), 24 if tall else 20)], keep / f"{name}.jpg", 12 if tall else 5, 190 if tall else 380)
    mids = [(edges[i] + edges[i + 1]) / 2 for i in range(len(edges) - 1) if long[i] > 1.2] or [D / 2]; large = []
    for i, t in enumerate(dict.fromkeys([*spread(mids[:-1] or mids, 5), D - .9])):
        f = keep / f"_{name}_l{i}.jpg"
        if moment(src, t, 540 if tall else 960, f): large.append((Image.open(f), f"{t:.1f} s"))
    lay(large, keep / f"{name}_large.jpg", 6 if tall else 3, 380 if tall else 680); pics = [f"{name}.jpg", f"{name}_large.jpg"]
    if cuts:                                                 # how scenes change: eight pictures round a change, a tenth of a second apart
        rows = []
        for i, c in enumerate(spread(cuts, 2 if tall else 4)):
            run("ffmpeg", "-v", "error", "-y", "-ss", f"{max(0, c - .4):.2f}", "-i", src, "-t", "0.85", "-vf", f"fps=10,scale={240 if tall else 480}:-2:flags=bicubic", "-q:v", "3", keep / f"_{name}_t{i}%02d.jpg"); fs = sorted(keep.glob(f"_{name}_t{i}??.jpg"))[:8]; rows += [(Image.open(f), f"{c - .4 + k / 10:.1f} s") for k, f in enumerate(fs)] if len(fs) == 8 else []
        if rows: lay(rows, keep / f"{name}_turns.jpg", 8, 236); pics.append(f"{name}_turns.jpg")
    says = read(seen); [f.unlink() for f in keep.glob(f"_{name}_*.jpg")]
    out = dict(kind="film", file=slashes(src), size=[W, H], fps=rate, seconds=round(D, 1), scenes=len(long), scene=[round(float(np.median(long)), 1), round(float(long.max()), 1)], changes=cuts, moving=round(float((~still).mean()), 2), still=round(longest / fps, 1), **colours(a[::max(1, len(a) // 90)]), words=says, pictures=pics)
    if has: out["sound"] = sound(src, D, next((c for c in reversed(cuts) if D - 9 < c < D - 1.8), max(0, D - 4.5)))
    return out

def read(files):
    """the words on the pictures, each line once (Windows can do that)"""
    if sys.platform != "win32" or not files: return []
    f = tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False, encoding="utf8"); f.write("\n".join(map(str, files))); f.close(); raw = run("powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", KIT / "ocr.ps1", f.name).stdout.decode("utf8", "replace"); Path(f.name).unlink(missing_ok=True); lines = {}
    for l in raw.splitlines():
        t = re.sub(r"\s+", " ", l.partition("\t")[2]).strip(); k = re.sub(r"[\W\d_]+", "", t).lower()
        if len(k) >= 6 and " " in t: lines.setdefault(k, t[:110])
    return [t for k, t in lines.items() if not any(k != o and k in o for o in lines)][:60]          # half a line, caught while it was appearing, is left out

# ---------- its sound ----------
def sound(src, D, card):
    SR = 22050; x = np.frombuffer(run("ffmpeg", "-v", "error", "-i", src, "-vn", "-ac", "1", "-ar", SR, "-f", "f32le", "-").stdout, "<f4").astype(float); e = run("ffmpeg", "-hide_banner", "-nostats", "-i", src, "-vn", "-af", "ebur128", "-f", "null", "-", text=True, encoding="utf8", errors="replace").stderr
    if len(x) < SR * 3 or np.abs(x).max() < 1e-3: return dict(silent=True)
    hop = 256; spec = lambda n: np.stack([np.abs(np.fft.rfft(x[i:i + n] * np.hanning(n))) for i in range(0, len(x) - n, hop)]); F = spec(1024)
    # tempo: how far apart the attacks repeat
    flux = np.maximum(0, np.diff(np.log1p(60 * F), axis=0)).sum(1); flux = np.maximum(0, flux - np.convolve(flux, np.ones(43) / 43, "same")); r = np.correlate(flux, flux, "full")[len(flux) - 1:]; best = []
    for bpm in np.arange(62, 180, .25): lag = 60 / bpm * SR / hop; best.append((sum(np.interp(lag * j, np.arange(len(r)), r) / j ** .5 for j in (1, 2, 4)) * np.exp(-.5 * (np.log2(bpm / 105) / .75) ** 2), bpm))
    # key: which notes sound how much, against the usual picture of a major and of a minor key
    S = spec(4096); f = np.fft.rfftfreq(4096, 1 / SR); notes = 12 * np.log2(np.maximum(f, 1) / 440) + 69; ok = (f > 110) & (f < 2100); ch = np.zeros(12); np.add.at(ch, np.round(notes[ok]).astype(int) % 12, np.sqrt(S[:, ok]).mean(0))
    major, minor = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]; key = max((np.corrcoef(np.roll(p, i), ch)[0, 1], NAMES[i] + t) for i in range(12) for p, t in ((major, ""), (minor, "m")))[1]
    loud = re.findall(r"I:\s+(-?[\d.]+) LUFS", e); return dict(tempo=round(float(max(best)[1])), key=key, loudness=float(loud[-1]) if loud else None, card=round(card, 2), closing=closing(x[int(max(0, card - 1.2) * SR):], max(0, card - 1.2), card, D, SR))

def closing(x, a, card, D, SR):
    """the notes that begin after the last card has come: at each attack, the note whose own tone and overtones grow just then. [note, seconds after the card, how strong]"""
    N, hop = 2048, 128; w = np.hanning(N); X = np.stack([np.abs(np.fft.rfft(x[i:i + N] * w, 8192)) for i in range(0, max(1, len(x) - N), hop)]); f = np.fft.rfftfreq(8192, 1 / SR); at = a + (np.arange(len(X)) * hop + N / 2) / SR; lo, hi = 57, 93
    pos = 12 * np.log2(np.maximum(f, 1) / 440) + 69; B = np.stack([X[:, np.abs(pos - n) < .4].max(1) for n in range(lo, hi + 25)], 1); k, gap, n = round(.10 * SR / hop), round(.035 * SR / hop), len(B); up = np.zeros_like(B); cs = np.vstack([np.zeros(B.shape[1]), np.cumsum(B, 0)])
    for i in range(k + gap, n - k - gap): after, before = (cs[i + gap + k] - cs[i + gap]) / k, (cs[i - gap] - cs[i - gap - k]) / k; up[i] = np.where(after > 2.0 * before + 1e-9, after - before, 0)
    sal = up[:, :hi - lo + 1] + .5 * up[:, 12:hi - lo + 13] + .25 * up[:, 24:hi - lo + 25]; tot = sal.max(1); ok = np.where((at > card - .3) & (at < D - .7))[0]
    if not len(ok) or tot[ok].max() <= 0: return []
    top = tot[ok].max(); r = round(.11 * SR / hop); hits = [i for i in ok if tot[i] >= tot[max(0, i - r):i + r + 1].max() and tot[i] > .3 * top]; return [[NAMES[(j := int(np.argmax(sal[i])) + lo) % 12] + str(j // 12 - 1), round(float(at[i]) - card, 2), round(float(tot[i] / top), 2)] for i in hits][:14]

mode, rest = sys.argv[1], sys.argv[2:]; out = None
if mode == "film": out = film(*rest[:3])
elif mode in ("stills", "pictures"):
    folder, name = Path(rest[0]), rest[1]; files = rest[3:] if mode == "stills" else rest[2:]; pics = [Image.open(p).convert("RGB") for p in files]; W, H = pics[0].size; a = np.stack([np.asarray(im.resize((200, max(40, round(200 * H / W))) if mode == "stills" else (200, 120))) for im in pics])
    if mode == "stills": tall = H > W; secs = float(rest[2]); lay([(im, f"{secs * (i + .5) / len(pics):.0f} s") for i, im in enumerate(pics)], folder / f"{name}.jpg", 12 if tall else 5, 190 if tall else 380); more = dict(kind="film", size=[W, H], seconds=round(secs, 1), words=read(files))
    else:
        cells = []                                           # a long page is cut into pieces that stand side by side
        for p, im in zip(files, pics):
            part = round(im.width * .8) if im.height > im.width * 1.6 else im.height
            for y in range(0, max(1, im.height - part // 3), part): c = Image.new("RGB", (640, 512 if part < im.height else 420), (24, 25, 30)); t = im.crop((0, y, im.width, min(im.height, y + part))); t.thumbnail(c.size, Image.LANCZOS); c.paste(t, ((c.width - t.width) // 2, 0)); cells.append((c.resize((640, 420)) if c.height != 420 else c, Path(p).stem[:60])); 
        lay(cells[:12], folder / f"{name}.jpg", min(3, len(cells)), 640); more = dict(kind="pictures", files=[slashes(p) for p in files])
    out = dict(more, **colours(a), pictures=[f"{name}.jpg"])
elif mode == "look":
    pics = []; tmp = Path(tempfile.mkdtemp(prefix="make-video-look-")); atexit.register(shutil.rmtree, tmp, True)
    for i, r in enumerate(rest[1:]):
        src, _, t = r.rpartition("@"); f = tmp / f"{i:02d}.jpg"
        if src and re.fullmatch(r"[\d.]+", t): moment(src, float(t), 1280, f) or sys.exit(f"There is no picture at {t} s of {src}.")
        else: Image.open(r).convert("RGB").save(f, quality=95)
        pics.append(Image.open(f).convert("RGB"))
    tall = sum(p.height > p.width for p in pics) * 2 > len(pics); box = (300, 533) if tall else (480, 270); cells = []
    for p in pics: k = max(box[0] / p.width, box[1] / p.height) if (p.height > p.width) == tall else min(box[0] / p.width, box[1] / p.height); q = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS); c = Image.new("RGB", box, (24, 25, 30)); c.paste(q, ((box[0] - q.width) // 2, (box[1] - q.height) // 2)); cells.append((c, ""))
    lay(cells, rest[0], (6 if len(cells) > 4 else len(cells)) if tall else (4 if len(cells) > 6 else 3), box[0], 84, False); out = dict(file=slashes(rest[0]), pictures=len(cells))
print(json.dumps(out, ensure_ascii=False))
