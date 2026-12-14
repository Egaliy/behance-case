// Stage 2: clean stills for the layout.
// node scripts/capture.mjs <case-dir> [--desktop-only|--mobile-only]
// For every section in case.json site.sections:
//   cap/d-<name>.png  desktop viewport 1440x810 at 2x (2880x1620), section at the top
//   cap/m-<name>.png  phone page area 390x664 at 3x (1170x1992), drops 1:1 into the CSS iPhone
// plus cap/d-full.png (the whole page, as sharp as the 16k pixel limit allows), cap/m-full.png,
// and element shots from site.shots: [{ "name": "card", "sel": ".card", "pad": 24, "mobile": false }] → cap/e-<name>.png
// UI in site.hide (sticky bars, chat widgets, cursors) is hidden, cookie banners are dismissed, analytics are blocked.
import fs from 'fs';
import path from 'path';
import { launch, newPage, openSite, warm, scrollToSel, loadCase } from './lib/browser.mjs';

const [dir, flag] = process.argv.slice(2);
if (!dir) { console.log('usage: node scripts/capture.mjs <case-dir> [--desktop-only|--mobile-only]'); process.exit(1); }
const C = loadCase(dir); const site = C.site;
const out = path.join(dir, 'cap'); fs.mkdirSync(out, { recursive: true });
const b = await launch();

async function pass(mobile) {
  const p = await newPage(b, { mobile });
  const tag = mobile ? 'm' : 'd';
  await openSite(p, site);
  await warm(p);
  await p.waitForTimeout(site.settle || 2500);   // intro reveals finish before the first shot
  for (const s of site.sections || []) {
    const y = await scrollToSel(p, s.sel, s.at ?? 0);
    if (y == null) { console.log(`  ${tag} ! not found: ${s.name} ${s.sel}`); continue; }
    await p.waitForTimeout(s.settle || 1600);
    await p.screenshot({ path: path.join(out, `${tag}-${s.name}.png`) });
  }
  for (const e of (site.shots || []).filter(e => !!e.mobile === mobile)) {
    const el = p.locator(e.sel).nth(e.i || 0);
    if (!(await el.count())) { console.log(`  ${tag} ! no element ${e.sel}`); continue; }
    await el.scrollIntoViewIfNeeded().catch(() => {}); await p.waitForTimeout(e.settle || 1200);
    const bx = await el.boundingBox(); if (!bx) continue;
    const pad = e.pad ?? 24, vp = p.viewportSize();
    const x = Math.max(0, bx.x - pad), yy = Math.max(0, bx.y - pad);
    await p.screenshot({ path: path.join(out, `e-${e.name}.png`), clip: { x, y: yy, width: Math.min(vp.width - x, bx.width + pad * 2), height: Math.min(vp.height - yy, bx.height + pad * 2) } });
  }
  // the whole page: back to the top, then one full-page shot at the highest dpr under Chrome's 16k limit
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1200);
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  const dpr = Math.max(0.5, Math.min(mobile ? 3 : 2, 16000 / H));
  await p.context().close();
  const f = await newPage(b, { mobile, dpr });
  await openSite(f, site); await warm(f);
  await f.screenshot({ path: path.join(out, `${tag}-full.png`), fullPage: true }).catch(e => console.log(`  ${tag} full page failed:`, e.message.split('\n')[0]));
  await f.context().close();
  console.log(`${tag}: ${(site.sections || []).length} sections, full page ${H}px at ${dpr.toFixed(2)}x`);
}

if (flag !== '--mobile-only') await pass(false);
if (flag !== '--desktop-only') await pass(true);
await b.close();
console.log('→', out);
