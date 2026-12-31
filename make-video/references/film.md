# Film of scenes: product film, teaser, full tour

The film is a list of `scenes` in `video.json`. Every scene is one block (a hook, a screen, a phone, steps, figures ...)
drawn in the style of the film and the brand's colours, in any format. `style.md` in the film's folder says how the lines are built, how much
stands on a scene and what does not belong: read it first. Where it and this page disagree, it is right.

1. [Find out what is true](#1-find-out-what-is-true)
2. [The story](#2-the-story)
3. [Pictures of the real thing](#3-pictures-of-the-real-thing)
4. [The blocks](#4-the-blocks)
5. [What every scene can have](#5-what-every-scene-can-have)
6. [Drawings of your own](#6-drawings-of-your-own)
7. [The site itself as the picture](#7-the-site-itself-as-the-picture)
8. [Look at it, then draft](#8-look-at-it-then-draft)

## 1. Find out what is true

Read before writing: the entity's website, the app itself, its README, its commits if the user points to them, the
films already made (their `video.json` or README). Note what it does for whom, and only things that can be shown or
proved. Every figure in the film needs a source; if there is none, leave the figure out. Say "demonstration data" on
the last card when the screens show invented people or numbers.

## 2. The story

**Product film** (30 to 60 s): the question or trouble the viewer knows, in their own words → what the product does about
it, in one sentence → three to five things it does, each with its real screen → figures or steps → last card.

**Teaser or announcement** (10 to 20 s): one line that makes curious → the news in three or four words → one or two
pictures → when and where → last card.

**Full tour** (2 to 4 min): what it is → a `list` of the chapters → every chapter: one line in large letters, then two to
four screens → what it all adds up to → last card. Give the viewer a quiet scene after every busy chapter.

**A company** (30 to 60 s): what they do, in one line → the services as `steps` or `list` → pictures of products or
projects on a `wall` or as `screen`s → who relies on them, or figures → contact.

| Length | Scenes | A scene lasts |
|---|---|---|
| 15 to 20 s | 4 to 6 | 2.5 to 4 s |
| 30 to 40 s | 8 to 10 | 3 to 5 s |
| about a minute | 12 to 15 | 3.5 to 6 s |
| 2 to 4 min | 30 to 50 | 3.5 to 7 s |

Write the lines first, all of them, and read them aloud: they have to make sense without the pictures. Short, plain
sentences. What a user can do now, not what the software "leverages". Then choose the block that shows each line best.
Two scenes in a row never use the same block and style; a film whose scenes all look alike was the first thing users
complained about.

## 3. Pictures of the real thing

    "shots": [
     { "name": "home", "url": "/", "boxes": { "hours": "#hours", "queue": "text=Waiting for you" } },
     { "name": "report", "url": "/reports", "before": [{ "click": "text=This month" }], "of": "#report" },
     { "name": "phone-home", "url": "/", "mobile": true, "full": true }
    ]

    node tools/look.mjs shots            # or: shots home report        → shots/*.jpg, shots/shots.json, shots/shots.jpg

- `url` is relative to `site.url`. `boxes` gives parts a name, so that a scene can bring them forward by that name: a selector,
  `text=` and the words on it, or `card=` and words inside it for the whole tile, card or row round them.
- `view` [1440, 900] and `scale` 2 set the size; `mobile` a phone (390 wide); `full` the whole length of the page; `of`
  only one part, with `pad` pixels round it; `before` what is done first; `settle` how long to wait (1 s).
- `site.before` and `site.hide` count here too, so signing in is written once.
- Something that moves by itself (a carousel) is stopped first, or the named parts are gone when the picture is taken:
  `"before": [{ "run": "jQuery('.owl-carousel').trigger('stop.owl.autoplay')" }]`.

Look at `shots/shots.jpg`: the named parts are framed there. Pictures the user gives, or taken from an earlier film, go
into `shots/` as well and are named by their path (`"image": "shots/photo.jpg"`); parts of those are given in pixels
`[x, y, width, height]`.

**An app of a company** is filmed on a demonstration database with invented people, never on a copy of the real one.
Salaries, names, vendors, server names, IP addresses and share paths do not belong in a film, not even blurred. If only
real data exists, ask before anything is filmed. How an app is started from its folder: `references/folder.md`.

## 4. The blocks

| `block` | Shows | Takes | Styles |
|---|---|---|---|
| `hook` | big words | `lines` | `rise` they build up · `slam` one at a time, as large as fits · `ask` questions as speech bubbles, then `title` |
| `say` | one thought | `title`, `text`, `icon` | `middle` · `beside` the icon drawn large next to the words |
| `screen` | one real screen | `image`, `view`, `points` [{`box`, `title`, `text`}] | `lift` the part comes out of the screen · `lens` a marker, a line and a loupe · `glide` a long page glides past |
| `phone` | a phone | `screens` [{`image`, `title`, `text`, `scroll`, `tap`}], `status`, `time` | `swap` one phone, its screens slide past · `trio` three phones |
| `steps` | how something is done | `steps` [{`icon`, `title`, `text`}] | `path` · `cards` · `big` one after the other |
| `numbers` | figures | `numbers` [{`value`, `unit`, `before`, `label`}] | `count` they run up · `pillars` |
| `list` | several things at once | `items` ["..."] or [{`icon`, `title`, `text`}] | `tiles` · `ticks` |
| `compare` | before and after | `before`, `after` {`title`, `items`} | `wipe` |
| `wall` | many screens drifting past | `images`, `title`, `shape` (`desktop`, `phone`) | `drift` |
| `chart` | real figures | `data` [["Jan", 12], ...], `unit`, `mark` (index), `most` | `bars` · `line` |
| `site` | the filmed site, moving | `part` (the `name` of a step of the tour), `from` (seconds into it), `rate` (speed), `take`; needs a `tour` | `window` · `full` it fills the picture and the words stand on it, only when asked for: `place` `top` `middle` `bottom`, `focus` [0.5, 0.5], `glow` 0 to 1 |
| `end` | the last card | nothing: it comes by itself from `end` in `video.json` | `card` |

- `view` is the part of a picture that is shown, `box` a part of it: a name from `boxes`, or `[x, y, w, h]`.
- Every point needs its `box`. A `screen` without points simply stands there, or glides past if the picture is long.
- `screens`: pictures as wide as the phone. `scroll: true` glides down the whole picture; `tap: [x, y]` (of 390 across)
  shows a finger. `status: false` when the picture has its own status bar.
- Three to five points, steps or items are read easily, seven at most.
- `icon`: check clock calendar user users chart line file bell gear shield mail phone pin cart truck money search link play
  star bolt data laptop drop flame sensor arrow home lock globe hand edit send plus close eye heart folder print chat code
  cloud download upload refresh camera wifi book tag box building sun moon key warning info gauge rig list grid.

```json
"scenes": [
 { "block": "hook", "style": "ask", "lines": ["Was I late?", "How many days are left?", "Who signs this?"], "title": "The same questions.\n*Every month.*" },
 { "block": "say", "icon": "phone", "title": "Now everyone can _look it up._", "text": "On their own phone, in two languages." },
 { "block": "phone", "side": "right", "tag": "Attendance", "title": "Every day, *with its times.*", "screens": [{ "image": "attendance", "scroll": true }] },
 { "block": "screen", "style": "lens", "title": "Three signatures, *in order.*", "image": "approvals", "points": [{ "box": "first", "title": "The manager", "text": "sees it first" }] }
]
```

## 5. What every scene can have

- `tag` one small word above, `title`, `text`. `*word*` accent colour, `_word_` slanted serif letters, `\n` a new row. Arabic
  is set from the right by itself.
- `for`: seconds. Left out, a scene lasts as long as its words take to read and its parts to appear. `render.mjs` prints how long
  the whole film has become.
- `tone`: the ground: `paper white dark main second third accent` or a colour (`"#0d0f17"`). `side`: where the words stand,
  `left` or `right`. `turn`: how it comes in: `push flood blinds iris ribbons fade cut`, `flash` a cut with a short light in the accent
  colour, `squares` a chequered flag that runs over the picture; `turnFrom: [0.7, 0.4]` where a flood or an iris starts. `style`: see the blocks. Whatever is left out is chosen so that neighbours never look alike.
- Not too many turns: a hard `cut` between two quiet scenes is a good rest.

## 6. Drawings of your own

When a line needs a picture that no block has (a floor plan, a pipeline, a well, a machine), draw it. Put `film.js`
into the film's folder; it is loaded after the blocks:

```js
BLOCKS.tank = {
  tone: 'dark', cues(s) { cue('pop', s.a + .4); },                       // sounds: seconds of the film
  draw(s, t, d, T) {                                                      // t: seconds in the scene, d: its length, T: its colours
    headOf(s, t, ROOM(s.side).words, T);
    const [x, y, w, h] = ROOM(s.side).pic, full = soft(seg(t, .4, 2)) * .7;
    g.strokeStyle = T.ink; g.lineWidth = S(6); rr(x, y, w, h, S(30)); g.stroke();
    g.fillStyle = C.second; g.fillRect(x + S(10), y + h - h * full, w - S(20), h * full - S(10));
  },
};
showScenes();
```

`S(n)` scales a length to the format, `seg(t, a, b)` runs from 0 to 1 between two seconds, `soft`, `out3`, `out5` bend it,
`g` is the canvas, `C` the brand's colours, `text`, `say`, `icon`, `line`, `disc`, `rr` draw. Solid things in space: `begin3`, `pose`, `slab`,
`plane`, `end3` (look at `monitor` and `phone3` in `stage/blocks.js`). Everything must follow from `t` alone, never from the time of
day or from chance, because the pictures are drawn by several browsers and out of order.

## 7. The site itself as the picture

Some sites are a place rather than a page: a game, a 3D scene, a map, an app that moves. For a teaser of such a site no window and
no phone is needed. Film it in the shape of the film, without its menus, and let the words stand in the picture:

```json
"site": { "url": "https://example.com/", "view": [720, 1280], "scale": 1.5, "bar": false, "style": "header, .panel { opacity: 0 !important }" },
"tour": [
 { "until": "window.game && game.ready" }, { "run": "game.start()", "for": 0 },
 { "wait": 3, "name": "start" }, { "skip": 12 }, { "wait": 3, "name": "bend" }
],
"scenes": [
 { "block": "site", "style": "full", "part": "start", "for": 2.5, "title": "Lights *out.*", "glow": 0.5 },
 { "block": "site", "style": "full", "part": "bend", "for": 2, "from": 0.4, "rate": 1.2, "title": "You *steer.*", "place": "top", "turn": "cut" }
]
```

- `view` times `scale` is the size of the pictures: 720 x 1280 at 1.5 fills an upright film, 1280 x 720 at 1.5 a landscape one. Leave the site
  in charge of what it shows: a page that opens differently on a phone needs `"mobile": true` and is shown on a phone.
- Give every step that is seen a `name` and a second more than the scene needs. A scene shows that `part`, never a picture of its neighbours.
- Press what a visitor presses (keys, buttons, touch), so that the film shows what really happens. When that takes a hand on the wheel
  all the time, write a script, `{"run": "driver.js"}`: it runs in the page and moves on with the page's own clock.
- What the page knows can be kept with the pictures: `window.__keep = { frames: [] }`, one entry pushed for each picture (keys, speed, where a
  thing stands on the screen). The script does that by wrapping `__rec.next`, which the recorder calls once for every picture; the
  sample's `driver.js` shows how.
- A block of your own that shows the recording says `load: BLOCKS.site.load`. In its `draw`, `momentOf(s, t)` is the second of the recording,
  `await siteAt(momentOf(s, t))` its picture and `keptAt(s, t)` what was kept for it: a key that lights up when it is really pressed, a
  frame that follows a thing.
- Cut on the beat. `drive` runs at 120 when all scenes last whole or half seconds, so every cut falls on one.
- Several views of the same thing (its phone version, a wide one for a strip): `takes`, see `options.md`.
- If the site makes a sound of its own, film that too: many pages build it with Web Audio, and the same code plays into an
  `OfflineAudioContext`. Put it under the music with `sound.add`.
- Let the last picture lead back to the first one (the same view, words gone): reels are played round and round.

`assets/samples/teaser-own-scenes/` is a whole teaser made like this (20 s for a site that is a race): `video.json`, the scenes in `film.js`, the
script that drives (`driver.js`) and the one that records the engine (`engine.mjs`). Take the way it is made, not its look.

## 8. Look at it, then draft

    node tools/render.mjs stills 1.5,4,9 --format=9:16      # → out/still_*.jpg, a few seconds
    node tools/build.mjs draft                               # the whole film, small, with sound: out/draft.mp4, out/draft.jpg

Look at one still from the middle of every scene, in every format that is wanted, before drafting. Look for: words
over pictures, a lonely last word, a part that is cut off, a screen too small to be read, two neighbours alike. On an
upright film the lowest fifth belongs to the apps' captions and buttons; the blocks keep it free.
