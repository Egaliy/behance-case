# Rules for a Behance web case

These rules come from studying 34 strong web-design cases on Behance (picked by appreciations and Featured ribbons), 18 cases by top web agencies, and several rounds of review on real client cases. Follow them unless the author's brief says otherwise. The brief wins.

## What strong cases have in common

| | value |
|---|---|
| Modules per post | median 14 (range 6 to 26); agency cases go to 30 to 40 |
| Post height at 1400 px | median about 15 300 px (about 11 screens) |
| Gap between modules | 0 in most posts |
| Posts with motion (GIF or video) | 30 of 34 |
| Module types overall | 310 images, 87 video embeds, 79 GIFs |
| Words in the whole post | 40 to 150 |

## Before designing

0. **Look at what the author likes.** Ask for 5 Behance cases they would want theirs to feel like (INTAKE.md, question 9) and study them (`refs.mjs`) before designing. Their taste decides density, rhythm and how wild the post gets; these rules decide the rest.
1. **Ask first.** Run the intake (INTAKE.md) before anything is captured. The site shows what was built; only the author knows why, for whom, with what, and what they are proud of. A case without the author's answers is a screenshot gallery.
2. **Only work the author made or may show.** The skill makes cases for the author's own sites. If a site is behind Cloudflare, a login or a captcha, do not get around it: ask the author for a screen recording or screenshots instead.
3. **The material is the live site plus what the author gives.** Process files, sketches and photos from the author go in too; nothing is invented or generated without asking.

## Video (required)

4. **Every web case has a full walkthrough screencast.** One recording of the whole site in one smooth scroll, with a visible cursor, in a browser frame. It is module 1.
5. **Key moments get their own loops.** Every interaction the author named in the intake, plus the preloader, the hero, hovers, carousels, menus, drags and toggles the site has, gets a 4 to 8 s loop. Loops become GIFs, because Behance plays GIFs in the feed by themselves and makes a video wait for a click; aim for 8 or more GIFs in a short case. The end crossfades into the start, so the loop has no jump. Longer clips, like the walkthrough, stay MP4.
6. **A loop starts on the moment.** Cut clips from the time spent on a section, not from the scroll that gets there. If a loop does not read in the first second, recut it.
7. **Video windows are exact.** A window has the clip's aspect ratio, is never tilted or skewed, and is at most half as wide in CSS px as the clip is in pixels. `check.mjs` enforces this.

## Structure

8. **The cover is one idea.** One object or scene (the site in a browser, the app in a hand, the logo on the brand's colour or photo), on 50 to 70% of the frame, no sentences. 1616 × 1264, still readable at 404 × 316.
9. **Module 2 is a Behance text module.** Real text, not an image: project name, two or three short paragraphs, then role, stack, year and the live URL. It is the only part of the post search engines and AI read.
10. **Chapters follow the site.** Idea, then one chapter per page or section in the site's order (desktop screen, mobile column, loops of what moves there), then craft (interactions, components), then the system (typography, colour), then credits.
11. **Length by mode.** `short`: 14 to 18 modules. `full`: 30 to 40 modules that show every page, section and animation. Every module earns its place.
12. **End on credits over the wordmark.** Role and name rows, the live URL, the year, recognitions if any. No "Thank you" module, no random collage.

## Look

13. **The site's identity is the case's design.** Its fonts only, its palette (2 or 3 colours alternating between modules, never two neighbours the same), its corner radius (square site, square case). Find 3 to 5 signature pieces of the site (a nav, a card, a loader, a pattern, the logo) and reuse them as the post's own system.
14. **Small screens, lots of air.** A phone takes about 20% of the module width, a desktop screen 55 to 70%. At least 40% of a module is empty.
15. **Never stretch a screen.** Devices are drawn in CSS at exact proportions (`templates/kit.css`): a 390 × 844 iPhone whose page area takes the 390 × 664 mobile capture 1:1, a browser with a 16:9 viewport that takes the 1440 × 810 desktop capture. Perspective is projection, never a squash.
16. **One micro header on every module**: number, chapter, live URL. It ties 15 or 40 images into one object.
17. **Breathers.** After 3 or 4 dense modules, one calm one: a big word, a colour field, one loop.

## Type

18. **Four sizes.** Display, heading, body, label. Nothing under 16 px at 1400 width (that is about 4.5 px on a phone), body at least 20 px, at most 8 font/size pairs in the whole post.
19. **Text never sits on a screen or a busy photo.** If a line matters, it gets its own space.

## Copy

20. **English, short.** Labels are tiny ("03 Selected work"), headlines 3 to 8 words, body at most 2 or 3 sentences per module.
21. **Facts only from the brief or the site.** No invented metrics, clients, awards or quotes. If the author did not say it and the site does not show it, it is not in the case.
22. **Write like a person.** No em dashes, no "not X but Y", no lists of three adjectives, no "seamless", "elevate", "delve", "crafted", "cutting-edge". Name the actual thing: "a globe of where visitors come from", not "an immersive data experience".

## Quality

23. **No upscaled pixels.** Every image has at least 2× its CSS size in real pixels. Stills are shot at 3× and downsampled to 2800 px.
24. **Check, then look.** `check.mjs` must print `clean`. Then look at the whole post (`sheet.mjs`) at least twice: overlaps, empty screens, a pinned section captured blank, a cookie banner, a half-finished reveal.
25. **Upload as designed.** Spacing between modules 0, project background set to the paper colour, modules in order. Fill every field: title, 10 tags, 3 creative fields, tools, a description with the live link, and a caption on every GIF and video. `out/upload/README.txt` has all of it.

## Privacy and honesty

26. **The run leaves no trace on the site.** Analytics requests are blocked during scouting, capture and recording. Forms are answered locally, so a demo submission is never sent. Demo data only, never a real person's details.
27. **Never publish for the author.** The skill stops at a folder ready to upload and a local preview. Posting to Behance is the author's click.

## Creativity, 1 to 10

The author picks a number in the intake. It sets how free the layout is.

| | Level | Layout |
|---|---|---|
| 1 to 3 | clean | One paper colour, screens centred, no tilt, quiet type. Reads like a product page. |
| 4 to 6 | editorial | 2 or 3 colours alternating, desktop and phone in a zig-zag, a big cropped word as a breather, display type at 96 px. |
| 7 to 10 | expressive | Stills tilt in 3D, phones overlap screens, display type at 124 px, accent-colour modules. From 8 up, write custom `html` modules built from the site's own signature pieces (its nav as chapter bar, its cards as captions, its loader as a module). Video windows still never tilt. |
