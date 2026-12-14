# Module types

`case.json` → `modules` is a list. Every module is a full-bleed section 1400 px wide; `build.py` places everything with exact coordinates. Fields every module takes:

| field | meaning |
|---|---|
| `type` | one of the types below |
| `chapter` | the chapter name in the micro header ("Home", "Craft", "System") |
| `note` | optional short text in the header's middle |
| `bg` | `paper`, `alt`, `accent`, `ink` or a hex; by default backgrounds alternate by creativity level |
| `header` | `false` hides the micro header |
| `caption` | one sentence for the Behance caption field of a moving module (goes into `out/upload/README.txt`) |

Clip names refer to marks in `rec/marks.json`: each section name, each moment name, and `walkthrough` (the whole walkthrough). A clip can also be an object: `{"clip": "hero", "t": 5, "skip": 0.6, "speed": 1.5, "crop": [x, y, w, h], "as": "hero-crop"}` or fully explicit `{"clip": "x", "src": "rec/master.mp4", "ss": 12.4, "t": 6}`.

| type | what it is | fields |
|---|---|---|
| `walkthrough` | the full screencast in a browser frame. Module 1 of every web case | `clip` (default `walkthrough`), `w` (window width), `label`, `body` |
| `text` | the Behance text module: real text, pasted into a text block on upload | `title` (default `brief.name`), `body` (paragraphs, default `brief.text`), `facts` ([[label, value]], default role, stack, year, live URL) |
| `statement` | the idea: a big line and a short paragraph | `label`, `title` (3 to 8 words), `body`, `h` |
| `section` | one section of the site: desktop screen (a still or a loop) plus the phone column | `name` (section name: picks `cap/d-<name>.png` and `cap/m-<name>.png`), `clip` (play a loop in the desktop window instead of the still), `desktop`, `mobile` (other files, or `null` for no phone), `side` (`left`/`right`, default alternates), `w`, `pw` (phone screen width), `label`, `title`, `body` |
| `loops` | a grid of 1 to 6 loops with labels | `items`: [{`clip`, `label`, ...clip fields}], `cols`, `label`, `title`, `body` |
| `mobile` | a row of 3 to 5 phones | `shots` (files, default the first sections), `pw`, `label`, `title` |
| `full` | a long page in a frame, cut at `max` px | `src` (default `cap/d-full.png`), `w`, `max`, `label`, `title`, `body` |
| `type` | type specimen in the site's fonts with its real headings | `lines` (default the site's largest headings), `label` |
| `colors` | the palette as full-height swatches with HEX and RGB | `colors` (default paper, alt, accent, ink), `names`, `h` |
| `band` | a breather: one big word or line, cropped a little at the edges | `text`, `size`, `h` |
| `credits` | role and name rows, live URL, year, recognitions, over a giant wordmark | `credits` (default `brief.credits`), `word`, `size`, `label` |
| `image` | one full-bleed image (a photo from the site, a mockup, a sketch) | `src`, `h`, `pos` |
| `html` | anything else, hand-written: for creativity 8 to 10 and signature modules | `html` (absolute-positioned markup, use classes from `templates/case.css` and `.fr.clip[data-clip]` windows), `h` |

## Cover

`case.json` → `cover` (all optional): `bg` (`accent` by default from creativity 4, else `paper`), `src` (desktop shot, default the first section), `mobile` (phone shot or `false` via `"phone": false`), `logo` (a file, or `null` to set the name as a wordmark), `mark: false` (no logo), `css` (extra CSS), `html` (replace the whole cover body).

## Theme

`case.json` → `theme`: `paper`, `alt`, `accent`, `ink` (hex), `font` (body), `display` (headings), `radius` (px), `css` (extra CSS appended to the case page). The site's own `@font-face` rules are in `scout/fonts.css`; add files there by hand if a font did not come through.

## Post

`case.json` → `post`: `title`, `tags` (up to 10), `fields` (3 Behance creative fields), `tools`, `description` (default: `brief.text`). `preview.py` writes them with the upload order and settings into `out/upload/README.txt`.

## Motion

`case.json` → `motion` (optional): `gifMax` (longest module in seconds that still becomes a GIF, default 9), `gifFps` (default 12), `gifLossy` (gifsicle level, default 90).
