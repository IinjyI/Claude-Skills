# When something is wrong

1. [What the checks say](#what-the-checks-say) · 2. [When a tool stops](#when-a-tool-stops) · 3. [How long it takes](#how-long-it-takes) ·
4. [Room on the disk](#room-on-the-disk) · 5. [How it works inside](#how-it-works-inside)

## What the checks say

`build.mjs final` ends with four checks (`python tools/check.py "film.mp4"` runs them again). A finding is a hint: look at the
picture it names before changing anything.

| Finding | What to do |
|---|---|
| a text stands too short | give its scene or step more seconds, or say it shorter. Never let it pass: nobody rewinds |
| texts overlap, or run out of the picture | shorter words, another style or side; look at a still of that second in the format that is named. Words that shoot in from the side are named too: if they stand inside the picture a third of a second later, that is fine |
| too small | fewer items in the scene, or two scenes |
| flicker | a figure or a line that changes from picture to picture: usually something in `film.js` that does not follow from `t` |
| a flash, a jump, missing pictures | look at the pictures round that second in `out/frames`. A cut is no jump; a page that redrew itself may be: change the tour there. After a repair `node tools/render.mjs part 1430 1450` draws only those pictures again and `node tools/build.mjs join` puts the film together |
| a word from `never`, an e-mail address, a phone number, an IP address, an address or a folder of this PC | hide it (`site.hide`), film again. This one always counts |
| the name of a developer | it is known from the commits of the `project`. Hide it as well, unless the film is meant to name them |
| the outro tone is hardly there | the sound was made before the style was chosen, or another sound lies over the last card (`sound.add`, `voice`): end that before the card, then `python tools/sound.py` and `node tools/build.mjs join` |
| too quiet, too loud, wrong length, wrong size | something is off with the sound or the pictures: build again |

The reading of pictures is not perfect: it may miss slanted or very small letters. Look for names and numbers yourself on the
picture sheet (`out/film 9x16.jpg`).

## When a tool stops

| It says | Then |
|---|---|
| the site did not open (`ERR_NAME_NOT_RESOLVED`) | the address does not exist. Look for the right one, tell the user which one you took |
| `site.url` is missing, or `ERR_CONNECTION_REFUSED` at localhost | the project is an app that is not running: `references/folder.md`, section 2 |
| did not open (time-out) | not reachable from this PC: film it from its files with `site.folder`, or ask for them |
| nothing found for "..." | the words or the selector are not on the page now: `node tools/look.mjs map` again; the thing may appear only after a click |
| outside the screen at that moment | a `scroll` is missing before that step |
| there is no page to go back to | the click before it opened no new page |
| THE PAGE FAILED | a mistake in `video.json` or `film.js`; the message names it. `node tools/render.mjs stills 1` is the quickest way to try again |
| There is no style "..." | `node "SKILL/scripts/style.mjs" list` names them; a file of the user's is given with its path |
| a reference "could not be looked at" | the line says why. A page that refuses is not tried again: ask for the film as a file or a screen recording of it |
| no browser found | install Edge or Chrome, or set the variable `BROWSER` to its path |
| nothing: the build was interrupted (memory, a time limit, a restart) | `node tools/build.mjs join` goes on when all pictures were drawn already, otherwise `final` again; the recording of the site is kept either way |
| the PC is short of memory | `node tools/build.mjs final 1`: one hidden browser instead of two, half the memory, about twice the time |

A picture that is black or half painted in the preview: `settle` longer, or the page needs a real wheel (`"wheel": true`).

## How long it takes

Measured on an office PC, for 20 seconds of film in one format at 60 pictures a second:

| | Time |
|---|---|
| looking at the site (`brand`, `map`, `shots`) | about half a minute each |
| looking at the references of a new style | 5 to 15 s for each film or website, longer for a slow site |
| `record.mjs preview` | half a minute |
| `render.mjs stills` | 5 to 15 s for a dozen |
| `build.mjs draft` | half a minute to a minute |
| filming the site at full quality | 2 to 3 min |
| drawing | scenes 45 s, `paper` and `colour` 2 min, laptop looks 3 min |
| sound, joining, checks | 1 to 1.5 min |

On battery, or when `new.mjs --check` says that programs start slowly, everything takes three to five times as long: tell the user.

Run `draft` and `final` in the background and go on with something light. One of them at a time: two at once take more than twice
as long and run into time limits. A long film (3 min) in two formats takes about half an hour; say so
before starting.

## Room on the disk

20 seconds need about 1 to 2 GB while they are made. `node tools/build.mjs tidy` removes the pictures when the user is happy; the
film can be made again from `video.json` and the brand. Browser profiles in the temporary folder are removed by the tools.

## How it works inside

- `tools/clock.js` replaces the page's clock. The recorder moves it on by one picture, takes a photo, moves on. Every browser starts
  at the same moment and gets the same pictures, so two can share the work and the seam cannot be seen.
- `stage/` is a page that draws one moment of the film on a canvas, from the time alone. `tools/render.mjs` serves it at 127.0.0.1 and
  collects the pictures. Nothing leaves the PC.
- `tools/sound.py` reads `out/film.json` (cuts, clicks, notes) and writes the music round them.
- `tools/build.mjs` joins: x264, crf 17, Rec. 709, -14 LUFS, AAC 256k, faststart: fine for Instagram, TikTok, YouTube, LinkedIn and
  WhatsApp.
- The tools in a film's folder are a copy: change them there for one film. A repair that every film needs belongs into the skill's
  `assets/kit` as well.
