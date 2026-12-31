# Styles: make one, use one, change one

A style is what several films have in common: one file, `<name>.md`, and beside it a folder of the same name with its picture (`look.jpg`),
its outro tone (`tone.mp3`) and its letters. It is written by looking at things the user names. Somebody who has never seen those
things must be able to make a film from the file that fits in with them.

`style.mjs` stands for `node "SKILL/scripts/style.mjs"`.

1. [Look at the references](#1-look-at-the-references) · 2. [Write what you see](#2-write-what-you-see) · 3. [The outro
   tone](#3-the-outro-tone) · 4. [Picture, sound, check](#4-picture-sound-check) · 5. [The settings](#5-the-settings) · 6. [Use, change,
   keep](#6-use-change-keep)

## 1. Look at the references

    style.mjs new kiosk --for=example.com --from="D:/films/spring.mp4" --from=example.com --from="D:/work/kiosk-app" --from="D:/ads/poster.png"

| The user names | It is looked at | Not known from it |
|---|---|---|
| a film, as a file or the address of a file | the whole of it, moments in large, how scenes change; how long they stay, ground, colours, speed and key of the music, the notes after the last card | |
| a page with a film in it (YouTube, Vimeo ...) | single moments in the browser. Such a page may refuse; then don't try again, ask for the file | how scenes change, how it sounds |
| a website | its brand, letters, sizes, corners, shadows, headings, its pages from top to bottom | how it would move and sound as a film |
| the folder of a project | the same, when it holds a website; otherwise logo, colours, pictures | |
| a folder with films | the newest five | |
| the folder of a film made with this skill | its settings as well | |
| pictures: posters, screenshots, a brand guide | a sheet and their colours. Every picture counts little, so take several | |
| another style, by its name | its settings are the beginning. Its tone is not taken over | |
| a PDF, a text | read it yourself | |

`--in=<folder>` puts the file elsewhere; from then on it is named by its path (`style.mjs check D:/films/kiosk.md`). `--for` says whom the style is meant for, so that it is offered first for their next film: a website, a folder (every project in it), or
`"all others"`. `style.mjs look <reference> ...` only looks and writes nothing.

**Open every picture it names.** The numbers say how long a scene stays and which colour the ground has; they don't say what makes
somebody recognise the films. Ask of each picture: what is in all of them? That is the style. What is in one only belongs to that film.
Where references contradict each other, the newest or the one named first counts; ask if it matters.

References that belong to somebody else show a way of doing it: take pace, order, density, kind of light. Leave their logo, characters,
slogans, melody and drawings, and don't write their name on anything.

## 2. Write what you see

`new` leaves a file with every chapter and the measurements below each TODO. Replace both. Write what can be drawn from and checked
against: "`#0b1020`, one light at the upper right" and not "moody"; "two to five words, spoken to the viewer" and not "short and catchy".

| Chapter | It answers |
|---|---|
| the sentence after `>` | what everybody notices who has seen two of these films. The user reads it when choosing a style |
| Picture | the ground; which colour is for what; the letters: family, weight, width, slant, capitals, how large the main line is and where it stands; how much is on screen at a time; how a real screen is shown |
| Movement | how one scene becomes the next; what moves within a scene and what stands still; how long a scene stays; the camera |
| Words | how a line is built, with two or three real ones; who speaks to whom; what is never said |
| Music | mood, speed, what leads, which sounds go with the picture |
| Outro tone | which notes on which instrument, and why they belong to this style |
| Last card | what stands on it, how large, in which order it arrives, how long it stays |
| Not in this style | what would be wrong at once, also what the user has turned down before |
| Settings | what the tools read, section 5 |

- **A style for several entities** leaves out what belongs to one of them. The race car is the subject of one website, not the style;
  the night, the slanted letters and the hard cuts are. The entity brings name, logo and its own colour.
- What holds for every film in every style (reading time, truth, private things, calm camera) stands in `SKILL.md` and needs no
  repetition.
- No client is named in a style that is kept in the skill.
- The letters of a website are licensed to it. A style that others use as well takes a free family that is close, or one of this PC.

## 3. The outro tone

One tone for each style: the same notes on the same instrument under every last card. It is made without looking at the film, so it
cannot come out differently; the music before it moves into its key and makes room.

**Whose notes.** When the user's own films end on the same notes already, those are the tone: `new` lists the notes that begin after the
last card. Somebody else's tone is never taken, not in another key either. Otherwise compose one:

- **Three to six notes, the last within 1.5 s.** The card stays 3.6 s, and the last note wants to ring.
- **A shape with a reason.** Say in half a sentence what it draws, and take that from the style: the line of a logo (up, down, up), five
  lights and a start, a door bell for a shop, a drop into water. That sentence goes into `says`.
- **The rhythm is remembered as much as the notes.** Even notes sound like a scale. Let one wait, or let two come close together.
- **The last note comes to rest**: the root or the fifth of the chord below it, a little stronger than the others.
- **Between C4 and E6**, so that a phone plays it.
- **An open chord** (root, fifth, ninth, no third) closes music in major and in minor. With a third the music moves to that key.
- **The instrument says as much as the notes**: `bell` clear and technical · `wood` small, warm, made by hand · `piano` soft, personal ·
  `string` plucked and light · `synth` electric, fast. No two styles on this PC should share both the instrument and the kind of shape.

```json
"outro": { "notes": "C5 G5 E5 C6", "at": [0, 0.6, 0.9, 1.2], "force": [1, 0.8, 0.8, 1.1], "voice": "bell", "chord": "C3 G3 E4 D5", "bass": "C2", "says": "up, down, up, like the line of the company's mark" }
```

| Key | Meaning |
|---|---|
| `notes`, `at`, `force` | the notes, when each begins (seconds after the card has appeared), how strong it is |
| `voice` | the instrument |
| `chord`, `bass` | held below, from the moment it lands |
| `lands` | the second in which chord, bass and drum come in; 0 if left out. The address or the product's name on the card comes in with it |
| `drum`, `glass`, `level`, `key` | `false`: no drum · 0 to 1, a glassy octave above (0.5) · loudness (1) · `"Am"`, if the key cannot be read off the chord |
| `says` | what it draws, in half a sentence |

You cannot hear it. `check` compares its steps with the other styles and with jingles everybody knows, in every key; whether it is
beautiful only the user can say. Let them listen to `tone.mp3`, and if they don't like it, change the shape or the instrument, not
just one note.

## 4. Picture, sound, check

    style.mjs picture kiosk "D:/films/spring.mp4@3.5" "D:/films/spring.mp4@21" "D:/ads/poster.png" ...
    style.mjs tone kiosk
    style.mjs check kiosk

The picture is what the next film is laid beside: six to twelve moments that show the ground, the letters, a real screen, one way from
scene to scene and the last card. Look at it afterwards. No moment that shows a client's or another person's name, private figures, or
something the style no longer does.

`check` wants every chapter written, the settings readable, the letters there, writing that stands out from its ground, and a tone that is
nobody else's.

Then try it before showing it: a film of three scenes in it, `render.mjs stills`, and one of those beside `look.jpg`.

## 5. The settings

One block of JSON under `## Settings`. All of it is a beginning: `video.json` of a film may say otherwise.

| Key | Meaning |
|---|---|
| `look` | for reels: `paper` `colour` `desk` `studio` `night` |
| `ground` | what lies behind scenes on a dark ground and behind the look `colour`: `"flat"` one even colour · `"night"` black above, a far floodlight, a few stars. Left out: the brand's own colours, slowly moving |
| `colors` | `deep` the dark ground, `paper` the light one, `ink` the writing on the light one: these hold in every film. `main`, `second`, `third`, `accent` only for an entity that has no colours of its own |
| `fonts`, `fontFiles` | families for `head`, `text`, `serif`, `mono`, `arabic`; files lie in the style's folder: `"file": "kiosk/Name.woff2"`. `mono` is for small labels: the same family as `head` means labels without capitals |
| `head` | how large lines are set: `{ "weight": 800, "slanted": true, "width": "expanded" }` |
| `tones`, `turns` | the grounds and the ways from scene to scene, taken in turn (`references/film.md`) |
| `sound` | mood and speed: `{ "mood": "drive", "tempo": 120 }` |
| `outro` | the tone, section 3 |
| `end` | the last card: `style`, `tone` (its ground), `turn` (how it comes in), `accent` (the line below the name in the accent colour), `seconds` |
| `fps`, `loupe`, `rail`, `marker`, `cuts`, `views` | as in `references/options.md` |
| `reel`, `product`, `teaser`, `tour` | settings for that kind of film only: `"reel": { "look": "paper" }`. The tone stays the same in all of them |
| `engine` | films of this style that are made with tools of their own: `folder`, `for` (kinds of film), `formats`, `read` (what to read there first), `how` (in a sentence). For those `new.mjs` starts nothing and points there |

## 6. Use, change, keep

- `new.mjs --style=<name>` starts a film in it. The style's file, picture, letters and tone are copied into the film's folder, so the film can be
  made again as it was. `style.mjs use <name> "<film's folder>"` puts a film into another style, or into the newest version of its own;
  words and scenes stay, so look at stills again.
- `new.mjs --remember` keeps an entity for next time, and with it the style of the film if that is another one than usual for them (`style` in
  its `entity.json`).
- An `.md` file somebody else wrote works as well: `--style="D:/somewhere/their.md"`. If it has no `## Settings`, take look, letters,
  colours and words from what it says, compose a tone, and offer the user to add both to the file.
- Something is wrong in all films of a style: change the style file, then `tone`, `picture` or `check` again if they are concerned. Films
  that are finished stay as they are; say so, and offer to build them again. A tone that is already known is worth keeping: ask before
  changing it.
- New styles lie on this PC only, in `~/.claude/make-video/styles`, because most of them name a client. The two of the skill itself lie in
  `SKILL/styles`; `--in="SKILL/styles"` puts another one there, if the user wants that and no client is named in it.
- A style is deleted by deleting its `.md` file and its folder. Ask first: films may refer to it.
