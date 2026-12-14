// Stage 6: stills. Every module of case.html as a PNG, shot at 3x and downsampled to 2800 px with Lanczos
// (3D-tilted layers and thin type stay sharp). Text modules (data-k="text") become M##-text.html: real text on Behance.
// node scripts/render.mjs <case-dir> [dpr=3]
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { openCase } from './lib/page.mjs';

const [dir, dsf = '3'] = process.argv.slice(2);
if (!dir) { console.log('usage: node scripts/render.mjs <case-dir> [dpr=3]'); process.exit(1); }
const out = path.join(dir, 'out', 'png'); fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) fs.unlinkSync(path.join(out, f));
const { b, p, mods } = await openCase(path.join(dir, 'case.html'), { dpr: +dsf });
const files = [];
for (const m of mods) {
  const nm = path.join(out, `M${String(m.i).padStart(2, '0')}-${m.k}${m.name && m.name !== m.k ? '-' + m.name : ''}`);
  if (m.k === 'text') {
    const html = await p.evaluate(i => { const s = document.querySelectorAll('.m')[i - 1]; return `<div class="bt" style="--bg:${s.dataset.bg};--fg:${s.dataset.fg}">${s.querySelector('.bt').innerHTML}</div>`; }, m.i);
    fs.writeFileSync(nm + '.html', html); continue;
  }
  await p.screenshot({ path: nm + '.png', clip: { x: 0, y: m.top, width: 1400, height: m.h }, fullPage: true });
  files.push(nm + '.png');
}
await b.close();
if (+dsf !== 2 && files.length) execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nfor f in sys.argv[1:]:\n  im=Image.open(f).convert("RGB"); im.resize((2800, round(im.height*2800/im.width)), Image.LANCZOS).save(f)', ...files]);
console.log(`${files.length} stills + ${mods.length - files.length} text modules → ${out}`);
