---
title: IinjyI
for:
 - iinjyi.me
 - all others
made-from:
 - D:/Me/iinjyi-reel/Injy I. ElSherbini teaser.mp4
 - D:/Me/iinjyi-reel/iinjyi-reel.mp4
 - D:/Me/iinjyi-reel/iinjyi-dark-no-zoom-2.mp4
 - D:/Me/iinjyi-reel/iinjyi-desk-no-zoom-2.mp4
 - D:/Me/iinjyi-reel/iinjyi-mockup-no-zoom-2.mp4
 - iinjyi.me
made: 2026-12-31
---

# IinjyI

> Night, and one thing in full light: the real site or app fills the picture and keeps moving, a short slanted line in heavy, wide letters says what you can do with it, and the cuts fall on the beat. Every film ends on five quick notes, a held breath and the one that lands.

![What it looks like](IinjyI/look.jpg)

This is the style of everybody who has none of their own. The entity brings its name, its logo and its colours; the night, the letters, the pace and the ending come from here.

## Picture

- **Ground**: a night outside. Nearly black above (`#05080c`), a little lighter towards the ground, one floodlight far away. No scene on white or on paper.
- **Colour**: writing is white, and one word or one row of the headline is in the accent colour: "Beat the / *car of light.*", "Look *up.*" The accent is turquoise (`#00d2be`) for iinjyi.me; for anybody else it is the main colour of their own brand, made lighter until it glows on black. Nothing else is coloured, so that the thing itself is the brightest place in the picture.
- **Letters**: Saira, weight 800, slanted, 125 % wide, set close. The headline is 120 to 190 px high on an upright film (1080 wide), 90 to 130 px on a landscape one. One small row below it at most, in Saira, upright, about 40 px.
- **The thing fills the picture**: the site or the app over the whole frame, or large in its window, and the words on a dark part of it or above it. A phone or a laptop is shown when the line is about it ("Or two *thumbs.*"), or in a reel where the user picks that look (`night`, `desk`, `studio`).
- One picture and one line at a time.

## Movement

- Something moves at every moment, and it is the thing itself: it is driven, scrolled, clicked, typed into. The teaser this was taken from never stands still.
- Hard cuts on the beat, every 2 to 3 s. The strongest one gets a short flash of the accent colour (`flash`). A chequered flag runs over the picture once in a film, into the last card (`squares`).
- Words are there within 0.3 s and then stand still.
- One distance, one lens. No zooming in, no sudden moves, no drawn hands: reels that had them were made again without.

## Words

- Two to five words, spoken to the viewer, and something they can try at once: "Beat the car of light." "Make it rain." "Look up."
- The first line is the news, in as few words as it takes: "My portfolio now has a steering wheel." A person's own film says "I" and "my", a product's film says "you".
- The small row holds the fact or the surprise: "460 lights draw in the sky." "Pit stop included."
- A full stop at the end. No exclamation marks, no praise, no hashtags, no capitals.

## Music

`drive`: electronic, minor, exactly 120 beats a minute, so that every cut on a whole or a half second falls on the beat. If the thing makes a sound of its own (an engine, a bell, a machine), it is heard under the music.

## Outro tone

E4 A4 B4 D5 E5, then A5, on a synthesiser. Five start lights go on, one short note each; a held breath; and when the lights go out, the highest note lands together with the bass, the chord and the address on the card. There is no third in it, so it closes music in major and in minor alike. The earlier reels each ended differently, so this one was written for the style.

## Last card

A small line first ("Your turn."), then the name, white, heavy and slanted, over a line in the accent colour. The logo and the address in the accent colour arrive with the last note. For a company its name stands large beside its logo and the product's name below it in the accent colour. 3.6 s. In a reel that is played round and round, the last picture should lead back to the first.

## Not in this style

White, cream or pastel grounds; thin letters and serif letters; words in capitals; slow fades and zooms; red writing; two lines of small text; stock pictures and emojis. And for anybody but iinjyi.me: no race car, no kerb, no start lights. Those are that site's own subject; what stays for all is the flag at the end and the tone.

## Settings

The tools read these. Whatever a single film needs otherwise stands in its own `video.json`.

```json
{
 "look": "colour",
 "ground": "night",
 "colors": { "deep": "#05080c", "paper": "#f1f5f5", "ink": "#0c0f13", "main": "#00d2be", "second": "#7de5dd", "accent": "#00d2be" },
 "fonts": { "head": "Saira", "text": "Saira, \"Segoe UI\"", "serif": "Saira", "mono": "Saira" },
 "head": { "weight": 800, "slanted": true, "width": "expanded" },
 "fontFiles": [
  { "family": "Saira", "file": "../assets/entities/iinjyi.me/brand/fonts/Saira.ttf", "weight": "100 900", "stretch": "50% 125%" },
  { "family": "Saira", "file": "../assets/entities/iinjyi.me/brand/fonts/Saira-Italic.ttf", "weight": "100 900", "stretch": "50% 125%", "style": "italic" }
 ],
 "tones": ["dark"],
 "turns": ["cut", "flash", "cut", "push"],
 "sound": { "mood": "drive", "tempo": 120 },
 "outro": { "notes": "E4 A4 B4 D5 E5 A5", "at": [0, 0.15, 0.3, 0.45, 0.6, 1.1], "voice": "synth", "force": [0.7, 0.72, 0.75, 0.8, 0.85, 1.25], "lands": 1.1, "chord": "A2 E3 B3 E4", "bass": "A1", "says": "five start lights, a held breath, lights out" },
 "end": { "tone": "dark", "turn": "squares", "accent": true, "seconds": 3.6 }
}
```
