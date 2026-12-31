# Everything that can be changed in `video.json`

After any change build again (`node tools/build.mjs final`). The site is filmed again only when `site`, `tour`, `fps` or the
length of the last card changed, so a new headline, look, colour, sound or format is quick.

1. [The film](#the-film) · 2. [Colours and letters](#colours-and-letters) · 3. [Sound](#sound) · 4. [The last card](#the-last-card) ·
5. [The site](#the-site) · 6. [Only for reels](#only-for-reels) · 7. [Only for films of scenes](#only-for-films-of-scenes) · 8. [Languages](#languages)

Most of it is filled in already when a film is started: the style brings look, letters, ground, turns, music and ending, the entity its name,
logo and colours. What you write here holds for this film only; what should hold for all of them belongs into the style's file
(`references/style.md`, section 5).

## The film

| Key | Meaning | If left out |
|---|---|---|
| `title` | stands in the file's properties | |
| `name` | the file's name, without `.mp4` | the title |
| `folder` | where the finished film goes; nothing there is overwritten, the next one is called "… (2)" | `out/` |
| `format` | `"9:16"` 1080 x 1920, `"16:9"` 1920 x 1080, `"1:1"` 1080 x 1080, `"1600x900"`, or a list: one film for each | `"9:16"` |
| `style` | the name of the style the film is in; `style.md` beside it says what that means. To change it: `style.mjs use <name> <folder>`, not here | |
| `fps` | pictures a second. 30 halves the work, 60 is smoother when things scroll | 60 |
| `seconds` | what was asked for; the tour or the scenes decide how long the film really is, and the tools compare | |
| `silent` | `false`: no copy without sound | a copy goes into `no-sound/` |
| `never` | words that must not appear anywhere: the last check reads the pictures and looks for them | |
| `project` | the folder of the project the film is about, only read: `look.mjs brand` finds the brand in its files as long as no page can be opened, and the last check looks for the names of its developers | |

## Colours and letters

`brand/brand.json` holds what was found on the site; `video.json` may change any of it for one film:

- `"colors": { "main", "second", "third", "accent", "paper", "deep", "ink" }`: main for large grounds, accent for markers and
  words between `*stars*`, paper the light ground, deep the dark one, ink the writing. Tints are made from these.
- `"fonts": { "head", "text", "serif", "mono", "arabic" }`: a font of this PC, or one from
  `"fontFiles": [{ "family": "Saira", "file": "brand/saira.woff2", "weight": "300 800" }]`. Fonts taken from a site are licensed
  to that site: fine for its own film, not for another entity's.
- `"head": { "weight": 800, "slanted": true, "width": "expanded" }`: how large lines are set, whatever the scene says. Small labels are set in
  capitals, unless `mono` is the same family as `head`.
- `"ground"`: `"flat"` one even colour behind every dark scene, `"night"` black above, a far floodlight and a few stars. Left out: the
  brand's own colours, slowly moving.
- `"base": { "colors": { ... } }` holds the style's colours for an entity that has none; `brand.json` and `colors` win over it. On a night
  ground the accent is made lighter until it glows.

## Sound

`"sound": "bright"`: `bright` friendly and light · `calm` slow, bells · `drive` fast, electronic · `warm` relaxed, electric piano ·
`cinematic` big and slow · `east` oriental scale and drums · `false` none. The music is computed for this film: its beats fall on
the cuts and the last card, so it has to be made again when the timing changes (`build.mjs` does). Nothing in it needs a licence.

    "sound": { "mood": "warm", "tune": 3, "tempo": 96, "key": 2, "music": 0.8, "effects": 0.5 }

`tune` 0 to 6: another melody; `key` semitones; `music` and `effects` loudness (1 is normal; `"effects": 0` no clicks and swishes).

    "sound": { "file": "music/song.mp3", "from": 12 }                                the user's own music, if they have the rights
    "sound": { "mood": "calm", "voice": [{ "file": "voice/1.wav", "at": 0.5 }] }      somebody speaks; the music steps back
    "sound": { "mood": "drive", "add": [{ "file": "sound/engine.wav", "at": 3, "level": 0.5 }] }      a sound of the thing itself under the music

`level` 1 is as loud as the music, 0.5 lies well below it; `from` starts later in the file; `"make": "engine.mjs"` names a script in the film's
folder that makes the file, and every build runs it first.

`"outro"` is the tone under the last card, `{ "notes", "at", "voice", ... }`. It comes from the style and is the same in all of its films, so it is
not changed for one of them (`references/style.md`, section 3). The music ends on the card, in the tone's key; music of the user's own is faded
out before it. A film without a style has none: its music ends on a long note.

`python tools/sound.py moods` writes 14 seconds of every mood to `out/moods/`. Claude cannot hear: loudness, beat and level are
measured. Say so, and let the user choose by ear if it matters.

## The last card

    "end": { "style": "contact", "label": "Get in touch", "name": "Sara Adel", "line": "example.com", "logo": "brand/logo.svg", "seconds": 3.6 }
    "end": { "style": "company", "name": "MeasureSoft", "line": "Gas Monitor", "small": "Screens show demonstration data.", "logo": "brand/logo.png" }

`contact`: a person, the name in slanted serif letters over a line in the accent colour, the address below. `company`: the
company's name large beside its logo, the product's name small below. A logo that could hardly be seen on the ground gets a
plate; `"plate": "#ffffff"` sets its colour, `false` leaves it out. `"tone"`: its ground (`"dark"`), `"turn"`: how it comes in (`"squares"`), `"accent":
true`: the line below the name in the accent colour. `"end": false`: no last card; the outro tone then closes the
last scene.

## The site

`"site": { ... }`, for reels and for `shots`:

| Key | Meaning |
|---|---|
| `url` | the address that is opened. It is shown too, unless it only works on this PC or in a company's network |
| `folder` | serve the site from this folder instead of the internet, at the same address |
| `mobile` | the phone version, shown on a phone |
| `view`, `scale` | size of the browser window (1440 x 810; phone 390 wide) and how sharp it is filmed (1.5; phone 2.5) |
| `before` | steps done before the film starts: cookies, signing in |
| `hide` | `"contacts"`, selectors, `{ "text", "with" }` |
| `bar` | `false` no browser bar · `{ "title", "address", "light" }` other words in it, a light one · on a phone also `"app"`: only the time, or `{ "app": true, "color": "#04070a" }` |
| `intro`, `settle`, `reload` | film the very first moment · seconds to wait before · `false`: do not open the page anew |
| `from` | pixels: start further down the page |
| `date`, `time`, `scheme`, `style`, `agent` | the page's clock · the phone's clock · `"dark"` or `"light"` · extra CSS · another browser name |

`takes`: several recordings for one film of scenes. Each has a name, a `tour`, and a `site` of its own that is laid over the common one:

    "takes": { "phone": { "site": { "mobile": true }, "tour": [ ... ] }, "wide": { "site": { "view": [1440, 640], "bar": false }, "tour": [ ... ] } }

A scene names the one it shows (`"take": "phone"`). `node tools/record.mjs preview --take=phone` films only that one; without `--take` all
of them. Only the recordings whose own settings changed are filmed again.

## Only for reels

`look`, `headline`, `tour`; `loupe`, `rail`, `marker` (`false` takes them away); `next`: the word that announces the next note;
`cuts` for the laptop looks (`"none"` or times in seconds); `views`: the sides it is seen from, `[{ "az": 24, "el": 19, "roll": -4 }]`
(degrees round, up, tilted); `exposures`: 32 is normal, 64 softer shadows for twice the time.

## Only for films of scenes

`scenes`, `shots`; `tones`: the grounds that scenes without a `tone` take in turn, e.g. `["dark", "main"]` for a dark film or
`["white", "paper"]` for a light one; `turns`: the order in which transitions are used, e.g. `["push", "cut", "flood"]`; `holds`: pauses while something is
read: `[[12.4, 1]]` stretches the moment at 12.4 s by one second.

## Languages

Arabic text is recognised by itself: other letters, from right to left. `"language": "ar"` turns the whole film round. For two
languages make two films (copy the film's folder, translate `video.json`), or put one Arabic scene into an English film.
