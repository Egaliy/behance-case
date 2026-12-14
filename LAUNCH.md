# One case → a launch folder

**For a new website**, run the normal skill through capture, recording and packaging first. **For an existing project**, use the folder containing case.json. For a quick test run `npm run demo` after setup. A model is useful for the writing and art direction. The renderer itself runs locally without a model key.

```bash
node scripts/launch.mjs behance/my-site
node scripts/launch.mjs behance/my-site --stills --out=work/review-2
node scripts/launch.mjs behance/my-site --story=launch-2.json --out=work/version-2
```

Open `out/launch/index.html` in a browser. The renderer refuses to overwrite an existing folder. Use another output directory for revisions. Text edits belong in launch.json. Keep an unpublished project out of version control.

## Ask once

Reuse the author’s answers. If important information is missing, ask for the target audience, one desired action, public URL, authors, credits and assets to exclude. If the user has already given these details, proceed. If no reference links are supplied, use the project’s own design system. Mark uncertain claims for review in your handoff. Never create testimonials or results.

## Pick the edit

Without launch.json the CLI uses up to six titled modules, preferring their web videos, then rendered images, then desktop captures. This is a rough first edit. Review the assets. Use the article and channel-specific copy fields to finish it. A clip with its own typography may work better as a raw capture. Choose a meaningful action for each scene. A social edit takes three seconds per scene. Short media hold on the final frame. There is no audio. For a deliberate cut, choose a start time in seconds from rec/marks.json, or use a previously rendered clip.

Create launch.json next to case.json. Paths in scenes are always relative to the case directory. Use only trusted, cleared local media. The renderer accepts JPG, PNG, WebP, MP4 and GIF. Supply 1–8 scenes. Set `separate: true` only for a distinct campaign, for example a launch about the tool itself. That generates a short Behance pack instead of copying an existing out/upload folder.

```json
{
  "name": "Studio project",
  "title": "From sketch to interactive gallery",
  "url": "https://example.org/",
  "author": "Designer name",
  "credits": "Direction — Designer name",
  "summary": "A short, factual description of the project.",
  "tagline": "A gallery you can walk through",
  "accent": "#ff761d",
  "scenes": [
    {"src": "cap/d-hero.png", "title": "Enter the room.", "body": "A view of the entrance.", "alt": "Gallery entrance."},
    {"src": "rec/master.mp4", "start": 4, "title": "Look around.", "body": "Drag to rotate the view.", "alt": "The camera turns as the pointer moves."}
  ],
  "copy": {
    "articleTitle": "Why the camera follows the visitor",
    "article": "Opening paragraph.\n\n## A decision\n\nExplain the constraint and the trade-off.",
    "x": ["One observation.", "An example."],
    "linkedin": "Explain a decision to a founder.",
    "instagram": "A short visual hook.",
    "producthunt": "A maker's comment.",
    "github": "Setup and context.",
    "dribbble": "What to look at in the shot."
  }
}
```

See the [complete sample](examples/egor-digital/launch.json). The project name, URL, author and team credits all belong to the maker using the skill. No compulsory attribution is added to a client's posts. Product names and field lengths are editorial choices. Review platform-specific limits and project eligibility in the live editor.

## Review before release

| Folder | Deliverable | Editorial check |
| --- | --- | --- |
| behance | Original numbered upload kit or shorter gallery with cover, copy and film | Compare the desktop, phone and feed views. Check credits and media order. |
| dribbble | 1600×1200 stills and motion cut | Lead with a finished visual detail. |
| product-hunt | 1270×760 gallery, tagline, description and first comment | Use only for a product you can submit. |
| instagram | 1080×1350 slides and 1080×1920 Reel | Read the text at phone size. |
| linkedin | PDF carousel and post | Give the viewer one decision and its consequence. |
| x | Landscape film, poster, separate posts and thread | Check weighted character counts in the editor. |
| article | Markdown and social preview | Check facts, add your own experience, choose the original URL. |
| github | README fragment and preview image | Merge with installation and licensing information. |
| youtube | Short, thumbnail and description | Review captions, cuts and timestamps. |

Check alt-text.txt, then compare the browser mockup to the real editor. The preview simulates layout. Platform rendering can differ. manifest.json lists file hashes, sizes, media details and review warnings. A channel folder is independent of the others. Never share the entire work directory. To operate the Behance editor with an AI agent, see [PUBLISH.md](PUBLISH.md).
