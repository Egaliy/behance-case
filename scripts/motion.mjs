// Stage 7: motion modules. Each module with video windows (.fr.clip) becomes a video: the recording plays UNDER the
// designed module, seen through its windows. Everything drawn above a window (rounded corners, captions, a phone
// frame) stays on top: the module is shot once with the windows white and once black, and difference matting
// (matte.py) gives the overlay's exact alpha.
// node scripts/motion.mjs <case-dir> [only-module-number]
// Writes out/motion/M##-<kind>-<name>.mp4 (2800 px, crf 18), -web.mp4 (2000 px), .gif (1400 px, 12 fps, seamless, if ≤ 9 s), -poster.jpg
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { openCase } from './lib/page.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [dir, only] = process.argv.slice(2);
if (!dir) { console.log('usage: node scripts/motion.mjs <case-dir> [module-number]'); process.exit(1); }
const CL = JSON.parse(fs.readFileSync(path.join(dir, 'clips.json'), 'utf8'));
const C = JSON.parse(fs.readFileSync(path.join(dir, 'case.json'), 'utf8')).motion || {};  // gifMax (s), gifFps, gifLossy
const OUT = path.join(dir, 'out', 'motion'); fs.mkdirSync(OUT, { recursive: true });
const S = 2; // module pixels per CSS px; 1400 css → 2800 px
const { b, p, mods } = await openCase(path.join(dir, 'case.html'), { dpr: S });
const ff = a => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
for (const m of mods.filter(m => m.clips.length)) {
  if (only && +only !== m.i) continue;
  const base = path.join(OUT, `M${String(m.i).padStart(2, '0')}-${m.k}${m.name && m.name !== m.k ? '-' + m.name : ''}`);
  const shot = async (fill, f) => { const h = await p.addStyleTag({ content: `.fr.clip>img,.fr.clip>video{visibility:hidden!important}.fr.clip{background:${fill}!important}` });
    await p.screenshot({ path: f, clip: { x: 0, y: m.top, width: 1400, height: m.h }, fullPage: true }); await h.evaluate(e => e.remove()); };
  await shot('#fff', base + '-w.png'); await shot('#000', base + '-k.png');
  execFileSync('python3', [path.join(HERE, 'matte.py'), base + '-w.png', base + '-k.png', base + '-ov.png']);
  const args = ['-f', 'lavfi', '-i', `color=c=black:s=${1400 * S}x${m.h * S}:r=30`];
  let fc = '', last = '[0:v]', dur = 0;
  m.clips.forEach((c, k) => {
    const cl = CL[c.name]; if (!cl) throw new Error(`no clip "${c.name}" in clips.json (run build.py)`);
    const sp = cl.speed || 1; dur = Math.max(dur, cl.t / sp);
    args.push('-ss', String(cl.ss), '-t', String(cl.t), '-i', cl.src);
    const W = Math.round(c.w * S / 2) * 2, H = Math.round(c.h * S / 2) * 2;
    const crop = cl.crop ? `crop=${cl.crop.join(':')},` : '';
    fc += `[${k + 1}:v]${crop}setpts=(PTS-STARTPTS)/${sp},fps=30,scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H}[c${k}];`;
    fc += `${last}[c${k}]overlay=${Math.round(c.x * S)}:${Math.round(c.y * S)}:eof_action=repeat[b${k}];`; last = `[b${k}]`;
  });
  args.push('-loop', '1', '-i', base + '-ov.png');
  fc += `${last}[${m.clips.length + 1}:v]overlay=0:0,format=yuv420p[o]`;
  ff([...args, '-filter_complex', fc, '-map', '[o]', '-t', dur.toFixed(2), '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-movflags', '+faststart', base + '.mp4']);
  ff(['-i', base + '.mp4', '-vf', 'scale=2000:-2:flags=lanczos', '-c:v', 'libx264', '-crf', '19', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', base + '-web.mp4']);
  // GIF: Behance plays GIFs in the feed without a click, videos need one. Seamless loop: the tail crossfades into the head.
  if (dur <= (C.gifMax || 9)) {
    const fade = Math.min(0.6, dur / 6), L = (dur - fade).toFixed(2);
    ff(['-i', base + '.mp4', '-filter_complex', `fps=${C.gifFps || 12},scale=1400:-1:flags=lanczos,split[a][b];[a]trim=${fade}:${dur},setpts=PTS-STARTPTS[m];[b]trim=0:${fade},setpts=PTS-STARTPTS[h];[m][h]xfade=transition=fade:duration=${fade}:offset=${(dur - 2 * fade).toFixed(2)},split[x][y];[x]palettegen=max_colors=256:stats_mode=full[p];[y][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle`, '-t', L, '-loop', '0', base + '.gif']);
    try { execFileSync('gifsicle', ['-O3', '--lossy=' + (C.gifLossy || 90), '-b', base + '.gif'], { stdio: 'ignore' }); } catch {}  // optional, 30 to 50% smaller
  }
  ff(['-ss', String(Math.min(1.5, dur / 2)), '-i', base + '.mp4', '-frames:v', '1', '-vf', 'scale=1600:-2', '-q:v', '3', base + '-poster.jpg']);
  for (const f of ['-w.png', '-k.png', '-ov.png']) fs.unlinkSync(base + f);
  const gif = fs.existsSync(base + '.gif') ? `, gif ${(fs.statSync(base + '.gif').size / 1e6).toFixed(1)} MB` : '';
  console.log(`M${m.i} ${m.clips.map(c => c.name).join(' + ')}: ${dur.toFixed(1)} s${gif}`);
}
await b.close();
