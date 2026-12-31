# Website reel: the real site on screen

The site is opened in a hidden browser and really used: scrolled, clicked, typed into. Short notes point at what is
seen. What happens is the `tour` in `video.json`.

1. [Get to know the site](#1-get-to-know-the-site)
2. [Write the tour](#2-write-the-tour)
3. [Notes and headline](#3-notes-and-headline)
4. [Choose the look](#4-choose-the-look)
5. [Preview, then draft](#5-preview-then-draft)
6. [Sites that need care](#6-sites-that-need-care)

## 1. Get to know the site

    node tools/look.mjs map

lists headings, sections, links, buttons and fields with their place on the page and the words to address them by, and
writes everything to `brand/map.json`. Look at `brand/brand.jpg` too: it shows the first screen on a desktop and a phone.

Find the two or three things a visitor would tell somebody about: something that moves, something that can be tried,
a piece of work that can be opened. A reel is about those. Ten sections scrolled past are not worth one thing used.

## 2. Write the tour

A tour is a list of steps. Each step has one action and may have `"for"` (seconds) and `"note"`.

| Step | What happens | Usual time |
|---|---|---|
| `{"wait": 2}` | only the page itself moves | 1 s |
| `{"scroll": "#work"}` | glides until that part is in view. Also `"text=Our services"`, pixels (`1800`), `"+600"`, `"top"`, `"end"` | 2 s |
| `{"point": "#card"}` | the pointer glides there and rests, so hover effects play | 1.1 s |
| `{"click": "text=Open project"}` | the same, then a click; if a new page opens, the film waits for it (no time passes on screen) | 1.5 s |
| `{"type": "hello", "in": "#name"}` | clicks into the field and types. `"$SOME_NAME"` is read from the environment | 1.8 s |
| `{"drag": "#slider", "by": [220, 0]}` | takes hold of it and pulls | 2 s |
| `{"key": "Enter"}` | one key | 0.6 s |
| `{"back": true}` | presses the browser's back arrow | 1.3 s |
| `{"go": "products.html"}` | cuts to another page | 1 s |
| `{"run": "document.querySelector('#q').value = ''"}` | JavaScript that nobody sees. Longer code goes into a file in the film's folder: `{"run": "driver.js"}` | 0.5 s |
| `{"skip": 4}` | four seconds pass on the page and are not filmed: a start screen, an animation that takes too long | 0 s |
| `{"until": "game.lap > 0.5", "most": 60}` | the same until this is true (at most 60 s of waiting) | 0 s |
| `{"away": true}` | the pointer leaves the screen | 0.5 s |

- An address is a CSS selector, `text=` and the words on the thing, or `card=` and words inside it for the whole tile, card or
  row round them. Of several matches the one on screen is taken.
- `"at": [0.2, 0.5]` points at another place of the thing than its middle. `"offset": -70` corrects a scroll,
  `"in": ".panel"` scrolls a part that has its own scroll bar, `"wheel": true` sends real wheel movements to pages that
  only react to those, `"keep": true` leaves the pointer on screen while scrolling.
- The last card is added by itself (`end.seconds`); the page goes on moving behind it.

What fits:

| Length | Steps | Notes | Pages |
|---|---|---|---|
| 15 to 20 s | 5 to 7 | 3 | 1 or 2 |
| 30 to 40 s | 9 to 12 | 6 | 2 or 3 |
| about a minute | 16 to 20 | 10 | 3 to 5 |

Over a minute one window gets tiring. Make it a film of scenes (`references/film.md`) and let the filmed site come in
with the block `site`.

A 19-second tour that worked (all of it: `assets/samples/website-reel.json`):

```json
"headline": ["My portfolio", "_is an_ *_F1 lap_*"],
"tour": [
 { "wait": 3.9, "note": { "tag": "Grid", "title": "Lights out", "body": "Scroll to drive the lap.", "on": "h1" } },
 { "scroll": "#systems-title", "for": 2.8, "note": null },
 { "wait": 2.95, "note": { "tag": "Turn 3", "title": "Systems I've shipped", "body": "Built at Measuresoft.", "on": "#systems-title" } },
 { "scroll": "#try-cipher", "for": 2.3, "note": null },
 { "type": "lights out and away we go", "in": "#cipher-text", "for": 3.4, "note": { "tag": "Turn 5", "title": "A cipher you can try", "on": "#try-cipher" } }
]
```

## 3. Notes and headline

`"note": { "tag": "Work", "title": "Real boards", "body": "Each card opens a project.", "on": "#work .item" }`

- `title` up to about 26 letters, `body` up to about 60, or none. `tag` is one small word above.
- `on` is what the note points at: a selector, a place `[x, y]` on the screen, or `"pointer"`. The marker follows it
  while the page moves and goes out when it leaves the screen. Without `on` the step's own target is taken.
- Point at something the size of a card, a button or a short heading. Of a wide headline the loupe can only show the beginning.
- A note stays until the next one, until a step says `"note": null`, or until the page is left. Give the eye a second
  without a note now and then.
- `"wide": 520` lets the loupe show a wider piece (page pixels), `"wait": 0.6` lets the note come later.
- Say what a visitor gets or can do, in plain words, and only what the site shows. No praise ("stunning", "seamless").
- Every note is measured: 20 letters a second and 0.7 s to find it. The preview says which one is too short.

`headline` is one to three short rows, up to 14 letters each on an upright film. `*word*` takes the accent colour,
`_word_` slanted serif letters. It says what is special about the site: "This website / is a circuit board". Nothing
dated ("Websites in 2027") and nothing that fits every site.

## 4. Choose the look

The style has set one. Take another if the site or the user asks for it; letters, ground and ending stay those of the style.

| `look` | What it looks like | Good for |
|---|---|---|
| `paper` | the site hangs over a sheet like in a magazine, with numbered notes, thin lines and a round loupe that enlarges what the note speaks of | details, portfolios, light brands |
| `colour` | the same on the brand's deep colours with moving light | apps, strong colours |
| `desk` | a dark laptop on a table in daylight, seen from another side at every note | friendly, personal |
| `studio` | a silver laptop straight from the front, light grey | calm, companies |
| `night` | a laptop close up in the dark, held by hand | dark sites, technology |

`"site": { "mobile": true }` films the phone version of the site and shows it on a phone (looks `paper` and `colour`).

The laptop looks keep one distance and one lens all the time. Zooming in and sudden camera moves were tried and turned
down; so were drawn hands. Details belong into the loupe of `paper` and `colour`.

`"loupe": false`, `"rail": false` (the time line at the bottom), `"marker": false` (the ring on the laptop screen) and
`"cuts": "none"` (the laptop is seen from one side only) take single things away.

## 5. Preview, then draft

    node tools/record.mjs preview              # about half a minute: take/preview.jpg, the time table, and what does not fit
    node tools/render.mjs stills 2,6,11        # the finished look at those seconds, made from the preview
    node tools/build.mjs draft                 # the whole reel, small and with sound: out/draft.mp4, out/draft.jpg

Look at `take/preview.jpg`: two pictures a second. Everything listed under "To look at" has to be dealt with before the
film is made. Change `look` and draw the same stills again to compare looks; the site need not be filmed again for that.
The pictures are a little soft until `final` films the site at full quality.

## 6. Sites that need care

| The site ... | Do |
|---|---|
| asks about cookies or shows a pop-up | `"before": [{"click": "text=Accept"}]`: steps done before the film starts |
| has to be signed in to | `"before": [{"type": "$DEMO_USER", "in": "#user"}, {"type": "$DEMO_PASS", "in": "#pass"}, {"key": "Enter"}, {"wait": 3}]`. Set the two in the environment of the command; never write a password into `video.json` |
| has a start screen worth showing | `"intro": true` films the page from its very first moment |
| needs longer until it is ready | `"settle": 5` (seconds before the film starts) |
| lays its sections out in space (3D, one fixed stage) | `scroll` to a section presses the site's own menu link by itself. If the preview says the part is not on screen, scroll by pixels |
| shows today's date or a countdown | `"date": "2027-01-15T10:00:00"` |
| has a light and a dark version | `"scheme": "dark"` |
| turns robots away | film it from its files: `"folder": "D:/path/to/site"`; `url` stays the address that is shown |
| is not online | the same |
| shows somebody's name, mail or phone | `"hide": ["contacts", "footer", {"text": "Old name", "with": "New name"}, ".price"]`. `contacts` covers every e-mail address and phone number; the page keeps its layout |
| must not be named | `"bar": {"title": "Portfolio", "address": ""}` for the browser bar, and the words into `never` |
| has a style that disturbs | `"style": "video { display: none }"` adds CSS |

The recorder holds the page's clock, so a heavy 3D site films just as smoothly as a plain one. It only takes longer.
