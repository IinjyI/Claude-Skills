---
title: MeasureSoft
for:
 - measuresofteg.com
 - D:/MOS/Projects
made-from:
 - D:/MOS/Projects/MeasureSoft-Videos/SCADAML.mp4
 - D:/MOS/Projects/MeasureSoft-Videos/Drilling Log.mp4
 - D:/MOS/Projects/MeasureSoft-Videos/Gas Monitor.mp4
 - D:/MOS/Projects/MeasureSoft-Videos/PPE Monitor.mp4
 - D:/MOS/Projects/MeasureSoft-Videos/Odoo.mp4
 - D:/MOS/Projects/MeasureSoft-Videos/HR Portal.mp4
 - measuresofteg.com
made: 2026-12-31
---

# MeasureSoft

> The program's real screens, large, on one even ground, with one plain sentence each. Something taken from the subject itself sweeps across at every cut, and every film ends on the same card and the same four notes.

![What it looks like](measuresoft/look.jpg)

SCADAML and Drilling Log are the measure: when in doubt, do what those two do. People see these films in a row and expect one series.

## Picture

- **Ground**: one even colour. No gradient, no light, no dots, no panels drawn by the film. Nearly black (`#080d12`) where the program is dark itself; another dark colour taken from the subject where that says more (the Drilling Log stands on dark earth, `#271d11`). A scene on a light ground only when the program's light mode is what it is about.
- **One accent a film**, taken from the subject: turquoise for SCADAML, amber for the Gas Monitor, high-visibility yellow for the PPE Monitor, orange for the Drilling Log. It marks one line, one figure and the product's name. Every other colour on screen belongs to the program.
- **Letters**: Bahnschrift, semibold, upright, in normal small and capital letters. The sentence is 96 px high on a film of 1920 x 1080 and stands at the upper left (120, 130) or below the picture, nearly white. Under it at most one grey line of 38 px with one fact. A small grey label only where a thing has to be named.
- **The real screen is the picture**: it takes two thirds of the frame or more, 1600 px wide with a thin edge, or the whole width with the sentence below it. First a part so near that one gauge or one curve fills the frame, then the whole screen.
- Three layouts take turns: sentence above a large screen; sentence at the left and the detail at the right; picture over the full width with the sentence below. Never the same one twice in a row.

## Movement

- **One movement a film, taken from its subject.** It opens the film, makes every cut and comes back once more along the bottom of the last card: the line a sensor draws (SCADAML), the layers of rock (Drilling Log), the peak of a gas (Gas Monitor), the frame of a camera (PPE Monitor), falling squares (Odoo).
- The program is seen working: figures run, needles turn, curves are drawn, lists scroll. A screen never just stands there.
- The camera stands still. No zooming in, no turning, no drawn hands.
- A sentence rises out of a line in 0.4 s and then stands still until it is read. A scene stays 2.4 to 4 s, the longest 6 s.

## Words

- One sentence a scene, three to six words, with a full stop. It says what somebody can do or what they get: "Build the screen your crew needs." "Know when a limit is crossed." "Six pictures in a row, then it counts."
- The film opens with a pair: first the trouble or the question, then the product's name with the answer. "A rig never stops talking. / SCADAML puts it on one screen." "What came up with the mud? / Gas Monitor names it."
- The grey line holds one fact that can be checked: "High and low limits, warnings and sound, on up to 256 alarm channels."
- No praise ("powerful", "smart", "next generation"), no promises, no developer's name, not even in the file name.

## Music

Calm and technical, 90 to 106 beats a minute, its loudest moments on the cuts. Each film has a lead instrument of its own (a soft saw, wood, a bell, an electric piano). A soft swish at a cut, small ticks where figures run.

## Outro tone

C5 G5 E5 C6 on a bell: up, down, up, the way the line of the company's mark runs. It starts as the mark is drawn, the fourth note comes 1.2 s later, and a low C with an open chord carries it out. The first films played these notes on their own lead instrument; from now on it is the bell in every film, so that people know who is speaking before they read it.

## Last card

The company's mark at the left, drawn as one line. Beside it "MeasureSoft", large. Below that one line that says what the product does ("Rig data acquisition and monitoring") and the product's name, small, in the accent colour. Along the bottom the film's own movement once more, and in the lower left corner, small and grey, what is not real: "Screens show demonstration data."

## Not in this style

Panels, pills, glass, gradients and glowing edges; laptops, desks and hands as decoration; two sentences at a time; words on top of a busy screen; capitals, slanted letters, exclamation marks, emojis; the stock photos of the website. A film made of ready-made scenes in several bright colours was turned down because it did not look like the others.

## Settings

The tools read these. Landscape product films, teasers and tours are not made with this skill's scenes but with the engine the series was made with; everything else (a reel of the website, an upright teaser) uses the settings below.

```json
{
 "look": "colour",
 "ground": "flat",
 "colors": { "deep": "#080d12", "paper": "#f3f5f7", "ink": "#10161c", "main": "#23afc2", "accent": "#23afc2" },
 "fonts": { "head": "Bahnschrift", "text": "Bahnschrift, \"Segoe UI\"" },
 "head": { "weight": 600 },
 "tones": ["dark"],
 "turns": ["push", "cut", "blinds", "cut"],
 "sound": { "mood": "warm", "tempo": 96 },
 "outro": { "notes": "C5 G5 E5 C6", "at": [0, 0.6, 0.9, 1.2], "voice": "bell", "force": [1, 0.8, 0.8, 1.1], "chord": "C3 G3 E4 D5", "bass": "C2", "says": "up, down, up, like the line of the company's mark" },
 "end": { "style": "company", "tone": "dark", "accent": true },
 "engine": {
  "folder": "D:/MOS/Projects/MeasureSoft-Videos/source",
  "for": ["product", "teaser", "tour"],
  "formats": ["16:9"],
  "read": ["README.txt", "stage/ppe.html", "stage/scada.html", "music.py"],
  "how": "One page a film in stage/ (begin with a copy of the nearest one), its pictures in foot/, its music in music.py, and bash build.sh <film> writes the film."
 }
}
```
