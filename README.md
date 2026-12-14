# behance-case

A Claude Code skill that turns a live website into a Behance case study. Give it a URL. It asks you about the project, records a full walkthrough screencast and loops of the key interactions, lays the case out in the site's own fonts and colours, and renders a cover, 2800 px modules, GIF and MP4 motion modules and the Behance text block, ready to upload.

![A case built by the skill from egor.digital](examples/egor-digital/hero.gif)

## Quick start

```bash
git clone https://github.com/Egaliy/behance-case ~/.claude/skills/behance-case
bash ~/.claude/skills/behance-case/scripts/setup.sh
```

Then, in Claude Code, in any folder:

> Make a Behance case for https://your-site.com

Claude scouts the site and asks you nine short questions: what it is, your role, the stack, what people should notice, how creative the layout should be from 1 to 10, short or full case, and links to 5 Behance cases you like. It reads those cases module by module, takes their rhythm and density, and works through the steps in [SKILL.md](SKILL.md). The result lands in `behance/<site>/out/`:

- `upload/` numbered files in Behance order: cover, the walkthrough video, GIF loops, 2800 px JPG modules, the text block as plain text, and a README with the settings, title, tags, creative fields, tools, description and a caption for every moving file
- `preview/index.html` the whole post as it will look, to check on a phone before uploading

Nothing is posted anywhere. Uploading to Behance stays your click.

## What a case looks like

The demo in [examples/egor-digital](examples/egor-digital) was built by the skill from [egor.digital](https://egor.digital) with creativity 6 and the short length.

| Cover | Walkthrough | A section with its loop |
|---|---|---|
| ![cover](examples/egor-digital/cover.jpg) | ![walkthrough](examples/egor-digital/01-walkthrough.jpg) | ![section](examples/egor-digital/04-section.jpg) |

Every case follows the same skeleton, set by [RULES.md](RULES.md):

1. The full walkthrough screencast in a browser frame
2. A Behance text module with the project, your role, the stack and the live URL (real text, so search engines and AI can read it)
3. The idea in one line
4. One module per section of the site: desktop screen or loop, phone column, a label and one or two sentences
5. Loops of every interaction you named, as GIFs
6. Mobile row, a breather, typography and colour sheets from the site
7. Credits over the wordmark

## How it works

| Step | Script | What it does |
|---|---|---|
| Scout | `scout.mjs` | Reads the site headless: frames down the page on desktop and iPhone, fonts, palette, corner radius, headings, copy, sections, interactive elements, the site's own font files, logo and photos |
| Intake | [INTAKE.md](INTAKE.md) | Nine questions to the author. The answers drive the copy, the moments to record and the layout |
| References | `refs.mjs` | Reads the 5 Behance cases the author likes: every module in order, GIFs and videos, words, gaps, background, tags, a full-length capture. Claude writes what to take from them |
| Capture | `capture.mjs` | Clean stills of every section: 1440x810 at 2x and 390x664 at 3x, with sticky bars, banners and cursors hidden |
| Record | `record.mjs` | One master video on a virtual clock (deterministic, 60 fps, 2560x1440): the whole walkthrough section by section with hovers, then each scripted moment. Every section and moment is a named mark |
| Build | `build.py` | Lays out `case.json` as one HTML page of 1400 px modules with exact screen and video windows, in the site's type and colours |
| Check | `check.mjs`, `sheet.mjs` | Type under 16 px, overlaps, text on screens, soft images, video windows that would crop or blur; a long JPG of the whole case to look at |
| Render | `render.mjs`, `motion.mjs`, `cover.mjs` | Stills at 3x downsampled to 2800 px; motion modules with the video playing under the designed module (difference matting keeps captions and frames on top); the 1616x1264 cover |
| Package | `preview.py` | Upload folder in order and a local preview page |

The layout is built from module types ([MODULES.md](MODULES.md)): walkthrough, text, statement, section, loops, mobile, full page, type, colours, band, credits, image and free HTML for art-directed modules.

## Rules worth knowing

- Video is required: the walkthrough plus a loop for each key moment. Loops ship as GIFs that loop without a jump, because Behance plays GIFs in the feed by themselves and makes a video wait for a click.
- Only the site's fonts, its palette, its corner radius. Screens are never stretched: devices are drawn in CSS at exact proportions.
- Facts come from the author or the site. The skill never invents metrics, clients or awards.
- Analytics are blocked during the run and forms are answered locally, so the site's stats stay clean and no demo form is ever sent.
- No getting around Cloudflare, logins or captchas.

## Codex, Cursor and other agents

[AGENTS.md](AGENTS.md) points any agent at the same instructions. Clone the repo anywhere and tell the agent to follow `SKILL.md`.

## Requirements

Node 18+, Python 3 with Pillow and NumPy, ffmpeg, and optionally gifsicle for smaller GIFs. Google Chrome if installed (it plays H.264 site videos in recordings), otherwise Playwright's Chromium. macOS and Linux. Recording is slow on purpose: every frame is rendered on a virtual clock, so animations come out smooth on any machine, at roughly 5 to 20 minutes per minute of video.

## Credits

Made by [Egor Galiy](https://egor.digital), design engineer. The rules come from a study of 34 featured web cases and 18 agency cases on Behance, and from building cases for real client sites with this pipeline.

MIT license.
