// Checks before rendering. Exit code 1 on errors.
// node scripts/check.mjs <case-dir>
// type:   text under 16 px, text off its module, clipped or overlapping text, more than 8 font/size pairs or 3 families
// images: every <img> must have at least 2x its CSS size in real pixels (else it renders soft at 2800 px)
// video:  every clip window must match its clip's aspect (±2%) and be at most half the clip's pixel width
import fs from 'fs';
import path from 'path';
import { openCase } from './lib/page.mjs';

const [dir] = process.argv.slice(2);
if (!dir) { console.log('usage: node scripts/check.mjs <case-dir>'); process.exit(1); }
const CL = fs.existsSync(path.join(dir, 'clips.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'clips.json'), 'utf8')) : {};
const { b, p, mods } = await openCase(path.join(dir, 'case.html'));
const r = await p.evaluate(() => {
  const mods = [...document.querySelectorAll('.m')]; const out = { sizes: {}, errs: [], warns: [] };
  const leafs = [...document.querySelectorAll('body *')].filter(e => { if (e.closest('.phone, .bar, svg, .fr, script, style, .tx, .glyph, .spec')) return false;
    return [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); });
  const boxes = [];
  for (const e of leafs) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    const rr = document.createRange(); rr.selectNodeContents(e); const bb = rr.getBoundingClientRect(); if (!bb.width) continue;
    const fs = Math.round(parseFloat(cs.fontSize)); const fam = cs.fontFamily.split(',')[0].replace(/["']/g, ''); const key = `${fam} ${fs}`;
    const sec = e.closest('.m'); if (!sec) continue; const mod = mods.indexOf(sec) + 1; const txt = e.textContent.trim().slice(0, 40);
    const deco = fs >= 160 || e.closest('.band'); // giant cropped words are graphics
    if (!deco) out.sizes[key] = (out.sizes[key] || 0) + 1;
    if (!deco && fs < 16) out.errs.push(`M${mod} text ${fs}px < 16: "${txt}"`); else if (!deco && fs < 20 && txt.length > 60) out.warns.push(`M${mod} long text at ${fs}px: "${txt}"`);
    const sb = sec.getBoundingClientRect(); if (!deco && (bb.right > sb.right + 1 || bb.left < sb.left - 1 || bb.bottom > sb.bottom + 1)) out.errs.push(`M${mod} text runs off the module: "${txt}"`);
    if (!deco) boxes.push({ bb, mod, txt, e }); }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], c = boxes[j]; if (a.e.contains(c.e) || c.e.contains(a.e)) continue;
    const ix = Math.min(a.bb.right, c.bb.right) - Math.max(a.bb.left, c.bb.left), iy = Math.min(a.bb.bottom, c.bb.bottom) - Math.max(a.bb.top, c.bb.top);
    if (ix > 4 && iy > 4) out.errs.push(`M${a.mod} text overlaps: "${a.txt}" × "${c.txt}"`); }
  // text over screens
  for (const t of boxes) for (const s of document.querySelectorAll('.scr, .fr, .phone')) { const sb = s.getBoundingClientRect(); const ix = Math.min(t.bb.right, sb.right) - Math.max(t.bb.left, sb.left), iy = Math.min(t.bb.bottom, sb.bottom) - Math.max(t.bb.top, sb.top); if (ix > 4 && iy > 4 && !s.contains(t.e)) out.errs.push(`M${t.mod} text sits on a screen: "${t.txt}"`); }
  const fams = new Set(Object.keys(out.sizes).map(k => k.replace(/ \d+$/, ''))); const n = Object.keys(out.sizes).length;
  if (n > 8) out.warns.push(`${n} font/size pairs (aim for ≤ 8): ${Object.keys(out.sizes).join(' · ')}`);
  if (fams.size > 3) out.warns.push(`${fams.size} font families: ${[...fams].join(', ')}`);
  out.soft = [...document.querySelectorAll('img')].filter(i => !i.closest('.fr.clip')).map(i => { const r = i.getBoundingClientRect(); const fit = getComputedStyle(i).objectFit;
    if (!i.naturalWidth) return { src: i.getAttribute('src'), up: 99, mod: mods.indexOf(i.closest('.m')) + 1 };
    const need = fit === 'cover' ? Math.max(r.width * 2 / i.naturalWidth, r.height * 2 / i.naturalHeight) : fit === 'contain' ? Math.min(r.width * 2 / i.naturalWidth, r.height * 2 / i.naturalHeight) : r.width * 2 / i.naturalWidth;
    return { src: i.getAttribute('src'), up: +need.toFixed(2), mod: mods.indexOf(i.closest('.m')) + 1 }; }).filter(x => x.up > 1.05 && x.mod > 0);
  return out; });
for (const m of mods) for (const c of m.clips) {
  const cl = CL[c.name]; if (!cl) { r.errs.push(`M${m.i} window "${c.name}" has no clip in clips.json`); continue; }
  const sw = cl.crop ? cl.crop[0] : cl.w, sh = cl.crop ? cl.crop[1] : cl.h;
  if (Math.abs((c.w / c.h) / (sw / sh) - 1) > 0.02) r.errs.push(`M${m.i} window "${c.name}" is ${(c.w / c.h).toFixed(3)}, its clip ${(sw / sh).toFixed(3)}: the video would be cropped`);
  if (c.w > sw / 2 + 1) r.errs.push(`M${m.i} window "${c.name}" is ${Math.round(c.w)} css px wide, clip has ${sw} px: soft at 2800 (max ${Math.floor(sw / 2)})`);
}
await b.close();
console.log('type scale:', Object.entries(r.sizes).map(([k, v]) => `${k}×${v}`).join(' · '));
r.warns.forEach(w => console.log('warn ', w));
r.soft.forEach(x => console.log(`ERROR M${x.mod} ${x.src} is upscaled ${x.up}x (needs a bigger source or a smaller slot)`));
r.errs.forEach(e => console.log('ERROR', e));
const n = r.errs.length + r.soft.length;
console.log(n ? `${n} errors` : `clean: ${mods.length} modules, ${mods.reduce((a, m) => a + m.clips.length, 0)} video windows`);
process.exit(n ? 1 : 0);
