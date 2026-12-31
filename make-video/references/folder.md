# When the entity is the folder of a project

`new.mjs --entity="D:/work/booking-app"` reads the folder and says what it found: what kind of project it is, its name and
purpose, how it is started, its logo, colours and pictures. `node tools/folder.mjs "<folder>"` says it again. Only the name and
the colours need a second look: a name may come from a page title or from the folder itself.

**The folder is only read.** Nothing is written, installed, built or committed in it. What has to be built, or writes files of its
own when it runs, runs in a copy.

1. [What it is, and how it is filmed](#1-what-it-is-and-how-it-is-filmed) · 2. [Starting an app](#2-starting-an-app) ·
3. [A project without pages](#3-a-project-without-pages) · 4. [Name, brand and owner](#4-name-brand-and-owner) · 5. [What stays
   closed](#5-what-stays-closed)

## 1. What it is, and how it is filmed

| `new.mjs` says | Then |
|---|---|
| a website that can be opened from its folder | everything is ready: go on as with any website. Nothing has to be online |
| ... the version built on (date) | the same with the built files. Empty lists or errors in the picture mean that it needs its server: start the app instead |
| an app that has to be started | start it (section 2) and put its address into `site.url`. From then on it is filmed like a website: `look.mjs brand`, `map`, `shots`, reels |
| nothing with pages | a film of scenes (section 3); a reel is not possible |
| holds several projects | ask which one is meant, and take that folder |

What the project does for whom stands in its README, in its pages and, if the user points to them, in its commits:
`git -C "<folder>" log`. Show what works today. A README also tells what is planned, and that does not belong in a film.

## 2. Starting an app

1. Read how it is started: the line `started by`, the README. If something has to be installed or built first, copy the project
   without `.git`, `node_modules`, `.env` files and data, and do it there.
2. Use demonstration data: the project's own examples, or a new, empty database filled with invented people and figures. Never the
   real database, never a copy of it, never the settings the real app runs with. If the app does not start without them, ask the
   user what may be used.
3. Start it in the background on a free port of its own, so that a copy the user has running is not disturbed. Then:

       "site": { "url": "http://localhost:8131/" }

   No film shows an address of this PC or of a company's network: the browser bar stays empty there, a phone shows the page's
   title. If the app has a public address, `"bar": { "address": "app.example.com" }` in `site` shows it.
4. The user may also give the address of an app that is running already (`--entity=http://localhost:3000`). Take it as it is, but
   look at what it shows: if the names and figures look real, ask before anything is filmed.
5. Signing in with a demonstration user goes into `site.before`; the password comes from the environment (`references/reel.md`,
   section 6).
6. When the film is finished, stop what you started, and only that. Write the command into the film's `README.txt`: the app has to
   run again when the site is filmed again. Words, order, look and music can be changed without it.

A program with windows (WPF, Qt, a phone app) cannot be filmed by the browser: section 3.

## 3. A project without pages

Pictures come, in this order, from

- the folder: `new.mjs` lists its larger pictures. Open each one before using it. A screenshot in a manual may show real
  customers, and pictures an app has taken or stored are never used.
- the program itself, started with demonstration input: a screenshot of its window, or what it prints, set as a block of your own
  (`references/film.md`, section 6)
- the user: ask for two or three screenshots, and say of what.

They go into `shots/` and are named by their path (`"image": "shots/window.png"`). Without any picture the film is told with
words, `steps`, `numbers`, `compare` and drawings of what goes in and what comes out. That is better than inventing a screen the
program does not have.

## 4. Name, brand and owner

- `node tools/look.mjs brand` takes logo, colours and letters from the running page, or, as long as there is none, from the files.
  Run it again when the app runs. Other logos of the project are listed by `new.mjs`.
- A project may belong to a company that is known: its `entity.json` names the folders where its projects lie (`owns`). Then the
  company's brand, last card, style and rules are used and the project's name stands small on the last card. Tell the user; it may be
  wrong.
- An app in its own colours for a company with other ones: put the app's into `colors` of the film's `video.json`.

## 5. What stays closed

`.env` files, keys, settings with passwords, databases, tables, documents and logs are not opened, not copied and not filmed.
`new.mjs` only counts them. If one of them seems to be needed, ask.

Names of the people who wrote the project do not appear in the film unless the user wants credits. The last check knows them from
the commits and looks for them in the pictures, so nobody has to write them down.
