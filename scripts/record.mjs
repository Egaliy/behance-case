// Stage 3: record the site. One master video: the full walkthrough first, then every moment from case.json.
// node scripts/record.mjs <case-dir> [--preview] [--only=moment-name]
//   final (default): 1440x810 CSS viewport at 2x, encoded 2560x1440, 60 fps.  --preview: 1x, 1280x720, fast.
// Writes <case-dir>/rec/master.mp4 (or preview.mp4), rec/marks.json [{name, t, end}], rec/frames/*.jpg (a frame
// every second, to look at without opening the video), rec/network.txt (what the guard blocked).
//
// The walkthrough is automatic: it scrolls section by section (case.json site.sections, in page order), rests on
// each one, moves the cursor over a couple of things you can hover there, and scrolls through tall sections.
// Moments are scripted in case.json site.moments: [{ "name": "menu", "steps": [["click", "#burger"], ["wait", 1500]] }]
// Steps: ["scroll", sel, at=0.1] ["scrollY", y] ["hover", sel, i=0] ["click", sel?, i=0] ["wait", ms] ["type", sel, text]
//        ["key", "Escape"] ["wheel", px, ms] ["drag", [[x,y],[x,y],...], ms] ["drift", ms] ["eval", "js"] ["until", "js", ms]
import fs from 'fs';
import path from 'path';
import { Recorder } from './rec/recorder.mjs';
import { guardNetwork } from './rec/guard.mjs';
import { loadCase, writeJSON } from './lib/browser.mjs';

const args = process.argv.slice(2);
const dir = args.find(a => !a.startsWith('--'));
if (!dir) { console.log('usage: node scripts/record.mjs <case-dir> [--preview] [--only=name] [--no-walkthrough]'); process.exit(1); }
const preview = args.includes('--preview');
const only = (args.find(a => a.startsWith('--only=')) || '').slice(7);
const noWalk = args.includes('--no-walkthrough') || !!only;
const C = loadCase(dir); const site = C.site; const pace = site.pace || 1;
const R = path.join(dir, 'rec'); fs.mkdirSync(path.join(R, 'frames'), { recursive: true });
for (const f of fs.readdirSync(path.join(R, 'frames'))) fs.unlinkSync(path.join(R, 'frames', f));
const file = path.join(R, only ? `moment-${only}.mp4` : preview ? 'preview.mp4' : 'master.mp4');

const fps = site.fps || 60;
const r = await Recorder.launch({ name: C.slug, profile: path.join(R, 'profile'), w: 1440, h: 810, dpr: preview ? 1 : 2, fps,
  outW: preview ? 1280 : 2560, outH: preview ? 720 : 1440, preset: preview ? 'veryfast' : 'medium', crf: preview ? 23 : 12 });
r.logFile = path.join(R, 'console.txt');
const netlog = await guardNetwork(r.ctx, { forms: site.guard !== false, mocks: site.mocks || {} });
const t0 = Date.now();

// fill the HTTP cache in real time, so the virtual-time run does not wait on the network
await r.prewarm(site.url, async p => {
  await p.waitForTimeout(3000);
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 700) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(200); }
  await p.waitForTimeout(1500);
});
await r.clearStorage(new URL(site.url).origin);
await r.open(site.url, { pre: site.pre || '' });
await r.settle(2500);

// gate, intro clicks, cookie banner, hidden UI: before the camera rolls
if (typeof site.wait === 'string') { if (!(await r.until(`!!document.querySelector(${JSON.stringify(site.wait)})`, 30000))) console.log('  ! wait selector never appeared:', site.wait); }
else await r.wait(Math.min(site.wait || 2000, 8000));
for (const sel of site.click || []) { const b = await r.moveToSel(sel, 600); if (b) { await r.click(); await r.wait(1500); } }
if (site.cookies !== false) await r.eval(`(() => { const re = /^(accept( all)?( cookies)?|allow( all)?|agree|i agree|got it|ok|okay|reject( all)?|decline|only necessary|necessary only)$/i;
  for (const b of document.querySelectorAll('button,[role=button],a')) { const t = (b.innerText || '').trim(); if (t && t.length < 30 && re.test(t) && b.getClientRects().length) { b.click(); return t; } } })()`).catch(() => {});
const hide = (site.hide || []).join(',');
if (hide) await r.eval(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(hide + '{visibility:hidden!important}')}; document.head.appendChild(s); })()`);
// smooth-scroll libraries own the scroll position: drive them instead of scrollTop
await r.eval(`(() => { const l = window.__lenis || window.lenis; if (l && l.scrollTo) window.__rec.scrollFn = y => l.scrollTo(y, { immediate: true, force: true }); })()`).catch(() => {});
await r.eval('scrollTo(0, 0)'); await r.wait(300);

const marks = [];
r.mark = name => { const t = +(r.frameNo / fps).toFixed(2); if (marks.length && marks.at(-1).end == null) marks.at(-1).end = t; marks.push({ name, t }); console.log('  @', t + 's', name); };
// a mark runs until the next mark or until endMark(): scrolling between sections belongs to no clip
const endMark = () => { if (marks.length && marks.at(-1).end == null) marks.at(-1).end = +(r.frameNo / fps).toFixed(2); };
r.snapDir = path.join(R, 'frames'); r.snapEvery = fps;
r.startEncoder(file);
r.mouse = { x: 1180, y: 640 };
r.recording = true;
const vh = 810;
const sleep = ms => r.wait(ms * pace);

const scrollY = async (y, speed = 650) => {
  if (site.scroll === 'wheel') { const y0 = await r.eval('scrollY'); const d = y - y0; if (Math.abs(d) > 2) await r.wheel(d, Math.max(700, Math.abs(d) / speed * 1250)); }
  else await r.scrollToY(y, { speed });
};
// things worth hovering in the viewport, inside a section
const hoverables = sel => r.eval(`(() => { const root = document.querySelector(${JSON.stringify(sel)}); if (!root) return [];
  return [...root.querySelectorAll('a,button,[role=button],[role=tab],summary,[class*=card],[class*=item]')].map(e => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e);
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height, ok: s.cursor === 'pointer' || s.transitionDuration !== '0s' }; })
  .filter(b => b.ok && b.w > 16 && b.w < 900 && b.h > 12 && b.h < 600 && b.y > 120 && b.y < innerHeight - 90 && b.x > 40 && b.x < innerWidth - 40); })()`);

async function walkthrough() {
  r.mark('intro');
  await r.drift(1120, 600, 2600 * pace, { rx: 40, ry: 20 });
  const secs = [];
  for (const s of site.sections || []) { const top = await r.docTop(s.sel); const b = await r.box(s.sel); if (top != null && b) secs.push({ ...s, top, h: b.h }); else console.log('  ! section not found:', s.name, s.sel); }
  secs.sort((a, b) => a.top - b.top);
  let reached = 0;
  for (const s of secs) {
    if (s.top + s.h <= reached + 40) continue;                      // already seen on the way
    endMark();                                                       // a section's clip is the time spent on it:
    await scrollY(Math.max(0, s.top - vh * 0.06));                   // from landing on it to leaving it
    r.mark(s.name);
    const t0 = r.frameNo;
    await sleep(500);
    const hv = (s.hover === false) ? [] : await hoverables(s.sel);
    const picks = hv.length > 2 ? [hv[0], hv[Math.floor(hv.length / 2)]] : hv;
    for (const h of picks) { await r.move(h.x, h.y); await sleep(750); }
    if (picks.length) await r.move(1240, 620);
    await sleep(picks.length ? 500 : 1300);
    const rest = (site.dwell || 5500) * pace - (r.frameNo - t0) * 1000 / fps;  // every section gets a loop's worth of time
    if (rest > 0) await r.drift(r.mouse.x, r.mouse.y, rest, { rx: 30, ry: 16 });
    if (s.h > vh * 1.25) { await scrollY(s.top + s.h - vh, 420); await sleep(700); }  // tall or pinned: travel through it
    reached = Math.max(reached, (await r.eval('scrollY')) + vh);
  }
  endMark();
  r.mark('footer-end');
  await scrollY(1e7); await sleep(1600);
  endMark();
  marks.push({ name: 'walkthrough:end', t: marks.find(m => m.name === 'intro').t, end: +(r.frameNo / fps).toFixed(2) });
}

async function step(s) {
  const [op, a, b, c] = s;
  if (op === 'scroll') { const t = await r.docTop(a); if (t == null) return console.log('  ! no element', a); await scrollY(t - vh * (b ?? 0.1)); }
  else if (op === 'scrollY') await scrollY(a);
  else if (op === 'hover') await r.moveToSel(a, null, { i: b || 0 });
  else if (op === 'click') { if (a && !(await r.moveToSel(a, null, { i: b || 0 }))) return; await r.wait(200); await r.click(); }
  else if (op === 'wait') await r.wait(a);
  else if (op === 'type') { if (await r.moveToSel(a, null)) { await r.click(); await r.wait(200); await r.type(b); } }
  else if (op === 'key') await r.key(a);
  else if (op === 'wheel') await r.wheel(a, b || 1200);
  else if (op === 'drag') await r.drag(a, b || 1500);
  else if (op === 'drift') await r.drift(r.mouse.x, r.mouse.y, a || 2000);
  else if (op === 'eval') await r.eval(a);
  else if (op === 'until') await r.until(a, b || 10000);
  else console.log('  ! unknown step', op);
}

if (!noWalk) await walkthrough();
for (const m of site.moments || []) {
  if (only && m.name !== only) continue;
  if (m.from === 'top') { r.recording = false; await r.eval('scrollTo(0,0)'); await r.wait(400); r.recording = true; }
  r.mark(m.name);
  for (const s of m.steps || []) await step(s);
  await r.wait(m.tail ?? 900);
  endMark();
}
endMark();
console.log(`${C.slug}: ${(r.frameNo / fps).toFixed(1)} s of video, took ${((Date.now() - t0) / 60000).toFixed(1)} min → ${file}`);
await r.close();
fs.writeFileSync(path.join(R, 'network.txt'), netlog.join('\n'));
// marks are kept per file; the master's marks are the ones build.py uses for clip names
const mf = path.join(R, 'marks.json');
const all = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : {};
all[path.basename(file)] = marks;
writeJSON(mf, all);
