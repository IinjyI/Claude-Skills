# Demo instance, demo data and screenshots

## Contents
1. Run a throwaway instance
2. Demo data
3. Shot list and naming
4. Capturing web apps (any framework, including Python web apps)
5. Capturing desktop Python apps
6. Command-line apps
7. Several languages

---

## 1. Run a throwaway instance

Screenshots must come from the **current code** with **fictional data**. Never point the app at the
user's real database, and don't stop or reconfigure anything the user is running without asking.

- Build/publish into the session scratchpad and run it on an unused port (e.g. 5199). If a rebuild fails
  because a DLL or file is locked, it's your own earlier instance still running: stop that one first.
- Give it its own database, named `<App>_DocsDemo` or a fresh SQLite file in the scratchpad. Apply the
  schema the way the project does (migrations, `manage.py migrate`, `alembic upgrade head`, the app's own
  seeding on start).
- Create one demo account per role with known passwords, and never use the user's real accounts. If
  the app only creates its first admin from configuration, use that mechanism.

Typical start commands:

| Stack | Command (port 5199, separate database) |
|-------|------------------------------------------|
| ASP.NET Core | `dotnet publish -c Release -o <scratch>/app-pub`, then in that folder set `ASPNETCORE_URLS=http://localhost:5199`, `ConnectionStrings__DefaultConnection=Server=(localdb)\mssqllocaldb;Database=<App>_DocsDemo;Trusted_Connection=True;MultipleActiveResultSets=true`, `ASPNETCORE_ENVIRONMENT=Production` and run `dotnet <App>.dll` |
| Flask | `flask --app <module> run --port 5199` with the database URL env var pointing at a scratch SQLite file |
| Django | `py manage.py migrate --settings=<proj>.settings_docs` then `py manage.py runserver 5199 --settings=...`; a small settings module that imports the real one and overrides `DATABASES` |
| FastAPI | `uvicorn <module>:app --port 5199` with the DB URL env var overridden |
| Streamlit | `streamlit run app.py --server.port 5199 --server.headless true` |
| Node | `PORT=5199 DATABASE_URL=... npm start` |

Run the server as a background task. When finished, stop it and drop the demo database.

SQL Server seeding with `sqlcmd`: use `-I` (QUOTED_IDENTIFIER, which filtered indexes require), `-f 65001` (UTF-8
files, needed for Arabic text) and `-b` (stop on the first error).

## 2. Demo data

The screenshots are the most-read part of a manual. Empty tables and "Test User 1" make it look unfinished.

- **Through the UI where practical**: creating the first records through the real forms exercises the
  features you are documenting and catches broken flows.
- **By script for volume**: history, answers, logs and statistics need dozens or hundreds of rows. Write
  SQL or ORM scripts and keep them in `docs/manual-src/seed/` so the next update can recreate everything.
- **Plausible and fictional**: names, organisations and countries that fit the app's real audience
  (e.g. Arabic, African and French names for an international training centre), mixed genders, realistic
  ranks/titles. No real persons.
- **Relative dates**: compute dates from "today" in the app's timezone, so "today", "this week" and
  "upcoming" views have content whenever the manual is rebuilt.
- **Fill every state you will show**: an item submitted, one pending, one closed, an error, an empty list
  if the manual explains it.

## 3. Shot list and naming

Plan the shots from the outline before capturing. Name files by audience prefix and order, so the folder sorts
like the manual:

- `a##_...` admin
- `b##_...` second staff role
- `c##_...` read-only role
- `t##_...` end user
- `r##_...` registration or other public pages

For example `a20_add_course_errors.png`. Keep one capture script per chapter or per role (`capture_admin.py`,
`capture_user.py`), so a single area can be retaken after a fix.

## 4. Capturing web apps

Use `scripts/capture.py` (Playwright, with the installed Edge/Chrome, else `py -m playwright install chromium`).

```python
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "lib"))
from capture import *

LANG = "ar"
configure(base="http://localhost:5199", shots=os.path.join(HERE, "shots", LANG))
with sync_playwright() as p:
    b = launch(p)
    page = new_context(b, locale="ar-EG", timezone="Africa/Cairo", cookies={"lang": LANG}).new_page()
    login(page, "admin", "Demo@2026")
    go(page, "/Admin")
    shot(page, "a03_dashboard")                                    # viewport
    mark(page, [{"sel": "a[href='/Admin/AddUser']", "num": 1},
                {"sel": "input[name=userSearch]", "num": 2, "side": "left"}])
    shot(page, "a05_users", selector=".card:nth-of-type(1)")       # one element + margin
    clear_marks(page)
    shot_union(page, "a20_form", ["form h2", "form button[type=submit]"], margin=14)  # header to button
    set_id(page, "[...document.querySelectorAll('tbody tr')].pop()", "lastRow")       # target hard rows
    b.close()
```

Practices that made the difference:

- **One viewport for everything**: 1440×900 at scale 1.5. The manual looks consistent and text stays sharp at A4 width.
- **Crop to the subject.** Use `selector=` or `shot_union` around the form or table being explained; save full
  pages for overviews.
- **Number markers in reading order** for the manual's language (right-to-left in Arabic), and put the
  badge on the side that does not cover the label (`side="left"` for controls on the right edge in RTL).
- **Hide noise** with `hide(page, ".toast, .cookie-banner, #debug-toolbar")`.
- **Show results, not just forms**: after a procedure, capture the success message, the new row, or the error
  messages a user will actually meet (submit a form with required fields empty).
- **Wait correctly**: `go()` waits for `networkidle`. Apps with a permanent socket (Streamlit, Blazor
  Server, live-reload) never get there. Use `go(page, path, wait="load", settle_ms=2500)` or
  `page.wait_for_selector(...)`. Wait for chart animations (`page.wait_for_timeout(2500)`) before shooting
  dashboards.
- **Light and dark, other languages**: separate contexts (`new_context(b, dark=True)`, or the cookie the
  app uses). Show them once in the manual, not for every screen.
- **Per-role views**: log in as each role in its own context and capture what that role sees.
- **Downloads**: `with page.expect_download() as d: page.click(...)`. Then open the file to check what
  you're about to describe (CSV columns, PDF contents).

Python web frameworks (Flask, Django, FastAPI, Streamlit, Dash, Gradio) are captured exactly like this.
Only the start command and the waiting strategy differ.

## 5. Capturing desktop Python apps (Tkinter, PyQt/PySide, wxPython)

These need the interactive desktop: the app's windows appear on the user's screen while capturing, so
say so before starting.

- **Qt, in process (cleanest)**: write a small harness that imports the app, builds its main window, drives
  it through the app's own methods or `QTest`, and saves `widget.grab().save(path)` for each state. It
  works with `QT_QPA_PLATFORM=offscreen`, with no window chrome and no screen needed. Widget geometry
  (`w.mapTo(window, QPoint(0, 0))`, `w.size()`) gives the boxes for `annotate.py`.
- **Any toolkit, from outside**: start the app as a subprocess, find and focus its window with `pywinauto`
  (`Desktop(backend="uia").window(title_re=...)`), drive it with `click_input()` / `type_keys()`, then
  `PIL.ImageGrab.grab(bbox=window.rectangle())`. Call `ctypes.windll.shcore.SetProcessDpiAwareness(2)` first
  so coordinates are real pixels on scaled displays. Control rectangles from pywinauto, minus the window
  origin, give the boxes for `annotate.py`.
- **Tkinter in process**: `root.update()` then `ImageGrab.grab(bbox=(root.winfo_rootx(), root.winfo_rooty(), ...))`.
- Add markers afterwards with `scripts/annotate.py in.png out.png marks.json`. Its markers look the same as
  the web ones.

## 6. Command-line apps

Run the real commands against demo data and paste the actual output into `b.code(...)`. Trim long output
with an explicit `...` line, and keep lines under about 95 characters (8 pt code font at A4 width). For a terminal-window look,
render the output as HTML with `diagrams.html_png`. Explain flags in a table, `Option | Meaning | Example`.

## 7. Several languages

- Capture each language with the **UI switched to that language** (cookie, query string, account setting,
  or `locale=`), into `shots/<lang>/` with the **same file names**. The build scripts then differ only in
  `LANG`.
- If the app doesn't support a manual language (e.g. no French UI), reuse the closest language's shots,
  quote labels as they appear on screen, and tell the user.
- Admin areas are often available in fewer languages than the end-user area. Check each area separately.
