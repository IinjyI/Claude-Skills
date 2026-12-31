---
name: make-video
description: 'Make finished promo videos (MP4 with music) for a website, app, project, product, company or person: website reels (the real site, filmed and toured in a browser, on a laptop or a phone), product films, teasers and announcements, full tours. First asks which entity it is for, an open question answered with a website or a project folder; then which style, an existing one or a new one made by viewing videos, websites, projects or references the user names (one .md file: look, words, movement, music and an outro tone of its own); then kind, length and format. Use it whenever the user wants a video, reel, short, showcase, promo, advert, trailer, teaser, demo, explainer or walkthrough of a site, portfolio, app, project or product, wants "another one like the last video", a video style made or changed, or such a film changed, shortened or redone, even if they only name a website or folder, also in Arabic (فيديو, ريل, إعلان). Not for editing camera footage, cutting or subtitling recordings, or browser GIFs.'
---

# Make a video

The real website or app is filmed in a hidden browser, the film is drawn picture by picture in code, the music is computed for
its cuts, ffmpeg joins it. A film is a folder with one `video.json` in it: whatever the user wants different is changed there
and built again. How films look, talk, move, sound and end is written down in a **style**, one `.md` file that many films share.
Everything happens on this PC.

`SKILL` stands for the folder of this file. Commands run in the film's folder unless they begin with `SKILL`.

## 1. Ask

**First the entity, alone, as an open question.** If the message doesn't name it, ask in plain text and wait for the answer:

> Which entity is the video for? Please send me its website or the folder of its project.

No question box here and nothing to choose from: no websites and no folders, neither as options nor as examples, even if some are
known from earlier films. A box can only offer ready-made answers, and the user wants to name the entity, not to pick one from a list.
"This project" means the folder the user is working in.

**Then the rest, in one question box** (the AskUserQuestion tool; plain text if there is none), without the questions the user has
already answered:

| Header | Question | Options |
|---|---|---|
| Style | Use an existing style, or create a new one? | the existing ones, by name, each with what is special about it: `node "SKILL/scripts/style.mjs" list --entity=<entity>` puts the one meant for this entity first, recommend that · **Create a new style**: made by looking at videos, websites, projects or pictures the user names |
| Kind | What kind of video? | **Website reel (showcase)**: the real site on screen, scrolled, clicked, with short notes · **Product film**: what an app or a service does, told with its real screens · **Teaser or announcement**: a few strong lines and pictures for one piece of news · **Full tour**: every feature, in chapters |
| Length | How long? | Short (15 to 20 s) · Medium (30 to 40 s) · About a minute · Long (2 to 4 min) |
| Format | Where will it be shown? (more than one is possible) | Vertical 9:16 (Instagram, TikTok, Shorts) · Landscape 16:9 (YouTube, LinkedIn, presentations) · Square 1:1 |

More than three styles: show the three nearest, the others by name in the question. **If a new one is wanted**, ask openly, in plain
text, what it should be made from (videos, websites, folders of projects, pictures: one is enough, several are better) and what it
should be called. Nothing to choose from here either. An example in the message ("make it like this video") has answered it already: a
new style, made from that, named after the entity unless the user says otherwise.

When only a style is wanted and no film ("make a style out of these two videos"), none of this is asked: go to section 2.

After step 3, when the choices can name real things, ask a second box about the details, with the option you recommend first.
Leave it out if the user wants no more questions ("just make it"). Look, music and ending come from the style, so with a style the
first row is enough; ask the others only for a film without one, or when the user wants this film to differ.

| Header | Question | Options |
|---|---|---|
| Must be in | What must the film show? (several) | the four most likely pages, features or pieces of work, by the names they have on the site or in the app |
| Look | What should it look like? | Reels: paper sheet with notes and a loupe · brand colours · laptop on a desk · laptop in a studio or in the dark. Films: colourful · dark · light |
| Music | Which music? | the two moods that fit best · my own file · none |
| Ending | How should it end? | Contact card: name and website · Company card: logo, name, product · No last card |

Never more than the open question, these two boxes and the one about a new style, and never a question whose answer can be looked up:
for the rest take a sensible default and name it at the end. If nobody can answer, take the defaults: the style meant for the entity, a
reel for a bare website, short, vertical.

A name instead of a website or a folder ("for the bakery"): see whether it is known already (`node "SKILL/scripts/new.mjs" --entities`;
that list is for you, not for the user), otherwise look for the official website, and say which one you took. Whether a client or
another person may be named in the film is the user's decision; if the entity's rules don't settle it and somebody's name would be
seen, ask. The film speaks for the entity: if the site or the project belongs neither to the user nor to a client of theirs, ask what
the film is for, and don't make it look as if its owner had made it.

## 2. The style

One file, `<name>.md`: ground, colours, letters, how much is on screen, movement, words, music, last card, what doesn't belong, and at the
end the settings the tools read. Its picture (`look.jpg`) and its sound (`tone.mp3`) lie beside it in a folder of the same name.

**Every style has one outro tone**: three to six notes that begin with the last card. They are the same in every film of that style,
whatever its music, and no other style ends on them, so that people know who is speaking before they have read it. Never change it for a
single film.

Two styles come with the skill: `measuresoft` for the projects of MeasureSoft, `IinjyI` for everybody else.

- **An existing one**: `--style=<name>` when the film is started. Left out, it is the one meant for the entity. A style file the user
  hands over works too: `--style="D:/somewhere/their.md"`.
- **A new one**: read `references/style.md`, then

      node "SKILL/scripts/style.mjs" new <name> --for=<entity> --from="<video>" --from=<website> --from="<folder>" --from="<picture>"

  It looks at everything that was named, measures it and begins the file. The rest is yours: look at the pictures it made, write down what
  you see, compose the tone, make picture and sound, `check`. Show the user `look.jpg` and let them listen to `tone.mp3` before the film
  is made; what they want different goes into the file.
- **A film that has been begun already**: `style.mjs use <name> "<the film's folder>"`.

What the user says about one film belongs into its `video.json`; what they say about all of them belongs into the style file, so that nobody
has to be told twice.

## 3. Start the film

```
node "SKILL/scripts/new.mjs" --entity=example.com --kind=reel --length=short --format=9:16 --name="Portfolio reel"
node "SKILL/scripts/new.mjs" --entity="D:/work/booking-app" --kind=product --length=medium --format=16:9
```

`--entity` a website, the folder of a project, or an app that is running (`http://localhost:3000`) · `--style` a style, or `none` ·
`--kind` reel, product, teaser, tour · `--length` short, medium, minute, long or seconds · `--format` one or several with commas ·
`--mobile` films the phone version · `--folder`, `--output` other places for the film · `--site-folder` the website's files on this PC ·
different from the style in this film only: `--look` for reels, `--sound` bright, calm, drive, warm, cinematic, east, none, `--end`
contact, company, none. It copies the tools, the style and a first `video.json` into a folder of its own. If the entity is known from an
earlier film, it adds the brand and prints the rules the user has set for it: follow them. (`--check` says whether anything is missing on
this PC.)

**Read `style.md` in the film's folder and look at `style/look.jpg` before you write anything.** Then look at the films the entity already
has, those of the same kind first; `new.mjs` lists them (`python tools/sheet.py film "<film>" earlier.jpg 3`). People put a new film next
to the old ones and expect one series: a film that did not look like the others was made again from the beginning. A style may name an
engine its films are made with; then `new.mjs` starts nothing and says where to go on. Use that engine instead of the scenes of this skill.

**A project folder** is read, never changed. `new.mjs` says what lies in it: a website is filmed from there, an app has to be started
first, with demonstration data, and a project without pages becomes a film of scenes. Read `references/folder.md` for how.

A new entity: `node tools/look.mjs brand`, then look at `brand/brand.jpg`. Are the name, the logo and the colours really
theirs? Correct `brand/brand.json` if not. If a website does not open, say so and ask for the right address, or for the site's files.

`node tools/look.mjs map` lists what is on the page and how to address it.

## 4. Write the film

- **Reel**: read `references/reel.md`, then write `headline` and `tour`.
- **Product film, teaser, tour**: read `references/film.md`, then write `shots` and `scenes`.
- All other settings are in `references/options.md`.
- A teaser, or a site that is itself an experience (a game, 3D, a map), deserves pictures of its own instead of the ready-made
  blocks: sections 6 and 7 of `references/film.md`.
- Four finished films to learn from lie in `assets/samples/`: `website-reel.json`, `client-reel.json` (a site made for a client who
  is not named), `company-film.json` (scenes made only from a company's website), `teaser-own-scenes/` (20 s for a site that is a
  race, every scene drawn for this film). They show how a film is built; how yours looks and talks stands in its `style.md`.

What users have asked for again and again, so it holds for every film in every style:

- **Informative and lively.** Something new at least every four seconds, the real thing on screen, no layout twice in a row.
  Each line says what somebody gets or can do.
- **Only what is true.** Every claim and figure comes from the site, the app or the user. Screens with invented data say so on
  the last card.
- **Readable.** 20 letters a second. If it does not fit, cut words, not time.
- **Private things stay private**: no e-mail address, phone number, real employee, salary, server name or address in the
  picture; no client name and no credits unless the user wants them. Put words that must not appear into `never` of the
  film's `video.json`.
- **Calm camera.** One distance and one lens. No zooming in, no sudden moves, no drawn hands.
- A film shown as an example is an inspiration, not something to copy.

## 5. Try, look, improve

```
node tools/record.mjs preview                 # reels: half a minute; the time table and everything that does not fit
node tools/render.mjs stills 1.5,4,9          # single pictures of the film, a few seconds
node tools/build.mjs draft                    # the whole film, small, with sound, about a minute
```

Open the pictures these write (`take/preview.jpg`, `out/still_*.jpg`, `out/draft.jpg`) and look at them as a viewer would, and beside
`style/look.jpg`: do they belong together? Mend what is wrong and look again; this loop costs seconds, a finished film costs minutes.
Check every wanted format (`--format=16:9`). When the user should choose a look or the wording, show them stills now, not after the final.

## 6. Finish

```
node tools/build.mjs final                    # in the background; 5 to 10 min for 20 to 40 s of film
```

It films the site at full quality, draws, makes the sound, joins, writes the film into the entity's folder (earlier films are never
overwritten) and checks reading time, overlaps, flashes, private words, size, loudness and the outro tone. Read the findings and then
look at `out/film 9x16.jpg` yourself: the checks don't know whether the film is good. `references/trouble.md` explains every finding,
what to do when a tool stops or a build was interrupted, and how long things take.

## 7. Hand over

Tell the user, in plain words: where the film is, how long it is, what it shows from beginning to end, which style it is in, what you
decided for them, and what they should know: which data is invented, that the music was measured and not heard, that a
later change to the site makes the film outdated. Then offer what can be changed quickly: words, order, look, music, length, format.

For changes later: find the film's folder (it lies in the entity's `source` folder), edit `video.json`, look, build again.

`node "SKILL/scripts/new.mjs" --remember="<the film's folder>"` keeps a new entity for next time. Do it when the user is happy, and
write rules they gave for it into `rules` of its `entity.json`, so that nobody has to be told twice. It is kept on this PC, in
`~/.claude/make-video/entities`, outside the skill: the skill lies in a repo, and names of clients do not belong there. New styles are
kept beside it, in `~/.claude/make-video/styles`, for the same reason.
`node tools/build.mjs tidy` frees the space of the single pictures.

The skill's source is the folder `make-video` in the user's skills repo, `D:\MIT\Skills`. When something in the skill has changed, copy
it there too and commit it, without trailers; push only when the user asks. No client and no colleague is named in the skill, not in a
rule, a sample or a commit message.
