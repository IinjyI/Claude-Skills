"""Builds the <LANG> user manual for <APP NAME>.

Starter for docs/manual-src/build_<lang>.py: copy it there, set LANG, then replace every <...> and the
sample chapters with the real outline. Run it from anywhere:

    py docs/manual-src/build_en.py                 # -> docs/manual-src/out/<App>_User-Manual_EN.docx
    py docs/manual-src/lib/finalize.py docs/manual-src/out/<App>_User-Manual_EN.docx

Markup inside any text: **bold**, `code or path`, [[UI label exactly as on screen]], {{link text|https://...}}.
Markup does not nest - write **Admin** or `Admin`, never **`Admin`**.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "lib"))          # project copies of the skill scripts
from docxlib import DocBuilder  # noqa: E402

LANG = "en"                                            # "ar", "en" or "fr"
APP = "<App name>"
VERSION, DATE = "1.0", "<Month YYYY>"
LOGO = os.path.join(HERE, "assets", "logo.png")        # optional; cover() skips a missing logo
SHOTS = os.path.join(HERE, "shots", LANG)              # screenshots taken with the UI in this language
DIAGRAMS = os.path.join(HERE, "diagrams")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "out", f"{APP.replace(' ', '-')}_User-Manual_{LANG.upper()}.docx")
S = lambda name: os.path.join(SHOTS, name + ".png")

# Brand colours: take them from the app's CSS (header/nav colour and its accent) so the manual looks like the app.
b = DocBuilder.for_lang(LANG, primary="133355", accent="DAA520")
b.header_footer(f"User manual — {APP}")

# ------------------------------------------------------------------ cover + contents
b.cover(LOGO, "User manual", APP, [
    ("Organisation", "<owner of the app>"),
    ("Document", "Guide to the administration panel and the <end-user> interface"),
    ("Version", VERSION),
    ("Date", DATE),
    ("Audience", "<roles that will read it>"),
], note="All names and data shown in the screenshots are fictional and were created for illustration only.")
b.page_break()
b.toc()

# ------------------------------------------------------------------ 1. Introduction
b.h1("1. Introduction", page_break=True)
b.h2("1.1 About the system")
b.p("<Two or three sentences: what the app is for, who uses it, and the main things they do with it.>")
b.h2("1.2 How the system is used")
b.p("The figure shows the usual sequence; each chapter of this manual covers one of these stages.")
b.figure(os.path.join(DIAGRAMS, f"workflow_{LANG}.png"), "Typical workflow")   # diagrams.flow_png(...)
b.table(["Stage", "What happens", "Chapter"], [
    ["<Stage 1>", "<one line>", "3"],
    ["<Stage 2>", "<one line>", "4 and 5"],
], [4.2, 10.3, 2.3])
b.h2("1.3 Roles and permissions")
Y, N = "✔", "—"
b.table(["Action", "<Role A>", "<Role B>", "<Role C>"], [
    ["<action>", Y, "<own records only>", N],
    ["<action>", Y, N, "Read only"],
], [7.6, 3.0, 3.2, 3.0])
b.h2("1.4 What you need")
b.bullets([
    "A recent browser such as Microsoft Edge, Google Chrome, Firefox or Safari.",
    "The site address, shown in this manual as `https://<app>.example.local`.",
    "A user name and password from <who creates accounts>.",
])

# ------------------------------------------------------------------ 2. Signing in
b.h1("2. Signing in")
b.h2("2.1 Sign in")
b.p("Open the site address in your browser, enter your user name and password, and select [[Sign in]].")
b.figure(S("a01_login"), "Sign-in page", max_h_cm=9)
b.callout("note", "Account lockout",
          "<State the real numbers, e.g. five wrong passwords in a row lock the account for 15 minutes.>")

# ------------------------------------------------------------------ 3. A typical screen chapter
b.h1("3. <Screen or task name>")
b.p("<One sentence: what this screen is for and how to open it.>")
b.figure(S("a10_example_screen"), "<What the figure shows>")
b.table(["No.", "Element", "What it does"], [            # numbers = the red markers in the screenshot
    ["1", "[[Add]]", "<what happens when you use it> (section 3.1)."],
    ["2", "Search box", "<what it searches>."],
], [1.5, 4.8, 10.5])
b.h2("3.1 <Doing the main task>")
b.steps([
    "Open [[<menu item>]] and select [[Add]].",
    "Fill in the fields described below. Fields marked * are required.",
    ["Select [[Save]].", "The new record appears at the top of the list."],   # a step with a second line
])
b.table(["Field", "Description"], [
    ["<Field>", "<meaning, format, limits, where it is used later>"],
], [5.6, 11.2])
b.callout("warning", "<Behaviour that surprises users>", "<What happens and what to do about it.>")
b.callout("danger", "Deleting is permanent",
          ["<Exactly what is deleted with it - verified on the demo instance.>",
           "Export what you need (section <n>) before deleting."])

# ------------------------------------------------------------------ last chapter: FAQ / troubleshooting
b.h1("<n>. Frequently asked questions")
b.table(["Problem", "Cause and solution"], [
    ["<symptom in the user's words>", "<cause and fix, with a section reference>"],
], [5.6, 11.2], size=10)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
b.save(OUT, title=f"User manual — {APP}", subject="User manual", author="<author>", keywords=f"{APP}; user manual")
print(OUT)
