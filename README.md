# behance-case

**Record a website once. Build a Behance project, a video and a launch kit.**

[Try the browser editor](https://egor.digital/behance-case/) · [Explore the full mockup](https://egor.digital/behance-case/preview.html) · [How I built it](https://egor.digital/blog/behance-case-skill/)

By [Egor Galiy](https://egor.digital/), design engineer. I originally built this to show the parts of a site that disappear in screenshots. Explore [seven studio projects](https://egor.digital/behance-case/#projects) made with this workflow, with 143 modules including 33 motion clips. Switch between the feed, desktop and phone views.

| [Akai Ito](https://egor.digital/behance-case/preview.html) | [Diamante](https://egor.digital/behance-case/diamante-v5.html) | [Fluently](https://egor.digital/behance-case/fluently-v4.html) |
|---|---|---|
| [![Akai Ito](https://egor.digital/behance-case/media/akai-ito-v5-cover.jpg)](https://egor.digital/behance-case/preview.html) | [![Diamante](https://egor.digital/behance-case/media/diamante-v5-cover.jpg)](https://egor.digital/behance-case/diamante-v5.html) | [![Fluently](https://egor.digital/behance-case/media/fluently-v4-cover.jpg)](https://egor.digital/behance-case/fluently-v4.html) |
| 39 modules | 34 modules | 12 modules |

Studio projects by ubernatural. These are presentation previews. The MIT license covers the code only.

## Render the sample without an AI account

Install Node.js 18+, Python 3 and FFmpeg with libx264. Run from a fresh checkout on macOS or Linux.

```bash
git clone https://github.com/Egaliy/behance-case
cd behance-case
bash scripts/setup.sh
npm run demo
```

Open **examples/egor-digital/out/launch/index.html** for the local review desk or **playground/index.html** inside that output folder for the screenshot editor. Both work without a server. Re-running will preserve your first output. Choose a new directory with `npm run launch -- examples/egor-digital --out=work/take-2`.

The [launch guide](LAUNCH.md) covers scene selection, the editable story file and nine destinations: Behance, Dribbble, Product Hunt, Instagram, LinkedIn, X, YouTube, GitHub and a Markdown article. The browser editor also lets you export a single PNG from your own image, locally.

## Use Claude Code with a website

```bash
git clone https://github.com/Egaliy/behance-case ~/.claude/skills/behance-case
bash ~/.claude/skills/behance-case/scripts/setup.sh
```

Then, in Claude Code, in any folder:

> Make a Behance case for https://your-site.com

Claude scouts the site and asks you nine short questions: what it is, your role, the stack, what people should notice, how creative the layout should be from 1 to 10, short or full case, and links to 5 Behance cases you like. It reads those cases module by module, takes their rhythm and density, and works through the steps in [SKILL.md](SKILL.md). The result lands in `behance/<site>/out/`:

- `upload/` numbered files in Behance order: cover, the walkthrough video, GIF loops, 2800 px JPG modules, the text block as plain text, and a README with the settings, title, tags, creative fields, tools, description and a caption for every moving file
- `preview/index.html` the whole post as it will look, to check on a phone before uploading

For the complete set, ask **“Make a launch kit from this website, including a Behance preview and an article.”** The agent prepares launch.json and runs the renderer. Open out/launch/index.html to compare formats, copy text and download local assets.

### Optional Behance publishing

Ask a browser-capable agent to upload a draft or publish a specific reviewed kit to your Behance handle. The [publishing workflow](PUBLISH.md) supplies the file order, settings, hash checks, checkpoints and verification steps. A signed-in browser and an agent with file upload support are required. No API keys or session export. The local queue is tested with fixtures. Live publishing has not been verified on an account. Rendering never posts anything.

## What a case looks like

The gallery also includes [LOFT Thirty One](https://egor.digital/behance-case/loft-thirty-one-v4.html), [FAERS](https://egor.digital/behance-case/faers-v4.html), [250 Broadway](https://egor.digital/behance-case/250-broadway-v4.html) and [59 Maiden Lane](https://egor.digital/behance-case/59-maiden-lane-v4.html). The offline installation test uses my own portfolio footage so no studio assets have to be redistributed with the code.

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

For pre-launch layout and interaction checks, see [site-qa](https://github.com/Egaliy/site-qa).

The layout is built from module types ([MODULES.md](MODULES.md)): walkthrough, text, statement, section, loops, mobile, full page, type, colours, band, credits, image and free HTML for art-directed modules.

## Rules worth knowing

- Video is required: the walkthrough plus a loop for each key moment. Loops ship as GIFs that loop without a jump, because Behance plays GIFs in the feed by themselves and makes a video wait for a click.
- Only the site's fonts, its palette, its corner radius. Screens are never stretched: devices are drawn in CSS at exact proportions.
- Facts come from the author or the site. The skill never invents metrics, clients or awards.
- Use staging and synthetic data. Recording mocks most non-GET requests by default and filters known analytics hosts. Real network traffic can still occur.
- No getting around Cloudflare, logins or captchas.

## Codex, Cursor and other agents

[AGENTS.md](AGENTS.md) points any agent at the same instructions. Clone the repo anywhere and tell the agent to follow `SKILL.md`.

## Requirements

Node 18+, Python 3 with Pillow and NumPy, ffmpeg, and optionally gifsicle for smaller GIFs. Google Chrome if installed (it plays H.264 site videos in recordings), otherwise Playwright's Chromium. macOS and Linux. Recording is slow on purpose: every frame is rendered on a virtual clock, so animations come out smooth on supported setups, at roughly 5 to 20 minutes per minute of video.

## Credits

Made by [Egor Galiy](https://egor.digital), design engineer. The rules come from a study of 34 featured web cases and 18 agency cases on Behance, and from building cases for real client sites with this pipeline.

MIT license.
