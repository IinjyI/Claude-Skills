"""Contact sheets and comparisons.
python tools/sheet.py sheet <folder of pictures> <out.jpg> [columns] [width of each] [every how many]      labels.json in the folder gives the captions
python tools/sheet.py film <film.mp4> <out.jpg> [seconds between pictures] [columns] [width of each]
python tools/sheet.py seam <folder> <number of the last picture before the seam>          says something only if two parts do not fit together"""
import io, json, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

def lay(pics, out, cols, wide):
    f = ImageFont.truetype("segoeui.ttf", 15) if sys.platform == "win32" else ImageFont.load_default(); w0, h0 = pics[0][0].size; high = round(wide * h0 / w0); rows = -(-len(pics) // cols)
    s = Image.new("RGB", (cols * (wide + 8) + 8, rows * (high + 30) + 8), (24, 25, 30)); d = ImageDraw.Draw(s)
    for i, (im, cap) in enumerate(pics): x, y = 8 + i % cols * (wide + 8), 8 + i // cols * (high + 30); s.paste(im.convert("RGB").resize((wide, high), Image.LANCZOS), (x, y)); d.text((x + 2, y + high + 3), cap[: max(8, wide // 8)], font=f, fill=(225, 226, 232))
    s.save(out, quality=88); print(f"{len(pics)} pictures: {out}")

mode = sys.argv[1]
if mode == "sheet":
    d = Path(sys.argv[2]); files = sorted(p for p in d.glob("*.jpg")); names = json.loads((d / "labels.json").read_text("utf8")) if (d / "labels.json").exists() else [p.stem for p in files]
    if not files: sys.exit("no pictures in " + str(d))
    lay([(Image.open(p), n) for p, n in list(zip(files, names))[:: int(float(sys.argv[6])) if len(sys.argv) > 6 else 1]], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 6, int(sys.argv[5]) if len(sys.argv) > 5 else 360)
elif mode == "film":
    src, out, every, cols, wide = sys.argv[2], sys.argv[3], float((sys.argv + ["1"])[4] if len(sys.argv) > 4 else 1), int(sys.argv[5]) if len(sys.argv) > 5 else 8, int(sys.argv[6]) if len(sys.argv) > 6 else 300
    w, h = map(int, subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height", "-of", "csv=p=0", src], capture_output=True, text=True).stdout.strip().split(",")[:2]); hh = round(wide * h / w / 2) * 2; wide = wide // 2 * 2
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", f"fps={1 / every}:round=up,scale={wide}:{hh}:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout; a = np.frombuffer(raw, np.uint8).reshape(-1, hh, wide, 3)
    lay([(Image.fromarray(x), f"{i * every:.1f} s") for i, x in enumerate(a)], out, cols, wide)
elif mode == "seam":
    d, n = Path(sys.argv[2]), int(sys.argv[3]); a = [np.asarray(Image.open(d / f"{k:05d}.jpg").convert("RGB").resize((480, 300)), np.int16) for k in range(n - 2, n + 4)]; g = [float(np.abs(a[i + 1] - a[i]).mean()) for i in range(5)]
    if g[2] > 1.5 + 2.5 * max(g[0], g[1], g[3], g[4]): print(f"the two browsers disagree at picture {n}: a jump of {g[2]:.1f} where the neighbours change by {max(g[0], g[1], g[3], g[4]):.1f}. Film again with one browser: node tools/record.mjs film 1")
