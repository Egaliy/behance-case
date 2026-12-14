// Shared browser helpers: headless Chrome (system Chrome first, Playwright's Chromium as fallback),
// analytics blocking, cookie banners, hiding UI, waiting for a site's gate.
import { chromium, devices } from 'playwright';
import fs from 'fs';
import path from 'path';

export const DESKTOP = { width: 1440, height: 810 };          // 16:9, same as the recorder, so stills and clips swap 1:1
export const MOBILE = { width: 390, height: 664 };            // the page area of a 390x844 iPhone under Safari's bars

// Hosts that count visits. Captures and recordings never reach them, so a case run does not
// pollute the site's own analytics.
export const ANALYTICS = /posthog|google-analytics|googletagmanager|doubleclick|ads-twitter|analytics\.twitter|connect\.facebook|facebook\.com\/tr|events\.framer\.com|clarity\.ms|hotjar|segment\.(io|com)|mixpanel|amplitude|sentry|plausible|umami|vercel-insights|\/_vercel\/(insights|speed-insights)|yandex\.ru\/metrika|mc\.yandex/i;

export async function launch() {
  const args = ['--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--mute-audio'];
  if (process.platform === 'darwin') args.push('--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist');
  // System Chrome plays H.264 site videos; the bundled Chromium does not.
  try { return await chromium.launch({ channel: 'chrome', headless: true, args }); }
  catch { return chromium.launch({ headless: true, args }); }
}

export async function newPage(browser, { mobile = false, dpr } = {}) {
  const opts = mobile
    ? { ...devices['iPhone 14'], viewport: MOBILE, deviceScaleFactor: dpr || 3 }
    : { viewport: DESKTOP, deviceScaleFactor: dpr || 2 };
  const ctx = await browser.newContext({ ...opts, reducedMotion: 'no-preference' });
  await ctx.route('**/*', r => (ANALYTICS.test(r.request().url()) ? r.fulfill({ status: 204, body: '' }) : r.continue()));
  const page = await ctx.newPage();
  return page;
}

export const readJSON = f => JSON.parse(fs.readFileSync(f, 'utf8'));
export const writeJSON = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 2)); };

// case.json: the one file per case (brief, site config, theme, modules)
export function loadCase(dir) {
  const f = path.join(dir, 'case.json');
  if (!fs.existsSync(f)) throw new Error(`no case.json in ${dir} (run: node scripts/new.mjs <url> ${dir})`);
  return readJSON(f);
}

const COOKIE = /^(accept( all)?( cookies)?|allow( all)?|agree|i agree|got it|ok|okay|reject( all)?|decline|only necessary|necessary only)$/i;

export async function dismissCookies(page) {
  for (let pass = 0; pass < 2; pass++) {
    const btns = page.locator('button, [role=button], a');
    const n = Math.min(await btns.count().catch(() => 0), 400);
    for (let i = 0; i < n; i++) {
      const b = btns.nth(i);
      const t = ((await b.innerText({ timeout: 300 }).catch(() => '')) || '').trim();
      if (t && t.length < 30 && COOKIE.test(t) && (await b.isVisible().catch(() => false))) { await b.click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(600); break; }
    }
  }
}

// open the site the way the case config says: wait for the gate, click through intros, hide UI
export async function openSite(page, site, { hideCursor = true } = {}) {
  await page.goto(site.url, { waitUntil: 'load', timeout: 120000 }).catch(e => console.log('goto:', e.message.split('\n')[0]));
  if (typeof site.wait === 'number') await page.waitForTimeout(site.wait);
  else if (site.wait) await page.waitForSelector(site.wait, { timeout: 60000 }).catch(() => console.log('wait selector not found:', site.wait));
  else await page.waitForTimeout(3000);
  for (const sel of site.click || []) { await page.click(sel, { timeout: 8000 }).catch(() => console.log('click failed:', sel)); await page.waitForTimeout(1500); }
  if (site.cookies !== false) await dismissCookies(page);
  await hideUI(page, site, { hideCursor });
}

export async function hideUI(page, site, { hideCursor = true } = {}) {
  const hide = (site.hide || []).join(',');
  let css = hide ? `${hide}{visibility:hidden!important}` : '';
  if (hideCursor) css += '*{cursor:none!important}';
  if (css) await page.addStyleTag({ content: css }).catch(() => {});
}

// scroll the whole page once so lazy images and reveal-on-scroll content load
export async function warm(page, step = 600) {
  for (let k = 0; k < 400; k++) {
    const done = await page.evaluate(s => { window.scrollBy(0, s); return scrollY + innerHeight >= document.documentElement.scrollHeight - 4; }, step);
    await page.waitForTimeout(140);
    if (done) break;
  }
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1200);
}

// scroll an element to the top of the viewport; works with native scroll, Lenis and Locomotive
export async function scrollToSel(page, sel, at = 0) {
  return page.evaluate(([sel, at]) => {
    const e = document.querySelector(sel); if (!e) return null;
    const y = Math.max(0, e.getBoundingClientRect().top + scrollY - innerHeight * at);
    if (window.__lenis?.scrollTo) window.__lenis.scrollTo(y, { immediate: true, force: true });
    else if (window.lenis?.scrollTo) window.lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
    return y;
  }, [sel, at]);
}
