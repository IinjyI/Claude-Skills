"""The film's sound, made on this PC from nothing but arithmetic, so there is nothing to license: python tools/sound.py
It reads out/film.json (where scenes change, what is clicked, when a note appears) and video.json "sound":
  "sound": "bright"                                   a mood: bright, calm, drive, warm, cinematic, east
  "sound": { "mood": "warm", "tempo": 96, "key": 2, "tune": 3, "effects": 0.6, "music": 0.8 }      tune: another melody of the same mood; key: semitones up or down
  "sound": { "file": "music/song.mp3", "from": 12, "effects": 0.5 }       your own music, from its 12th second (use only what you have the rights to)
  "sound": { "mood": "calm", "voice": [{ "file": "voice/1.wav", "at": 0.5 }] }                     someone speaks: the music steps back
  "sound": { "mood": "drive", "add": [{ "file": "sound/engine.wav", "at": 0, "level": 0.5 }] }      sounds of your own beside the music: a machine, a street; level 1 is as loud as the music
  "sound": false                                      silent
and "outro": the tone under the last card. It belongs to the film's style and is the same sound in every film made in it, whatever the music before it:
  "outro": { "notes": "C5 G5 E5 C6", "at": [0, 0.6, 0.9, 1.2], "voice": "bell", "force": [1, 0.8, 0.8, 1.1], "chord": "C3 G3 E4 D5", "bass": "C2" }
      at: seconds after the card appears; voice: bell, wood, piano, string, synth; chord and bass are held below it; "lands": the second in which they and the drum come in (0)
      also "key": "C" or "Am" (else read off the chord), "drum": false, "glass": 0 to 1 (a bell an octave higher), "level": 1. The music moves into its key.
python tools/sound.py moods                         writes 14 seconds of every mood to out/moods, to choose from
python tools/sound.py outro [tone.json] [out.wav]   writes the outro tone alone: that of video.json, or the one in the file
"""
import json, re, subprocess, sys, wave
from pathlib import Path
import numpy as np

SR = 48000
rng = np.random.default_rng(7)
hz = lambda n: 440.0 * 2 ** ((n - 69) / 12)
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}
def m(name): return NOTE[name[:-1]] + 12 * (int(name[-1]) + 1)
def T(d): return np.arange(int(d * SR)) / SR


class Bus:
    def __init__(self, dur): self.n = int(dur * SR); self.b = np.zeros((self.n + SR * 6, 2))
    def add(self, x, t, gain=1.0, pan=0.0):
        i = int(round(t * SR)); x = np.asarray(x)
        if x.ndim == 1: a = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2
        if i < 0: x = x[-i:]; i = 0
        k = min(len(x), len(self.b) - i)
        if k > 0: self.b[i:i + k] += gain * x[:k]


def fade(x, a=.004, r=.02):
    n, i, j = len(x), max(1, int(a * SR)), max(1, int(r * SR)); e = np.ones(n); e[:i] = np.linspace(0, 1, i) ** .5 if a < .002 else .5 - .5 * np.cos(np.linspace(0, np.pi, i)); e[-j:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, j)); return x * e

_memo = {}
def once(f):
    def g(*a, **k):
        key = (f.__name__, a, tuple(sorted(k.items())))
        if key not in _memo: _memo[key] = f(*a, **k)
        return _memo[key]
    return g

@once
def saw(n, dur, hi=4000., lo=500., tau=.12, cents=0., top=48):
    """A saw whose brightness falls after the attack, built from its harmonics (so nothing aliases)."""
    t = T(dur); f = hz(n) * 2 ** (cents / 1200); cut = lo + (hi - lo) * np.exp(-t / tau); y = np.zeros_like(t); ph = 2 * np.pi * f * t + cents
    for k in range(1, min(top, int(15000 / f)) + 1): y += np.sin(k * ph) / k / np.sqrt(1 + (k * f / cut) ** 4)
    return y * .6

@once
def pad(notes, dur, cut=1400., attack=.35, release=.6):
    """A wide, slow chord: five slightly detuned saws for each note. Nothing in it reaches 9000 Hz, so it is made at half the rate and doubled at the end."""
    d = dur + release; n = int(d * SR) // 2 * 2; t = np.arange(n // 2) * 2 / SR; out = np.zeros((n // 2, 2)); g = np.random.default_rng(len(notes) + int(cut)); c = cut * (1 + .25 * np.sin(2 * np.pi * .13 * t + 1))
    for note in notes:
        u = ((hz(note) / c) ** 4).astype(np.float32)
        gains = [(1 / k / np.sqrt(1 + k ** 4 * u)).astype(np.float32) for k in range(1, min(22, int(9000 / hz(note))) + 1)]
        for v, cents in enumerate((-11, -5, 0, 6, 12)):
            z = np.exp(1j * (2 * np.pi * hz(note) * 2 ** (cents / 1200) * t + g.uniform(0, 6.28))).astype(np.complex64); w = np.ones_like(z); y = np.zeros(len(t), np.float32)
            for k in gains: w = w * z; y += w.imag * k
            q = ((v - 2) / 2 * .8 + 1) * np.pi / 4; out[:, 0] += y * np.cos(q); out[:, 1] += y * np.sin(q)
    out = np.fft.irfft(np.fft.rfft(out, axis=0), n, axis=0) * 2; t = np.arange(n) / SR; e = np.clip(t / attack, 0, 1) ** 1.5 * np.where(t > dur, .5 + .5 * np.cos(np.pi * np.clip((t - dur) / release, 0, 1)), 1)
    return out * e[:, None] / (5 * np.sqrt(len(notes)))

@once
def wood(n, dur=1.1, bright=1.0):
    """A wooden bar struck softly (marimba-like)."""
    t = T(dur); f = hz(n); y = np.sin(2 * np.pi * f * t) * np.exp(-t / (.42 * (440 / f) ** .4))
    y += .34 * bright * np.sin(2 * np.pi * 3.93 * f * t) * np.exp(-t / .075) + .13 * bright * np.sin(2 * np.pi * 9.2 * f * t) * np.exp(-t / .022)
    y += .10 * np.random.default_rng(int(n)).normal(size=len(t)) * np.exp(-t / .0035); return fade(y, .0008, .05)

@once
def bell(n, dur=2.6, soft=0.):
    """Glass: a few partials that are not quite harmonic."""
    t = T(dur); f = hz(n); y = np.zeros_like(t)
    for r, a, d in ((1, 1, 1.0), (2.0, .42, .62), (2.76, .26 * (1 - soft), .36), (4.07, .12 * (1 - soft), .2), (5.43, .10 * (1 - soft), .13)):
        if r * f < 17000: y += a * np.sin(2 * np.pi * r * f * t + r) * np.exp(-t / (d * .85))
    return fade(y * .7, .0015 + .02 * soft, .1)

@once
def bass(n, dur, grit=1.0):
    t = T(dur); f = hz(n); y = 1.0 * np.sin(2 * np.pi * f * t)
    c = 260 + 700 * np.exp(-t / .07)
    for k in range(2, 12): y += grit * .55 * np.sin(2 * np.pi * k * f * t) / k / np.sqrt(1 + (k * f / c) ** 4)
    return fade(np.tanh(1.3 * y) * .8, .006, min(.06, dur / 3))

@once
def kick(low=46., drop=105., tau=.17):
    t = T(.5); f = low + drop * np.exp(-t / .028); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau); y += .22 * np.random.default_rng(1).normal(size=len(t)) * np.exp(-t / .0022)
    return fade(np.tanh(1.5 * y) * .9, .0006, .08)

def band(x, lo, hi):
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR); g = 1 / (1 + (lo / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 6); return np.fft.irfft(X * (g if x.ndim == 1 else g[:, None]), len(x), axis=0)

@once
def hat(tau=.03, seed=2): t = T(tau * 8); return band(np.random.default_rng(seed).normal(size=len(t)), 7000, 15000) * np.exp(-t / tau)
@once
def snap():
    t = T(.35); e = sum(np.where(t >= d, np.exp(-(t - d) / .012), 0) for d in (0, .011, .023)) + 1.2 * np.where(t >= .03, np.exp(-(t - .03) / .07), 0)
    return band(np.random.default_rng(5).normal(size=len(t)), 900, 5200) * e
@once
def tick(n=84, tau=.02): t = T(.12); return fade(np.sin(2 * np.pi * hz(n) * t) * np.exp(-t / tau) + .25 * np.random.default_rng(int(n)).normal(size=len(t)) * np.exp(-t / .0015), .0005, .02)
@once
def boom(low=38., dur=1.6): t = T(dur); f = low + 34 * np.exp(-t / .09); return fade(np.tanh(1.4 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-t / .42), .003, .2)

def air(dur, f0, f1, width=.45, shape=.6, pan=(0, 0), seed=3):
    """Moving air: noise through a band that slides from f0 to f1."""
    n = int(dur * SR); g = np.random.default_rng(seed); win, hop = 2048, 512; w = np.hanning(win); out = np.zeros((n + win, 2)); fr = np.fft.rfftfreq(win, 1 / SR); x = g.normal(size=(n + win, 2))
    for i in range(0, n, hop):
        p = i / n; fc = f0 * (f1 / f0) ** p; r = np.exp(-.5 * (np.log2(np.maximum(fr, 20) / fc) / width) ** 2); pa = pan[0] + (pan[1] - pan[0]) * p; a = (pa + 1) * np.pi / 4
        for c, k in ((0, np.cos(a)), (1, np.sin(a))): out[i:i + win, c] += 1.3 * k * np.fft.irfft(np.fft.rfft(x[i:i + win, c] * w) * r, win) * w
    e = np.sin(np.pi * np.linspace(0, 1, n + win) ** shape) ** 2; out *= e[:, None]; return out / (np.abs(out).max() + 1e-9)

def swell(notes, dur, cut=2200): x = pad(tuple(notes), dur, cut, .02, .05)[::-1][-int(dur * SR):]; e = np.linspace(0, 1, len(x)) ** 2.4; return x * e[:, None]

def room(x, seconds=1.7, bright=5200, seed=11, pre=.018):
    g = np.random.default_rng(seed); n = int(seconds * 1.3 * SR); t = np.arange(n) / SR; ir = np.zeros((n, 2))
    for lo, hi, r in ((60, 500, 1.1), (500, 2500, 1.0), (2500, bright, .55)): ir += band(g.normal(size=(n, 2)), lo, hi) * np.exp(-6.9 * t / (seconds * r))[:, None]
    ir = np.concatenate([np.zeros((int(pre * SR), 2)), ir]); ir /= np.sqrt((ir ** 2).sum(0)); L = len(x) + len(ir); F = lambda a: np.fft.rfft(a, L, axis=0)
    return np.fft.irfft(F(x) * F(ir), L, axis=0)[:len(x)]

def echo(x, d, fb=.38, n=5):
    out = np.zeros_like(x); k = int(d * SR)
    for i in range(1, n + 1):
        y = x if i % 2 == 0 else x[:, ::-1]
        if i * k < len(x): out[i * k:] += fb ** i * y[:len(x) - i * k]
    return out

def duck(n, times, depth=.5, tau=.13):
    e = np.ones(n); t = np.arange(int(.7 * SR)) / SR; d = 1 - depth * np.exp(-t / tau) * np.clip(t / .004, 0, 1)
    for a in times: i = int(a * SR); k = min(len(d), n - i); e[i:i + k] = np.minimum(e[i:i + k], d[:k]) if k > 0 else e[i:i + k]
    return e[:, None]

def tone(y):
    """Less at the very bottom, more air on top."""
    Y = np.fft.rfft(y, axis=0); f = np.fft.rfftfreq(len(y), 1 / SR); up = lambda c, k: 1 / (1 + (c / np.maximum(f, 1)) ** k)
    db = -2.5 * (1 - up(75, 4)) + 2.0 * np.exp(-.5 * (np.log2(np.maximum(f, 1) / 2400) / .8) ** 2) + 8.0 * up(4200, 2.4)
    return np.fft.irfft(Y * (up(30, 6) * (1 - up(18500, 12)) * 10 ** (db / 20))[:, None], len(y), axis=0)

@once
def ep(n, dur=1.8, bite=1.0):
    """An electric piano: a soft hammer with a small bell inside."""
    t = T(dur); f = hz(n); r = 14 if 14 * f < 14000 else 7; mod = 1.05 * bite * np.exp(-t / .30) * np.sin(2 * np.pi * f * t) + .16 * bite * np.exp(-t / .06) * np.sin(2 * np.pi * r * f * t)
    return fade(np.sin(2 * np.pi * f * t + mod) * np.exp(-t / (330 / f) ** .4), .002, min(.15, dur / 3))
@once
def string(n, dur=1.5, bright=1.0):
    """A plucked string, close to the bridge."""
    t = T(dur); f = hz(n); y = np.zeros_like(t)
    for k in range(1, min(30, int(13000 / f)) + 1): y += np.sin(2 * np.pi * k * f * t * (1 + .00012 * k * k) + k) * np.sin(np.pi * k * .11) * k ** -.7 * np.exp(-t * (1.8 + .075 * k * k / bright))
    return fade(y * .55, .0008, .08)
@once
def skin(kind):
    """A frame drum: doum in the middle, tek on the rim."""
    t = T(.5); g = np.random.default_rng(31).normal(size=len(t))
    if kind == "doum": return fade(np.sin(2 * np.pi * np.cumsum(72 + 46 * np.exp(-t / .02)) / SR) * np.exp(-t / .16) + .10 * band(g, 300, 1800) * np.exp(-t / .03), .001, .08)
    return fade(.9 * band(g, 1800, 7500) * np.exp(-t / .03) + .35 * np.sin(2 * np.pi * 540 * t) * np.exp(-t / .028), .0006, .05)
@once
def blip(n):
    """A message arrives: a short note that jumps up."""
    t = T(.17); f = hz(n) * (.62 + .38 * (1 - np.exp(-t / .016))); return fade(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .042) + .3 * np.sin(4 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .02), .0012, .04)

ROOT = Path(__file__).resolve().parent.parent
TRIADS = {"": (0, 4, 7), "m": (0, 3, 7), "maj7": (0, 4, 7, 11), "m7": (0, 3, 7, 10), "7": (0, 4, 7, 10), "add9": (0, 4, 7, 14), "madd9": (0, 3, 7, 14), "sus2": (0, 2, 7), "5": (0, 7, 12)}
def chord(name):
    """'Am7' -> (its bass note, four notes in the middle of the keyboard)"""
    r = name[:2] if name[1:2] in ("#", "b") else name[0]; kind = name[len(r):]; root = NOTE[r[0]] + (1 if r[1:] == "#" else -1 if r[1:] == "b" else 0); iv = list(TRIADS[kind]) + ([12] if len(TRIADS[kind]) < 4 else [])
    ns = sorted(((root + i - 53) % 12) + 53 if i < 12 else ((root + i - 60) % 12) + 60 for i in iv); return 31 + (root - 7) % 12, tuple(ns[:4])               # the bass stays above 49 Hz: these films are heard on phones
PENTA = {"major": (0, 2, 4, 7, 9), "minor": (0, 3, 5, 7, 10), "hijaz": (0, 1, 4, 5, 7, 8, 11)}

# what a mood is: how fast, its chords (one a bar; the second row takes turns with the first), its scale, and who plays
MOODS = {
    "bright":    dict(bpm=(106, 122), songs=[["C", "Am7", "Fadd9", "G"], ["Fadd9", "G", "Am7", "C"], ["C", "G", "Am7", "Fadd9"], ["Am7", "Fadd9", "C", "G"]], scale=("major", 0), lead="wood", chords="ep", drums="four", bass=(0, 3, 6, 8, 11, 14), pad=1500),
    "calm":      dict(bpm=(76, 92), songs=[["Fmaj7", "C", "Am7", "G"], ["Cmaj7", "Am7", "Fmaj7", "G"], ["Dm7", "Am7", "Fmaj7", "C"]], scale=("major", 0), lead="bell", chords="broken", drums="soft", bass=(0, 8), pad=1100),
    "drive":     dict(bpm=(118, 130), songs=[["Am", "F", "C", "G"], ["Am", "C", "G", "F"], ["F", "G", "Am", "Am"], ["Dm", "F", "Am", "G"]], scale=("minor", 9), lead="saw", chords="arp", drums="four", bass=(0, 2, 4, 6, 8, 10, 12, 14), pad=1700),
    "warm":      dict(bpm=(86, 102), songs=[["Fmaj7", "Em7", "Dm7", "Cmaj7"], ["Dm7", "G7", "Cmaj7", "Am7"], ["Am7", "Dm7", "Fmaj7", "Em7"]], scale=("major", 0), lead="ep", chords="ep", drums="lazy", bass=(0, 5, 8, 14), pad=900, swing=.16),
    "cinematic": dict(bpm=(72, 90), songs=[["Am", "F", "Dm", "E5"], ["Dm", "Bb", "F", "A5"], ["Am", "C", "G", "F"]], scale=("minor", 9), lead="bell", chords="pulse", drums="big", bass=(0,), pad=1300),
    "east":      dict(bpm=(96, 112), songs=[["D5", "D5", "Eb", "D5"], ["D5", "Gm", "Eb", "D5"], ["Gm", "Eb", "D5", "D5"]], scale=("hijaz", 2), lead="string", chords="string", drums="skin", bass=(0, 6, 8), pad=1000),
}

def fit(lo, hi, marks, most):
    """The tempo, and where its first beat falls, at which the film's own events come nearest to beats."""
    best = (1e9, (lo + hi) / 2, 0)
    for bpm in np.arange(lo, hi + .01, .25):
        b = 60 / bpm
        for o in np.arange(0, b, b / 24):
            s = sum(w * min(.16, abs((t - o + b / 2) % b - b / 2)) ** 2 for t, w in marks) + 1e-7 * abs(bpm - (lo + hi) / 2)
            if s < best[0]: best = (s, bpm, o)
    return best[1], best[2]

# ---------- the outro tone: one for each style, note for note the same sound under every last card ----------
VOICES = {"bell": lambda n: bell(n, 2.8, .15), "wood": lambda n: wood(n, 1.8, .95), "piano": lambda n: ep(n, 2.2, .9), "string": lambda n: string(n, 2.0, 1.0), "synth": lambda n: fade(saw(n, 1.5, 5200, 520, .28), .003, .4)}
FLATS = {"Db": "C#", "Eb": "D#", "Gb": "F#", "Ab": "G#", "Bb": "A#"}
def pitches(x):
    """'C5 Bb4' -> the numbers of these notes"""
    out = []
    for n in x.replace(",", " ").split() if isinstance(x, str) else x or []:
        if not re.fullmatch(r"[A-G][#b]?\d", n): sys.exit(f"The outro tone has a note that does not exist: {n}. Notes are written like C5, F#4, Bb3.")
        out.append(m(FLATS.get(n[:-1], n[:-1]) + n[-1]))
    return out
def card(film): D = film["seconds"]; return next((c["t"] for c in film["cues"] if c["what"] == "end"), D - 3.2 if D > 8 else D - 1.5)          # when the last card comes
def keyof(o):
    """the key a tone stands in: its root (0 is C), and "major", "minor" or, if it has no third, "open" (then it closes music in either)"""
    k = re.match(r"([A-G][#b]?)\s*(m(?!aj)|min)?", str(o.get("key") or "")); tones = pitches(o["notes"]) + pitches(o.get("chord")); low = (pitches(o.get("bass")) + pitches(o.get("chord")) or tones)[0] % 12; has = {n % 12 for n in tones}
    root = NOTE[FLATS.get(k[1], k[1])] if k else low; return root, "minor" if k and k[2] or (root + 3) % 12 in has and (root + 4) % 12 not in has else "major" if (root + 4) % 12 in has else "open"
def meet(o, scale, tonic):
    """how far the music moves so that it comes home where the tone begins: into its key, or into the one that shares its notes"""
    root, kind = keyof(o); want = root + {("major", "minor"): 3, ("minor", "major"): 9, ("hijaz", "minor"): 7}.get((scale, kind), 0); return (want - tonic + 5) % 12 - 5
def outro(o):
    """The tone alone, beginning with the last card. It is made without looking at the film, so it cannot come out differently from one film to the next."""
    notes = pitches(o["notes"]); at = [float(a) for a in o.get("at") or [.3 * i for i in range(len(notes))]]; force = [float(f) for f in o.get("force") or [1] * len(notes)]; lands = float(o.get("lands", 0)); voice = o.get("voice", "bell"); glass = float(o.get("glass", .5))
    if voice not in VOICES: sys.exit(f"There is no voice '{voice}' for an outro tone. Take one of: {', '.join(VOICES)}")
    if not notes or len(at) != len(notes) or len(force) != len(notes): sys.exit("An outro tone needs as many times (at) and strengths (force) as it has notes.")
    L = max(at[-1], lands) + 3.4; dry, wet = Bus(L), Bus(L); chord_ = pitches(o.get("chord"))
    for i, n in enumerate(notes):
        x = VOICES[voice](n); x = x / loud(x[:int(.3 * SR)]) * .11 * force[i]; dry.add(x, at[i], 1, (-.3, .25, -.1, .1)[i % 4]); wet.add(x, at[i], 1)          # every voice as loud as the others
        if glass: wet.add(bell(n + 12, 2.6, .35), at[i], .18 * glass * force[i])
    if chord_: wet.add(pad(tuple(chord_), 3.0, 1500, .05, .9), lands, .5)
    if chord_ and lands > .3: wet.add(swell([n + 12 for n in chord_], lands, 2400), 0, .22)                                                                       # it leans forward until it lands
    for n in pitches(o.get("bass"))[:1]: dry.add(bass(n, 3.0, .5), lands, .38)
    if o.get("drum", True): dry.add(boom(34, 2.2), lands, .5); dry.add(kick(45, 95, .16), lands, .5)
    y = tone(dry.b + .6 * room(wet.b, 1.7)); i = int(lands * SR); return y / loud(y[i:i + 2 * SR]) * .155 * float(o.get("level", 1))

def arrange(mood, film, opt, end=None):
    M = MOODS[mood]; D = film["seconds"]; cues = film["cues"]; last = card(film); tune = int(opt.get("tune", sum(map(ord, film.get("title", ""))) % 7)); up = int(opt.get("key", (0, 2, -2, 3, -1, 1, 4)[tune % 7]))
    marks = [(c, 3) for c in film["cuts"]] + [(c["t"], 2 if c["what"] in ("hit", "page", "flood") else 1) for c in cues if c["what"] in ("note", "page", "hit", "flood", "pop", "thump")] + [(last, 6)]
    lo, hi = (opt["tempo"],) * 2 if opt.get("tempo") else M["bpm"]; bpm, o = fit(lo, hi, marks, D); B = 60 / bpm; BAR = 4 * B; Q = B / 4; sw = M.get("swing", 0) * Q
    dry, wet, low = Bus(D), Bus(D), Bus(D); songs = [M["songs"][(tune + i) % len(M["songs"])] for i in range(len(M["songs"]))]; scale, tonic = M["scale"]; steps = PENTA[scale];  r = np.random.default_rng(100 + tune)
    # the last beat before the closing card is a downbeat of its own; bars are counted back from there, so the music arrives when the card does
    n = max(1, int(np.ceil((last - .01) / BAR))); first = last - n * BAR; starts = [first + i * BAR for i in range(n)]; rise = starts[int(n * .7)] if n > 40 else 1e9; lift = lambda t: up + (2 if t >= rise - .01 else 0)                 # a long film moves up a tone for its last third
    if end: up = meet(end, scale, tonic) - (2 if n > 40 else 0)
    sc = lambda k, t: (lambda q: (72 if q < 6 else 60) + q)((tonic + lift(t)) % 12) + steps[k % len(steps)] + 12 * (k // len(steps)); intro = min(n - 1, 1 if D < 24 else 2)
    level = []
    for i in range(n):                                            # 0 the opening, 1 half the band, 2 everybody, 3 a rest in the middle of a long film
        k = i - intro; level.append(0 if k < 0 else 1 if k < (1 if D < 24 else 2) else 3 if n > 20 and k % 16 in (14, 15) and i < n - 4 else 2)
    motif = [[(0, 0), (3, 1), (6, 2), (10, 1), (12, 3)], [(0, 2), (4, 1), (6, 0), (11, 2)], [(2, 1), (6, 3), (8, 2), (12, 0), (14, 1)], [(0, 3), (3, 2), (6, 1), (8, 0), (14, 2)]]; r.shuffle(motif)
    kicks = []
    for i, t0 in enumerate(starts):
        lv = level[i]
        if lv in (1, 2): kicks += [t0 + b * B for b in {"four": (0, 1, 2, 3) if lv == 2 else (0, 2), "lazy": (0, 1.75, 2.5) if lv == 2 else (0, 2), "big": (0, 2.5) if lv == 2 else (0,), "soft": (0, 2) if lv == 2 else ()}.get(M["drums"], ()) if 0 <= t0 + b * B < last - B * .9]
    for i, t0 in enumerate(starts):
        lv = level[i]; part = max(0, i - intro) // 8; song = songs[part % len(songs)]; root, notes = chord(song[i % len(song)]); root = 31 + (root + lift(t0) - 31) % 12; notes = tuple(x + lift(t0) for x in notes); full = lv == 2; end_ = i == n - 1
        p = pad(notes, BAR, {0: M["pad"] * .5, 1: M["pad"] * .8, 2: M["pad"], 3: M["pad"] * .55}[lv], .7 if i == 0 else .06, .5); dk = [k - t0 for k in kicks if 0 <= k - t0 < BAR]; dry.add(p * duck(len(p), dk, .5), t0, (.13, .21, .26, .20)[lv]); wet.add(p, t0, (.17, .26, .32, .28)[lv])
        for s in range(16):
            a = t0 + s * Q + (sw if s % 2 else 0)
            if a < -.02 or a > last - .02: continue
            quiet = end_ and s >= 12                              # a breath before the card
            if lv in (1, 2) and s in M["bass"] and not quiet: low.add(bass(root + (12 if s in (6, 14) and M["drums"] == "four" else 0), {"calm": 1.6, "cinematic": 2.2, "warm": .42, "east": .5}.get(mood, .22), .8), a, {"calm": .30, "cinematic": .30, "east": .34}.get(mood, .40) * (1 if full else .72))
            # the chords
            if M["chords"] == "ep" and lv and s in ((2, 6, 10, 14) if M["drums"] == "four" else (0, 7, 10)) and not quiet:
                for j, k in enumerate(notes): y = ep(k + 12, .5 if M["drums"] == "four" else 1.1, .9); dry.add(y, a + j * .004, .074 if full else .052, -.45 + .3 * j); wet.add(y, a, .03)
            if M["chords"] == "broken" and s % 2 == 0 and not (lv == 0 and s % 4): k = notes[(0, 2, 1, 3, 2, 3, 1, 2)[s // 2]] + 12; y = ep(k, 1.6, .6); g = (.17 if s % 8 == 0 else .115) * (1 if lv else .7); dry.add(y, a, g, .4 * np.sin(s)); wet.add(y, a, g * .7)
            if M["chords"] == "arp" and not quiet: k = notes[(0, 2, 1, 3, 2, 0, 3, 1)[s % 8]] + 12 + (12 if s % 8 == 4 and full else 0); y = saw(k, .30, 5200 if full else 1500 + 2500 * i / n, 560, .09); g = (.115, .06, .085, .06)[s % 4] * (1 if lv else .8); dry.add(y, a, g, .45 * (-1) ** s); wet.add(y, a, g * .7, -.45 * (-1) ** s)
            if M["chords"] == "pulse" and s % 2 == 0 and lv: y = saw(root + 12, .34, 1300, 260, .1); dry.add(y, a, .16 if s % 8 == 0 else .095, .25 * (-1) ** (s // 2)); wet.add(y, a, .07)
            if M["chords"] == "string" and s in ((0, 3, 6, 8, 11, 14) if full else (0, 6, 10)) and not quiet: k = notes[(0, 1, 2, 1, 3, 1)[(s * 5) % 6]] + (0 if s % 4 else -12); y = string(k, .7, .8); dry.add(y, a, .12 if lv else .08, .3); wet.add(y, a, .07)
            # the tune: a short figure, answered an octave or a step away
            for q, k in motif[(i // 2 + part) % 4] if (full or lv == 3 or i % 2) else []:
                if q != s or quiet: continue
                x = sc(k + (i % 2) * (1 if part % 2 else -1) + (2 if i % 4 == 3 else 0), t0); y = {"wood": lambda: wood(x, .7, 1.05), "bell": lambda: bell(x, 2.2, .45), "saw": lambda: saw(x, .5, 4200, 620, .13), "ep": lambda: ep(x, 1.2, .8), "string": lambda: string(x, 1.1, 1.0)}[M["lead"]](); g = {"wood": .22, "bell": .12, "saw": .085, "ep": .16, "string": .20}[M["lead"]] * (1 if lv == 2 else .7); dry.add(y, a, g, .35 * np.sin(1.3 * s + i)); wet.add(y, a, g * .8)
            # the drums
            if quiet or not lv or lv == 3: continue
            if M["drums"] == "four":
                if full or s % 2 == 0: dry.add(hat(.05 if s % 4 == 2 else .013, s % 3), a, .095 if s % 4 == 2 else .036 if s % 2 == 0 else .02, .25)
                if s in (4, 12) and full: dry.add(snap(), a, .14); wet.add(snap(), a, .10)
            elif M["drums"] == "lazy":
                if s % 2 == 0: dry.add(hat(.02 if s % 4 else .012, s % 3), a, .055 if s % 4 == 2 else .032, .3)
                if s in (4, 12): dry.add(snap(), a, .13 if full else .08); wet.add(snap(), a, .10)
            elif M["drums"] == "soft" and full and s % 2 == 0: dry.add(hat(.03, s % 3), a, .028 if s % 4 else .045, .35)
            elif M["drums"] == "big" and full and s % 2 == 0: dry.add(tick(76 if s % 8 else 83, .012), a, .055, .5 * (-1) ** (s // 2)); wet.add(tick(76, .012), a, .05)
            elif M["drums"] == "skin":
                k = {0: "doum", 2: "tek", 6: "tek", 8: "doum", 12: "tek", 14: "tek" if full else "", 15: "tek" if full else ""}.get(s, "")
                if k: dry.add(skin(k), a, .52 if k == "doum" else .19 if s < 14 else .12, 0 if k == "doum" else .25); wet.add(skin(k), a, .10)
    for k in kicks: dry.add(kick(45 if M["drums"] != "big" else 40, 100 if M["drums"] == "four" else 70, .16 if M["drums"] != "big" else .24), k, {"four": .52, "lazy": .46, "big": .6, "soft": .22}[M["drums"]])
    if M["drums"] == "big":
        for i, t0 in enumerate(starts):
            if level[i] == 2 and i % 2 == 0 and t0 > 0: dry.add(boom(34, 2.0), t0, .42); wet.add(boom(34, 2.0), t0, .2)
    dry.add(low.b[:low.n] * duck(low.n, kicks, .55, .1), 0)
    # into the card, and home
    up_ = min(BAR, 2.2); fin = lift(last - .1); wet.add(swell([x + 12 + fin for x in chord(songs[0][0])[1]], up_, 2600), last - up_, .28); dry.add(air(up_ * .8, 350, 5200, .55, 1.6, (-.4, .4), 9), last - up_ * .8, .09)
    base = 60 + (tonic + fin) % 12 - (12 if (tonic + fin) % 12 > 7 else 0); low_ = base - 24 if base - 24 > 27 else base - 12
    if not end:                                                   # no tone of its own: the music simply comes home, on one long note and its chord
        y = {"wood": wood, "string": string}.get(M["lead"], bell)(base + 12, 1.8 if M["lead"] in ("wood", "string") else 2.6); dry.add(y, last, .20, -.1); wet.add(y, last, .20); wet.add(pad(tuple(base + x for x in ((0, 7, 16, 19) if scale != "minor" else (0, 7, 15, 19))), max(1.2, D - last), 1500, .05, .8), last, .5); dry.add(boom(34, 2.2), last, .5); dry.add(kick(45, 95, .16), last, .5); dry.add(bass(low_, max(1.0, min(3.4, D - last)), .5), last, .38)
    elif float(end.get("lands", 0)) > .25: dry.add(kick(45, 95, .16), last, .42); dry.add(bass(low_, .5, .6), last, .30)                        # the tone lands later: the music still gets its last beat
    return dry, wet, lambda t, k=0: sc(k + (0, 2, 1, 3, 4)[int(t * 7) % 5], t), f"{mood}, {bpm:.1f} beats a minute, tune {tune}, {up:+d} semitones"

def effects(film, tone_at, g=1.0):
    """What is seen is heard: softly, and in the music's own scale."""
    D = film["seconds"]; dry, wet = Bus(D), Bus(D); seen = {}
    def put(y, a, v, pan=0, w=.5): dry.add(y, a, v * g, pan); wet.add(y, a, v * g * w, pan)
    for i, c in enumerate(film["cues"]):
        k, a, z = c["what"], c["t"], c.get("to"); n = seen[k] = seen.get(k, 0) + 1; side = (-.4, .4)[n % 2]
        if k == "click": put(tick(96), a, .26, .2, .2); put(wood(tone_at(a) + 12, .5, 1.2), a + .02, .10, .2)
        elif k == "note": put(bell(tone_at(a, n), 1.7, .25), a + .12, .11, side, 1.1); put(tick(88, .012), a + .12, .10, side, .3)
        elif k == "ride": d = min(3.0, max(.5, (z or a + 1.2) - a)); put(air(d, 420, 1500, .7, .8, (0, .2), 20 + n), a, .035, 0, .6)
        elif k == "page": put(air(.55, 500, 5200, .6, .6, (-.5, .5), 60 + n), a - .08, .12); put(boom(50, .6), a + .04, .20, 0, .3)
        elif k in ("cut", "swipe"): put(air(.42, 600, 3600, .6, .55, (-.8 * side, .8 * side), 80 + n), a - .10, .075 if k == "cut" else .09)
        elif k == "flood": put(air(.8, 260, 5200, .6, .7, (0, side), 100 + n), a - .02, .12); put(boom(38, 1.4), a, .26, 0, .4)
        elif k == "pop": put(wood(tone_at(a, n), .6, 1.1), a, .16, side, .6)
        elif k == "thump": put(boom(48, .6), a, .26, 0, .3); put(band(np.random.default_rng(n).normal(size=int(.09 * SR)), 500, 3000) * np.exp(-T(.09) / .02), a, .07)
        elif k == "tick": put(blip(tone_at(a, n) + 12), a, .13, side, .5); put(tick(100), a, .10, side, .2)
        elif k == "type":
            for q in np.arange(a, z or a + .8, .062): put(tick(92 + int(q * 97) % 5, .008), q, .07, .1, .2)
        elif k == "count":
            z = z or a + 1; m_ = max(4, int((z - a) / .055))
            for q in range(m_): u = 1 - (1 - q / m_) ** 1.8; put(tick(80 + int(14 * u), .010), a + (z - a) * u, .055, side * .5, .3)
            put(bell(tone_at(z, n), 1.6, .2), z, .12, side, 1.0)
        elif k == "hit": put(boom(36, 1.8), a, .45, 0, .4); [put(bell(tone_at(a, j * 2), 2.2, .15), a + j * .012, .10, -.3 + .3 * j, 1.1) for j in range(3)]
        elif k == "alarm": [put(fade(np.sin(2 * np.pi * hz(x) * T(.15)) + .25 * np.sin(4 * np.pi * hz(x) * T(.15)), .004, .03), a + j * .16, .12, 0, .6) for j, x in enumerate((88, 81, 88, 81))]
        elif k == "swell": d = (z or a + 1.2) - a; wet.add(swell([tone_at(a, 0), tone_at(a, 2), tone_at(a, 4)], d, 2600), a, .34 * g)
    return dry, wet

def read(file, start=0, long=None):
    f = Path(file) if Path(file).is_absolute() else ROOT / file
    if not f.exists(): sys.exit(f"There is no sound file {f}")
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(start), "-i", str(f), *(["-t", str(long)] if long else []), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout; return np.frombuffer(raw, "<f4").reshape(-1, 2).astype(float)
def loud(x): return float(np.sqrt((x ** 2).mean()) + 1e-9)

def master(y, D, path, tail=.8):
    n = int(round(D * SR)); y = y[:n]; t = np.arange(n) / SR; y = y * np.where(t > D - tail, .5 + .5 * np.cos(np.pi * np.clip((t - D + tail) / tail, 0, 1)), 1)[:, None]; y /= np.percentile(np.abs(y), 99.97) + 1e-9; y = np.tanh(y * .95) * .86
    y += (np.random.default_rng(1).random(y.shape) - np.random.default_rng(2).random(y.shape)) / 32768; path = Path(path); path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes())
    return y

def make(film, opt, path, end=None):
    D = film["seconds"]; last = card(film); end = end if isinstance(end, dict) and end.get("notes") else None; opt = {"mood": opt} if isinstance(opt, str) else dict(opt or {}); fx = float(opt.get("effects", 1.0))
    if opt.get("file"):
        x = read(opt["file"], opt.get("from", 0), D); y = np.zeros((int(D * SR) + SR * 6, 2)); y[:len(x)] = x[:len(y)] / loud(x) * .12; y[:int(.08 * SR)] *= np.linspace(0, 1, int(.08 * SR))[:, None]; tone_at, says = (lambda t, k=0: 72 + (0, 4, 7, 12, 16)[k % 5]), f"your own music, {opt['file']}"
        if len(x) < D * SR - SR: says += f" (it is over after {len(x) / SR:.1f} s; the film lasts {D:.1f} s)"
        if end: t = np.arange(len(y)) / SR; y *= (.5 + .5 * np.cos(np.pi * np.clip((t - last + .7) / .8, 0, 1)))[:, None]                      # nobody knows its key: it is gone when the tone begins
    else:
        mood = opt.get("mood", "bright"); mood in MOODS or sys.exit(f"There is no mood '{mood}'. Take one of: {', '.join(MOODS)}"); dry, wet, tone_at, says = arrange(mood, film, opt, end); y = tone(dry.b + .6 * room(wet.b, 2.4 if mood in ("calm", "cinematic") else 1.7)); y = y / loud(y[:int(D * SR)]) * .12
    y = y * float(opt.get("music", 1.0))
    if end: x = outro(end); i = int(round(last * SR)); k = min(len(x), len(y) - i); y[i:i + k] += x[:k]; says += f", outro tone {' '.join(end['notes'].split() if isinstance(end['notes'], str) else end['notes'])} at {last:.2f} s"
    if fx > 0: d, w = effects(film, tone_at, fx); y = y + (d.b + .6 * room(w.b, 1.4)) * 1.35
    for part in opt.get("add") or []:
        x = read(part["file"], part.get("from", 0)); i = int(part.get("at", 0) * SR); k = min(len(x), len(y) - i); top = np.abs(x).max(1); y[i:i + k] += x[:k] / loud(x[top > .02 * top.max()]) * .12 * float(part.get("level", .5)); says += f", with {Path(part['file']).stem}"
    if opt.get("voice"):
        v = np.zeros_like(y)
        for part in opt["voice"] if isinstance(opt["voice"], list) else [{"file": opt["voice"], "at": 0}]: x = read(part["file"]); i = int(part.get("at", 0) * SR); k = min(len(x), len(v) - i); v[i:i + k] += x[:k] / (loud(x) + 1e-9) * .16
        e = np.convolve(np.abs(v).max(1), np.ones(2400) / 2400, "same") > .012; e = np.convolve(e.astype(float), np.hanning(int(.5 * SR)) / np.hanning(int(.5 * SR)).sum(), "same"); y = y * (1 - .68 * np.clip(e * 1.6, 0, 1))[:, None] + v; says += ", with a voice"
    master(y, D, path); return says

if __name__ == "__main__":
    if sys.argv[1:2] == ["outro"]:
        o = json.loads(Path(sys.argv[2]).read_text("utf8")) if len(sys.argv) > 2 else json.loads((ROOT / "video.json").read_text("utf8")).get("outro"); o or sys.exit("video.json has no outro tone."); y = outro(o); y = np.concatenate([np.zeros((int(.12 * SR), 2)), y]); D = max(float(a) for a in [o.get("lands", 0), *(o.get("at") or [1])]) + 3.1; master(y, D, sys.argv[3] if len(sys.argv) > 3 else ROOT / "out/outro.wav"); sys.exit()
    V = json.loads((ROOT / "video.json").read_text("utf8")); film = json.loads((ROOT / "out/film.json").read_text("utf8")) if (ROOT / "out/film.json").exists() else {"seconds": 14.0, "cuts": [], "cues": []}; film["title"] = V.get("title", "")
    if sys.argv[1:] == ["moods"]:
        keep = 14.0; short = {**film, "seconds": min(keep, film["seconds"]), "cuts": [c for c in film["cuts"] if c < keep], "cues": [c for c in film["cues"] if c["t"] < keep - 3 and c["what"] != "end"]}
        for mood in MOODS: print(f"out/moods/{mood}.wav:", make(short, mood, ROOT / f"out/moods/{mood}.wav", V.get("outro")), flush=True)
    elif V.get("sound") is False: print("video.json says: no sound"); (ROOT / "out/sound.wav").unlink(missing_ok=True)
    else: print("out/sound.wav:", make(film, V.get("sound", "bright"), ROOT / "out/sound.wav", V.get("outro")), f"- {film['seconds']:.1f} s, {len(film['cues'])} events")
