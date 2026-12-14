// The whole case as one long JPG, to look at before rendering (and to cut into parts when it is long).
// node scripts/sheet.mjs <case-dir> [width=700]  → out/sheet.jpg (+ out/sheet-1.jpg, -2... every 4000 px)
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { openCase } from './lib/page.mjs';

const [dir, w = '700'] = process.argv.slice(2);
const out = path.join(dir, 'out'); fs.mkdirSync(out, { recursive: true });
const { b, p } = await openCase(path.join(dir, 'case.html'), { dpr: 1 });
await p.screenshot({ path: path.join(out, 'sheet.png'), fullPage: true });
await b.close();
execFileSync('python3', ['-c', `import sys
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
im=Image.open(sys.argv[1]).convert('RGB'); W=int(sys.argv[2]); im=im.resize((W, round(im.height*W/im.width)), Image.LANCZOS)
im.save(sys.argv[3], quality=82)
step=4000*W//1400; n=0
for y in range(0, im.height, step):
  n+=1; im.crop((0,y,W,min(im.height,y+step))).save(sys.argv[3].replace('.jpg',f'-{n}.jpg'), quality=82)
print(n,'parts')`, path.join(out, 'sheet.png'), w, path.join(out, 'sheet.jpg')], { stdio: 'inherit' });
fs.unlinkSync(path.join(out, 'sheet.png'));
console.log('→', path.join(out, 'sheet.jpg'));
