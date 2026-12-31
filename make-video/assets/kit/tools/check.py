"""Looks the finished film over, so that nobody has to find its faults by watching: python tools/check.py [film.mp4]
  words      too fast to read, on top of each other, outside the picture, too small, flickering       (out/words.json)
  pictures   missing ones, one-frame flashes, jumps where there is no cut                             (out/frames)
  privacy    words of video.json "never", names of the developers (from the commits of "project"), e-mail addresses, phone numbers, addresses and folders of a PC      (read off the pictures, on Windows)
  the file   length, size, colours, loudness, clipping                                                (the film itself)
  the end    is the outro tone of the film's style really there when the last card comes               (the film itself)
It ends with a list of what to look at. Not everything on that list is a fault: look at the picture named and decide."""
import json, re, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent; READ = 20      # letters a second
js = lambda f, d=None: json.loads((ROOT / f).read_text("utf8")) if (ROOT / f).exists() else d

def small(p):
    im = Image.open(p); im.draft("RGB", (480, 480)); im = im.convert("RGB"); k = 200 / max(im.size); return np.asarray(im.resize((round(im.width * k), round(im.height * k)), Image.BILINEAR), dtype=np.int16)

def words(W, H, never, turns):
    rows = js("out/words.json"); out = []
    if not rows: return ["out/words.json is missing: node tools/render.mjs words"]
    U = min(W, H) / 1080; step = rows[1][0] - rows[0][0] if len(rows) > 1 else .1; open_, shows, over = [], [], {}
    for t, ws in rows:
        if any(a - .01 <= t < b for a, b in turns): continue                     # one scene is just sliding over the other
        now = []
        for s, x, y, w, size, a, up, mono, run in ws:
            near = [(abs(x - o["at"][0]) + abs(y - o["at"][1]), i) for i, o in enumerate(open_) if (o["run"] if run else o["s"] == s) and abs(x - o["at"][0]) < (60 if run else 260) * U and abs(y - o["at"][1]) < (30 if run else 170) * U]          # the same words, a little further along: notes slide and lean
            if near: o = open_.pop(min(near)[1])
            else: o = dict(s=s, a=t, x=x, y=y, w=w, size=size, mono=mono, run=run, best=[], full=None)
            now.append(o); o["z"] = t; o["at"] = (x, y); v = a * (up if up < .95 else 1); o["best"].append((t, v))
            if v >= .55 and o["full"] is None: o["full"] = t
        shows += open_; open_ = now
        solid = [q for q in ws if q[5] > .5 and q[6] > .95 and len(q[0]) > 1]
        for i, p in enumerate(solid):
            for q in solid[i + 1:]:
                ix = min(p[1] + p[3], q[1] + q[3]) - max(p[1], q[1]); iy = min(p[2] + p[4] * .8, q[2] + q[4] * .8) - max(p[2], q[2])
                if ix > 0 and iy > 0 and ix * iy > .25 * min(p[3] * p[4], q[3] * q[4]) * .8 and p[0] != q[0]: over.setdefault((p[0], q[0]), []).append(t)
    shows += open_; deco = lambda o: o["run"] or not re.search(r"[^\W\d_]{2}", o["s"]) or (o["mono"] and o["size"] < 26 * U)
    for (p, q), ts in over.items():
        if len(ts) * step > .25: out.append(f"{ts[0]:.1f} s: \"{p[:40]}\" and \"{q[:40]}\" lie on top of each other for {len(ts) * step:.1f} s")
    # one reader, who reads everything new in the order it comes
    clock = -.4; line = sorted([o for o in shows if o["full"] is not None and not deco(o)], key=lambda o: (round(o["full"] / .5), o["y"], o["x"]))
    for o in line:
        end = max(t for t, v in o["best"] if v >= .5); begin = max(clock, o["full"] - .1); done = begin + .08 + len(o["s"]) / READ
        if done > end + .4: out.append(f"{o['full']:.1f} s: \"{o['s'][:60]}\" is gone at {end:.1f} s; reading everything up to there takes until {done:.1f} s"); clock = end
        else: clock = done
        if o["size"] < 23 * U and len(o["s"]) > 14: out.append(f"{o['full']:.1f} s: \"{o['s'][:50]}\" is only {o['size'] / U:.0f} px high")
    for o in shows:
        vis = [t for t, v in o["best"] if v > .5]
        if len(vis) * step > .3 and (o["x"] < -2 or o["x"] + o["w"] > W + 2 or o["y"] < -2 or o["y"] + o["size"] * .8 > H + 2) and not o["run"]: out.append(f"{o['a']:.1f} s: \"{o['s'][:50]}\" runs out of the picture")
        v = [q for _, q in o["best"]]; dips = 0; up = False; low = False
        for q in v:
            if q > .6: dips += up and low; up, low = True, False
            elif q < .35: low = True
        if dips: out.append(f"{o['a']:.1f} s: \"{o['s'][:40]}\" flickers ({dips} times)")
    by = {}
    for o in sorted(shows, key=lambda o: o["a"]):
        k = (o["s"], round(o["x"] / 20), round(o["y"] / 20)); p = by.get(k)
        if p and not o["run"] and step * 1.5 < o["a"] - p["z"] < .9: out.append(f"{p['z']:.1f} s: \"{o['s'][:40]}\" goes away and is back at {o['a']:.1f} s")
        by[k] = o
    text = " | ".join({o["s"] for o in shows}); out += [f"the word \"{n}\" is written in the film" for n in never if re.search(re.escape(n), text, re.I)]
    return sorted(set(out), key=lambda s: float(re.match(r"[\d.]+", s)[0]) if re.match(r"[\d.]+ s", s) else 0)

def pictures(fps, cuts, n):
    files = sorted((ROOT / "out/frames").glob("*.jpg")); out = []
    if not files: return ["out/frames is empty"], []
    names = [int(f.stem) for f in files]; gaps = sorted(set(range(n or names[-1] + 1)) - set(names)); d1, d2, mean, last = [], [], [], []
    if gaps: out.append(f"{len(gaps)} pictures are missing, the first is {gaps[0]}: node tools/render.mjs part {gaps[0]} {gaps[-1] + 1}")
    with ProcessPoolExecutor(4) as ex:
        for lo in range(0, len(files), 800):
            for x in ex.map(small, files[lo:lo + 800], chunksize=40):
                mean.append(float(x.mean()))
                if last: d1.append(float(np.abs(x - last[-1]).mean()))
                if len(last) == 2: d2.append(float(np.abs(x - last[0]).mean()))
                last = (last + [x])[-2:]
    for i in range(1, len(files) - 1):
        lo = min(d1[i - 1], d1[i])
        if lo > 1.2 and d2[i - 1] < .45 * lo: out.append(f"{i / fps:.2f} s: picture {names[i]} flashes: it is unlike both of its neighbours")
    for i, v in enumerate(d1):
        if v > 7 and v > 3 * np.median(d1[max(0, i - 8):i + 9]) and all(not (c - .12 <= (i + 1) / fps <= c + long) for c, long in cuts): out.append(f"{(i + 1) / fps:.2f} s: the picture jumps, and there is no cut there")
    black = [i for i, m in enumerate(mean) if m < 3]
    if black: out.append(f"{black[0] / fps:.1f} s: {len(black)} pictures are black")
    return out, files

def authors(v):
    """who wrote the project, from its commits: a film names them only if it is meant to. So nobody's name has to be written down anywhere"""
    if not v.get("project"): return []
    try: out = subprocess.run(["git", "-C", v["project"], "log", "-n", "400", "--format=%an"], capture_output=True, text=True, encoding="utf8", errors="replace", timeout=60).stdout
    except (OSError, subprocess.SubprocessError): return []
    own = json.dumps([v.get("end"), v.get("title"), v.get("name")], ensure_ascii=False).lower(); count = {}
    for n in filter(None, map(str.strip, out.splitlines())): count[n] = count.get(n, 0) + 1
    names = sorted((n for n in count if n.lower() not in own and not re.search(r"\bbot\b|github|gitlab", n, re.I)), key=lambda n: -count[n])[:8]
    return sorted({w for n in names for w in (n, n.split()[0]) if len(w) > 3 and w.lower() not in own})

def privacy(files, fps, never, who=()):
    if sys.platform != "win32" or not files: return [], "pictures were not read (that needs Windows): look for names, addresses and numbers yourself"
    every = max(1, round(fps * max(1, len(files) / fps / 60))); pick = files[::every]; parts = [pick[i::3] for i in range(3)]; jobs = []
    for part in parts:
        if part: f = tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False, encoding="utf8"); f.write("\n".join(str(p) for p in part)); f.close(); jobs.append((f.name, subprocess.Popen(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(ROOT / "tools/ocr.ps1"), f.name], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)))
    lines = []
    for name, j in jobs: lines += j.communicate()[0].decode("utf8", "replace").splitlines(); Path(name).unlink(missing_ok=True)
    if any("NO READER" in l for l in lines): return [], "Windows has no English text reader installed: look for names, addresses and numbers yourself"
    rules = [(rf"(?i){re.escape(n)}", f'the word "{n}"') for n in never] + [(rf"(?i)(?<!\w){re.escape(n)}(?!\w)", "the name of a developer") for n in who] + [(r"(?i)\blocalhost\b(?::\d+)?", "an address of this PC"), (r"\b[A-Z]:\\\w[\w\\.-]*", "a folder of a PC"), (r"[\w.+-]+@[\w-]+\.\w{2,}", "an e-mail address"), (r"(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])", "an IP address"), (r"\+\d[\d\s()-]{8,}\d|(?<!\d)0\d{9,}(?!\d)", "a phone number")]; found = {}
    for l in lines:
        name, _, t = l.partition("\t")
        for rule, what in rules:
            for hit in re.findall(rule, t): found.setdefault((what, hit), []).append(int(name) / fps)
    return [f"{min(ts):.0f} s: {what} can be read: {hit}" for (what, hit), ts in sorted(found.items(), key=lambda x: min(x[1]))], f"read {len(pick)} pictures, {len(lines)} lines of text"

def thefile(f, film, W, H):
    out = []; q = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(f)], capture_output=True, text=True).stdout); v = next(s for s in q["streams"] if s["codec_type"] == "video"); a = next((s for s in q["streams"] if s["codec_type"] == "audio"), None); num, den = map(int, v["r_frame_rate"].split("/"))
    if (v["width"], v["height"]) != (W, H): out.append(f"the film is {v['width']} x {v['height']}, not {W} x {H}")
    if abs(float(q["format"]["duration"]) - film["seconds"]) > .08: out.append(f"the film lasts {float(q['format']['duration']):.2f} s, not {film['seconds']:.2f} s")
    if v.get("pix_fmt") != "yuv420p" or v.get("color_space") != "bt709": out.append(f"colours are stored as {v.get('pix_fmt')} {v.get('color_space')}: some players will show them wrong")
    says = f"{v['width']} x {v['height']}, {num / den:.0f} pictures a second, {float(q['format']['duration']):.2f} s, {int(q['format']['size']) / 1e6:.1f} MB"
    if a:
        e = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(f), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr; I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1]); P = float(re.findall(r"Peak:\s+(-?[\d.]+|-inf) dBFS", e)[-1]); says += f", {I:.1f} LUFS, peak {P:.1f} dB"
        if not -15.2 < I < -12.8: out.append(f"the sound is at {I:.1f} LUFS; -14 is usual")
        if P > -.8: out.append(f"the sound may distort: its peak is {P:.1f} dB")
    return out, says

def ending(f, film, V):
    """the outro tone of the style, looked for in the finished film: (what is wrong, what was found)"""
    o = V.get("outro")
    if V.get("sound") is False or not isinstance(o, dict): return [], "no outro tone"
    import sound as s
    last = s.card(film); own = " ".join(o["notes"].split() if isinstance(o["notes"], str) else o["notes"]); lead = .5; long = min(3.0, film["seconds"] - last - .4); want = s.outro(o).mean(1)[:int(long * s.SR)]; got = s.read(f.resolve(), max(0, last - lead), long + 2 * lead).mean(1); n = len(want) + len(got); c = np.fft.irfft(np.fft.rfft(got, n) * np.conj(np.fft.rfft(want, n)), n)[:max(1, len(got) - len(want))]
    e = np.concatenate([[0], np.cumsum(got ** 2)]); c /= np.sqrt((want ** 2).sum() * np.maximum(1e-9, e[len(want):len(want) + len(c)] - e[:len(c)])); i = int(np.argmax(c)); like, off = float(c[i]), i / s.SR - min(lead, last); says = f"outro tone {own}: likeness {like:.2f}, {off:+.2f} s from the last card"
    return ([] if like > .4 and abs(off) < .06 else [f"the outro tone ({own}) is hardly there: {says}. Something lies over it, or the sound was made before the style was chosen: python tools/sound.py, then node tools/build.mjs join"]), says

if __name__ == "__main__":
    V = js("video.json"); film = js("out/film.json"); never = V.get("never", []); who = authors(V); fps = V.get("fps", 60); target = next((a for a in sys.argv[1:] if not a.startswith("--")), None); fmt = next((a[9:] for a in sys.argv if a.startswith("--format=")), None) or ([V["format"]] if isinstance(V.get("format"), str) else V.get("format") or ["9:16"])[0]
    W, H = {"9:16": (1080, 1920), "16:9": (1920, 1080), "1:1": (1080, 1080)}.get(fmt) or tuple(map(int, fmt.split("x"))); bad = {}
    bad["words"] = words(W, H, never + who, film.get("turns", [])); p, files = pictures(fps, [(c, 1) for c in film["cuts"]] + [(c["t"], .3 if c["what"] == "thump" else 1) for c in film["cues"] if c["what"] in ("page", "cut", "end", "thump")], round(film["seconds"] * fps)); bad["pictures"] = p; bad["privacy"], how = privacy(files, fps, never, who); says = ""
    if target: bad["the file"], says = thefile(Path(target), film, W, H); more, tone = ending(Path(target), film, V); bad["the file"] += more; says += f"; {tone}"
    for k, l in bad.items(): print(f"{k}: " + ("nothing found" if not l else f"{len(l)} to look at") + (f" ({how})" if k == "privacy" else f" ({says})" if k == "the file" else "")); [print("  - " + x) for x in l[:14]]; len(l) > 14 and print(f"  ... and {len(l) - 14} more")
