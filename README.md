# Claude skills

Skills written for Claude Code and the Claude app, one folder per skill.

| Skill | What it does |
|---|---|
| [notion-sync](notion-sync/SKILL.md) | Turns a repo's commits, or a folder's Claude Code work, into tasks in the Notion "Projects & Tasks" tracker and/or daily progress reports in the user's Discord channel (asks which first) |
| [user-manual](user-manual/SKILL.md) | Builds an illustrated end-user manual (Word and PDF) from the running app, with annotated screenshots, in Arabic, English or French |
| [tender-response](tender-response/SKILL.md) | Builds a bid response from a tender: compliance checklist, technical offer, architecture diagram, priced cost model, vendor quotation pack and compliance audit |
| [make-video](make-video/SKILL.md) | Makes finished promo videos (MP4 with music) for a website, app, project or company: showcase reels of the real site, product films, teasers and full tours; asks first which entity it is for (a website or a project folder), then for the style (an existing one, or a new one made by looking at videos, websites or projects you name; every style has one outro tone of its own), kind, length and format |

## Packaging

A skill is uploaded as a `.skill` file built from its folder with skill-creator's `package_skill` script.
Packages are build output and stay out of the repo (`packages/` is ignored).
