// open a built case.html and wait for its module boxes (window.MODS)
import path from 'path';
import { chromium } from 'playwright';

export async function openCase(file, { dpr = 1, width = 1400 } = {}) {
  let b;
  try { b = await chromium.launch({ channel: 'chrome', headless: true }); } catch { b = await chromium.launch({ headless: true }); }
  const p = await b.newPage({ viewport: { width, height: 1000 }, deviceScaleFactor: dpr });
  await p.goto('file://' + path.resolve(file));
  await p.waitForFunction(() => window.MODS, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  const mods = await p.evaluate(() => window.MODS);
  return { b, p, mods };
}
