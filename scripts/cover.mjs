// The Behance cover: cover.html laid out at 808x632, shot at 4x and downsampled → out/cover.png (1616x1264) and out/cover-thumb.png
// (404x316, the size it is seen at in feeds: check it is still readable there).
// node scripts/cover.mjs <case-dir>
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { chromium } from 'playwright';

const [dir] = process.argv.slice(2);
if (!dir) { console.log('usage: node scripts/cover.mjs <case-dir>'); process.exit(1); }
const out = path.join(dir, 'out'); fs.mkdirSync(out, { recursive: true });
let b; try { b = await chromium.launch({ channel: 'chrome', headless: true }); } catch { b = await chromium.launch({ headless: true }); }
const p = await b.newPage({ viewport: { width: 808, height: 632 }, deviceScaleFactor: 4 });  // 3D-tilted screens rasterize soft at 2x; 4x then Lanczos keeps text crisp
await p.goto('file://' + path.resolve(dir, 'cover.html')); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1200);
const raw = path.join(out, 'cover-4x.png');
await p.screenshot({ path: raw }); await b.close();
execFileSync('python3', ['-c', 'import sys,os\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGB");im.resize((1616,1264),Image.LANCZOS).save(sys.argv[2]);im.resize((404,316),Image.LANCZOS).save(sys.argv[3]);os.remove(sys.argv[1])', raw, path.join(out, 'cover.png'), path.join(out, 'cover-thumb.png')]);
console.log('cover → out/cover.png (1616x1264), out/cover-thumb.png');
