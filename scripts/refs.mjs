// Read the author's reference cases before designing: what do the posts they like actually do?
// node scripts/refs.mjs <case-dir> <url> [url ...]
// For a Behance project: every module in order (image, GIF, video, embed, grid, text, with size and words), the
// project's background and gap, title, description, tags, tools, appreciations, a scaled full-length capture
// (refs/NN-full.jpg) and the cover. Any other URL (Dribbble, a site) gets a full-page capture only.
// Writes <case-dir>/refs/refs.json and prints a summary per reference and for all of them together.
// Look at every refs/NN-full.jpg yourself, then write refs/NOTES.md (see SKILL.md, step 2b).
import fs from 'fs';
import path from 'path';
import { launch } from './lib/browser.mjs';

const [dir, ...urls] = process.argv.slice(2);
if (!dir || !urls.length) { console.log('usage: node scripts/refs.mjs <case-dir> <url> [url ...]'); process.exit(1); }
const R = path.join(dir, 'refs'); fs.mkdirSync(R, { recursive: true });
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'en-US' });
const out = [];

const ANATOMY = fs.readFileSync(new URL('./lib/behance-anatomy.js', import.meta.url), 'utf8');  // one expression

for (const [n, u] of urls.entries()) {
  const id = String(n + 1).padStart(2, '0');
  const p = await ctx.newPage();
  try {
    await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const isBe = /behance\.net\/gallery\//.test(p.url());
    if (isBe) await p.waitForSelector('.js-project-module', { timeout: 30000 });
    else await p.waitForTimeout(5000);
    let last = 0;
    for (let k = 0; k < 500; k++) { const h = await p.evaluate(() => { window.scrollBy(0, 900); return [scrollY + innerHeight, document.documentElement.scrollHeight]; }); await p.waitForTimeout(200); if (h[0] >= h[1] - 5) { if (last === h[1]) break; last = h[1]; } }
    await p.waitForTimeout(1500); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(500);
    if (!isBe) {
      await p.screenshot({ path: path.join(R, `${id}-full.jpg`), fullPage: true, type: 'jpeg', quality: 60 }).catch(() => {});
      out.push({ n: n + 1, url: u, kind: 'page' }); console.log(id, 'page', u); await p.close(); continue;
    }
    const r = await p.evaluate(ANATOMY);  // the file is one expression
    const el = await p.$('[class*="Project-projectModuleContainer"]') || await p.$('.project-content-wrap');
    if (el) await el.screenshot({ path: path.join(R, `${id}-full.jpg`), type: 'jpeg', quality: 55, timeout: 90000 }).catch(e => console.log(id, 'capture failed:', e.message.split('\n')[0]));
    if (r.cover) { try { fs.writeFileSync(path.join(R, `${id}-cover.jpg`), await (await p.request.get(r.cover)).body()); } catch {} }
    const s = r.stats;
    out.push({ n: n + 1, kind: 'behance', ...r, url: u });
    console.log(`${id} "${r.title}": ${s.modules} modules (${s.images} img, ${s.gifs} gif, ${s.videos} video, ${s.texts} text, ${s.words} words), ${s.screens} screens tall, gap ${r.gap}, bg ${r.bg}${r.appreciations ? ', ' + r.appreciations + ' appreciations' : ''}`);
  } catch (e) {
    out.push({ n: n + 1, url: u, err: e.message.split('\n')[0] });
    console.log(id, 'could not read', u, '→', e.message.split('\n')[0]);
    console.log('   Behance often refuses headless browsers. Open it in a real browser tool and run scripts/lib/behance-anatomy.js in the page, or ask the author for screenshots. Do not get around the block.');
  }
  await p.close();
  fs.writeFileSync(path.join(R, 'refs.json'), JSON.stringify(out, null, 1));
}
await b.close();
const be = out.filter(o => o.stats);
if (be.length) {
  const med = k => { const v = be.map(o => o.stats[k]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
  console.log(`\nall ${be.length}: median ${med('modules')} modules, ${med('gifs')} GIFs, ${med('videos')} videos, ${med('texts')} text blocks, ${med('words')} words, ${med('screens')} screens tall`);
}
console.log('→', path.join(R, 'refs.json'), '+ NN-full.jpg captures: look at them, then write refs/NOTES.md');
