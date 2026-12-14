// Stage 1: read a site before designing its case.
// node scripts/scout.mjs <url> <case-dir>
// Writes <case-dir>/scout/: d/*.jpg and m/*.jpg (frames down the page, to look at), style.json (fonts, colours,
// corner radius, headings, copy, sections, interactive elements), fonts/ + fonts.css (the site's own web fonts,
// for rendering the case locally), logo.(svg|png), img/ (the site's photos). Creates case.json if it is missing.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { launch, newPage, dismissCookies, warm, writeJSON, readJSON } from './lib/browser.mjs';

const [url, dir] = process.argv.slice(2);
if (!url || !dir) { console.log('usage: node scripts/scout.mjs <url> <case-dir>'); process.exit(1); }
const S = path.join(dir, 'scout');
for (const d of ['d', 'm', 'fonts', 'img']) fs.mkdirSync(path.join(S, d), { recursive: true });

// ---------- in-page readers
const STYLE = () => {
  const vis = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight; });
  const fonts = {}, bgs = {}, fgs = {}, radii = {}, heads = [];
  for (const e of vis) {
    const s = getComputedStyle(e); const r = e.getBoundingClientRect();
    const txt = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim();
    const fam = s.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    if (txt) {
      const k = `${fam}|${s.fontWeight}`; fonts[k] = (fonts[k] || 0) + txt.length; fgs[s.color] = (fgs[s.color] || 0) + txt.length;
      const fz = parseFloat(s.fontSize); if (fz >= 28 && txt.length > 2) heads.push([Math.round(fz), txt.slice(0, 160), fam]);
    }
    if (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') bgs[s.backgroundColor] = (bgs[s.backgroundColor] || 0) + r.width * r.height;
    const rad = parseFloat(s.borderTopLeftRadius); if (r.width > 60 && r.height > 30 && (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.borderTopWidth !== '0px' || e.tagName === 'IMG' || e.tagName === 'VIDEO')) { const k = Math.round(rad); radii[k] = (radii[k] || 0) + r.width * r.height; }
  }
  return { fonts, bgs, fgs, radii, heads };
};

const PAGE = () => {
  const vh = innerHeight, vw = innerWidth, sy = scrollY;
  const uniq = e => {
    if (e.id && document.querySelectorAll('#' + CSS.escape(e.id)).length === 1) return '#' + CSS.escape(e.id);
    const parts = [];
    for (let n = e; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (n.id && document.querySelectorAll('#' + CSS.escape(n.id)).length === 1) { parts.unshift('#' + CSS.escape(n.id)); return parts.join(' > '); }
      const sib = [...n.parentElement.children].filter(c => c.tagName === n.tagName);
      parts.unshift(n.tagName.toLowerCase() + (sib.length > 1 ? `:nth-of-type(${sib.indexOf(n) + 1})` : ''));
    }
    return 'body > ' + parts.join(' > ');
  };
  const slug = t => (t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 3).join('-');
  // sections: blocks at least a third of a screen tall and a third of its width; a block that wraps two or
  // more others is a wrapper (its children become the sections); nested blocks keep the outermost one
  const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width >= vw * 0.3 && (r.height >= vh * 0.3 || e.tagName === 'FOOTER') && s.display !== 'none' && s.visibility !== 'hidden' && !/^(SCRIPT|STYLE|NOSCRIPT|SVG|CANVAS|IMG|VIDEO|PICTURE|A|BUTTON|UL|OL|P|H1|H2|H3)$/i.test(e.tagName); };
  let c = [...new Set([...document.querySelectorAll('section, header, footer, article, main > *, body > *, body > * > *, main [id], [data-section], [class*=section]')])].filter(vis);
  c = c.filter(e => c.filter(o => o !== e && e.contains(o)).length < 2);
  c = c.filter(e => !c.some(o => o !== e && o.contains(e)));
  c.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  const used = {};
  const sections = c.map((e, i) => {
    const h = e.querySelector('h1,h2,h3,[class*=title],[class*=heading]');
    let name = slug(e.id) || slug(h && h.textContent) || (e.tagName === 'FOOTER' ? 'footer' : `section-${i + 1}`);
    if (used[name]) name += '-' + (++used[name]); else used[name] = 1;
    const r = e.getBoundingClientRect();
    return { name, sel: uniq(e), top: Math.round(r.top + sy), h: Math.round(r.height), heading: h ? h.textContent.trim().replace(/\s+/g, ' ').slice(0, 120) : '' };
  });
  // interactive elements, for the walkthrough's hovers and for picking moments
  const ix = [...document.querySelectorAll('a,button,input,select,textarea,[role=button],[role=tab],summary,[class*=slider],[class*=carousel],[class*=swiper],[class*=marquee],[class*=accordion],[class*=toggle],[class*=tab],canvas,video,iframe')]
    .map(e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); if (r.width < 6 || r.height < 6 || s.visibility === 'hidden') return null;
      return { tag: e.tagName.toLowerCase(), text: (e.innerText || e.value || e.placeholder || e.getAttribute('aria-label') || '').toString().trim().replace(/\s+/g, ' ').slice(0, 60), sel: uniq(e), y: Math.round(r.top + sy), x: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), hover: s.transitionDuration !== '0s' || s.cursor === 'pointer' }; })
    .filter(Boolean);
  // copy: what the site says, in order (for writing the case text)
  const copy = [...document.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,figcaption')].map(e => e.innerText && e.innerText.trim().replace(/\s+/g, ' ')).filter(t => t && t.length > 2).filter((t, i, a) => a.indexOf(t) === i).slice(0, 400);
  // logo: an svg or img in the header / first link to "/"
  const logoEl = document.querySelector('header a[href="/"] svg, a[href="/"] svg, [class*=logo] svg, svg[class*=logo], header svg, [class*=logo] img, img[alt*=logo i], header img');
  let logo = null;
  if (logoEl) { if (logoEl.tagName.toLowerCase() === 'svg') { const cl = logoEl.cloneNode(true); const cs = getComputedStyle(logoEl); if (!cl.getAttribute('xmlns')) cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); cl.setAttribute('fill', cl.getAttribute('fill') || cs.color); logo = { svg: cl.outerHTML }; } else logo = { src: logoEl.currentSrc || logoEl.src }; }
  const smooth = !!(window.__lenis || window.lenis || document.documentElement.classList.contains('lenis') || document.querySelector('[data-scroll-container]'));
  return { title: document.title, desc: document.querySelector('meta[name=description]')?.content || '', lang: document.documentElement.lang, H: document.documentElement.scrollHeight, smooth, sections, ix, copy, logo };
};

const FONTS = () => {
  const out = [];
  const take = (css, base) => { for (const m of css.matchAll(/@font-face\s*{([^}]*)}/g)) out.push({ body: m[1], base }); };
  for (const s of document.querySelectorAll('style')) take(s.textContent, location.href);
  for (const sh of document.styleSheets) { try { const rules = [...sh.cssRules].filter(r => r.type === 5).map(r => r.cssText).join('\n'); take(rules, sh.href || location.href); } catch { if (sh.href) out.push({ href: sh.href }); } }
  return out;
};

const merge = (a, b) => { for (const k of ['fonts', 'bgs', 'fgs', 'radii']) for (const [x, v] of Object.entries(b[k])) a[k][x] = (a[k][x] || 0) + v; for (const h of b.heads) if (!a.heads.some(x => x[1] === h[1])) a.heads.push(h); };
const md5 = async pg => crypto.createHash('md5').update(await pg.screenshot({ type: 'jpeg', quality: 30, scale: 'css' })).digest('hex');

async function crawl(pg, out, step, max) {
  let i = 0, same = 0, last = '', info = null;
  const vp = pg.viewportSize();
  while (i < max) {
    const hh = await md5(pg);
    if (hh === last) { if (++same >= 2) break; }
    else { same = 0; last = hh; await pg.screenshot({ path: `${out}/${String(i++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 85 }); const s = await pg.evaluate(STYLE); if (!info) info = s; else merge(info, s); }
    const y0 = await pg.evaluate(() => scrollY);
    await pg.mouse.move(vp.width / 2, vp.height / 2); await pg.mouse.wheel(0, Math.round(vp.height * 0.85)); await pg.waitForTimeout(1300);
    if (await pg.evaluate(() => scrollY) === y0 && i > 1) { if (++same >= 2) break; }  // at the bottom (live widgets keep changing the frame)
  }
  return { info, n: i };
}

const b = await launch();
// ---- desktop
const p = await newPage(b);
await p.goto(url, { waitUntil: 'load', timeout: 120000 }).catch(e => console.log('goto:', e.message.split('\n')[0]));
await p.waitForTimeout(5000); await dismissCookies(p);
const d = await crawl(p, path.join(S, 'd'), 700, 40);
await warm(p);
const page = await p.evaluate(PAGE);
const fontRules = await p.evaluate(FONTS);
// ---- fonts: download the files the site declares
let fcss = '', nf = 0;
const blocks = [];
for (const r of fontRules) {
  if (r.href) { try { const t = await (await p.request.get(r.href)).text(); for (const m of t.matchAll(/@font-face\s*{([^}]*)}/g)) blocks.push({ body: m[1], base: r.href }); } catch {} }
  else blocks.push(r);
}
const seen = new Set();
for (const { body, base } of blocks) {
  const fam = (body.match(/font-family:\s*([^;]+);?/) || [])[1]; if (!fam) continue;
  const srcs = [...body.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)\s*(?:format\(\s*["']?([\w-]+)["']?\s*\))?/g)];
  const pick = srcs.find(s => /woff2/.test(s[2] || s[1])) || srcs.find(s => /woff/.test(s[2] || s[1])) || srcs[0]; if (!pick) continue;
  const u = pick[1].startsWith('data:') ? null : new URL(pick[1], base).href;
  const key = fam + (body.match(/font-weight:\s*([^;]+)/) || [])[1] + (body.match(/font-style:\s*([^;]+)/) || [])[1];
  if (seen.has(key)) continue; seen.add(key);
  let src = pick[1];
  if (u) { try { const buf = await (await p.request.get(u)).body(); const ext = (u.split('?')[0].match(/\.(woff2?|ttf|otf)$/i) || [, 'woff2'])[1]; const fn = `f${nf++}.${ext}`; fs.writeFileSync(path.join(S, 'fonts', fn), buf); src = `fonts/${fn}`; } catch { continue; } }
  const keep = body.split(';').map(x => x.trim()).filter(x => /^(font-family|font-weight|font-style|font-stretch|unicode-range|font-display)/.test(x));
  fcss += `@font-face{${keep.join(';')};src:url("${src}")}\n`;
}
fs.writeFileSync(path.join(S, 'fonts.css'), fcss);
// ---- logo
if (page.logo?.svg) fs.writeFileSync(path.join(S, 'logo.svg'), page.logo.svg);
else if (page.logo?.src) { try { const buf = await (await p.request.get(page.logo.src)).body(); fs.writeFileSync(path.join(S, 'logo' + (path.extname(new URL(page.logo.src).pathname) || '.png')), buf); } catch {} }
// ---- site photos (img + css backgrounds), skip small files and svg
const urls = await p.evaluate(() => { const s = new Set(); document.querySelectorAll('img').forEach(i => { const u = i.currentSrc || i.src; if (u && !u.startsWith('data:') && !/\.svg/i.test(u)) s.add(u); });
  document.querySelectorAll('*').forEach(e => { const m = getComputedStyle(e).backgroundImage.match(/url\("?(.*?)"?\)/); if (m && !m[1].startsWith('data:') && !/\.svg/i.test(m[1])) s.add(m[1]); }); return [...s]; });
let ni = 0;
for (const u of urls) { try { const buf = await (await p.request.get(u)).body(); if (buf.length < 30000) continue; const ext = (u.split('?')[0].match(/\.(jpe?g|png|webp|avif|gif)$/i) || [, 'jpg'])[1]; fs.writeFileSync(path.join(S, 'img', `${String(ni++).padStart(2, '0')}.${ext}`), buf); } catch {} }
await p.context().close();
// ---- mobile
const q = await newPage(b, { mobile: true, dpr: 2 });
await q.goto(url, { waitUntil: 'load', timeout: 120000 }).catch(() => {});
await q.waitForTimeout(5000); await dismissCookies(q);
const m = await crawl(q, path.join(S, 'm'), 560, 24);
await q.context().close(); await b.close();

// ---------- summarise
const top = (o, n = 10) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
const info = d.info || { fonts: {}, bgs: {}, fgs: {}, radii: {}, heads: [] };
const toHex = c => { const m = c.match(/[\d.]+/g); if (!m) return c; const [r, g, bb, a = 1] = m.map(Number); if (a < 0.5) return null; return '#' + [r, g, bb].map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); };
const hexes = o => { const out = {}; for (const [c, v] of Object.entries(o)) { const h = toHex(c); if (h) out[h] = (out[h] || 0) + v; } return top(out, 8).map(([h, v]) => h); };
const style = {
  url, title: page.title, desc: page.desc, lang: page.lang, height: page.H, smoothScroll: page.smooth,
  fonts: top(info.fonts, 8).map(([k, n]) => ({ family: k.split('|')[0], weight: k.split('|')[1], chars: n })),
  backgrounds: hexes(info.bgs), text: hexes(info.fgs),
  radius: +(top(info.radii, 1)[0] || [0])[0],
  headings: info.heads.sort((a, b) => b[0] - a[0]).slice(0, 30),
  sections: page.sections, interactive: page.ix, copy: page.copy,
  frames: { desktop: d.n, mobile: m.n }, images: ni, fontFiles: nf, logo: !!page.logo,
};
writeJSON(path.join(S, 'style.json'), style);

// ---------- case.json skeleton (kept if it exists: only site.sections is filled when empty)
const cf = path.join(dir, 'case.json');
const host = new URL(url).hostname.replace(/^www\./, '');
const cs = fs.existsSync(cf) ? readJSON(cf) : {
  slug: host.replace(/\./g, '-'),
  brief: { name: page.title.split(/[—|·–-]/)[0].trim(), what: '', audience: '', role: '', tech: [], focus: [], must: [], credits: [], year: new Date().getFullYear(), awards: [], creativity: 5, length: 'short' },
  site: { url, wait: 3000, click: [], hide: [], scroll: 'native', sections: [], moments: [] },
  theme: { paper: style.backgrounds[0] || '#ffffff', alt: style.backgrounds[1] || '#f2f2f2', accent: style.backgrounds[2] || style.text[1] || '#000000', ink: style.text[0] || '#111111', font: style.fonts[0]?.family || 'sans-serif', display: (style.headings[0] || [])[2] || style.fonts[0]?.family || 'sans-serif', radius: style.radius },
  modules: [],
};
if (!cs.site.sections?.length) cs.site.sections = page.sections.map(({ name, sel }) => ({ name, sel }));
writeJSON(cf, cs);
console.log(`${url}: ${d.n} desktop + ${m.n} mobile frames, ${page.sections.length} sections, ${page.ix.length} interactive, ${nf} font files, ${ni} images, logo ${page.logo ? 'yes' : 'no'}, smooth scroll ${page.smooth}`);
console.log(`→ ${S}/style.json, ${cf}`);
