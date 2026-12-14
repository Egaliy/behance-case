"""Stage 8: package the case for upload and for a look on a phone.
python3 scripts/preview.py <case-dir>

out/png (render.mjs) + out/motion (motion.mjs) + out/cover.png (cover.mjs) →
  out/upload/   numbered files in Behance order: 00-cover.jpg, 01-….mp4|gif|jpg, NN-text.txt (paste into a text block),
                README.txt with the order and the settings (spacing 0, background colour)
  out/preview/  index.html, a local stand-in for the Behance page (stills 2800 px JPG q92 4:4:4, web videos)
A motion module goes up as a GIF when one was made and it is under 45 MB (Behance takes 50), else as an MP4 video.
GIFs play in the feed by themselves; Behance videos wait for a click."""
import sys, os, glob, json, re, shutil, html
from PIL import Image

if len(sys.argv) < 2: sys.exit(__doc__)
D = os.path.abspath(sys.argv[1]); OUT = os.path.join(D, 'out')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = json.load(open(os.path.join(D, 'case.json'))); B = C.get('brief', {}); MODS = C.get('modules', []); caps = []
up, pv = os.path.join(OUT, 'upload'), os.path.join(OUT, 'preview')
for d in (up, pv): shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
os.makedirs(os.path.join(pv, 'm'))
jpg = lambda src, dst: Image.open(src).convert('RGB').save(dst, quality=92, subsampling=0, optimize=True, progressive=True)

mods, order = [], []
files = sorted(glob.glob(f'{OUT}/png/M*.png') + glob.glob(f'{OUT}/png/M*-text*.html'))
for p in files:
    name = os.path.splitext(os.path.basename(p))[0]; num = name[1:3]
    if p.endswith('.html'):
        t = open(p).read(); mods.append({'t': t})
        txt = re.sub(r'<dt>(.*?)</dt><dd>(.*?)</dd>', r'\1: \2\n', t); txt = re.sub(r'</(h2|p)>', '\n\n', txt); txt = html.unescape(re.sub(r'<[^>]+>', '', txt)).strip()
        open(f'{up}/{num}-text.txt', 'w').write(txt + '\n'); order.append(f'{num}-text.txt   Behance text block: paste the text, style it with the editor'); continue
    vids = glob.glob(f'{OUT}/motion/M{num}-*-web.mp4')
    if vids:
        base = vids[0][:-8]; b = os.path.basename(base)
        shutil.copy(vids[0], f'{pv}/m/{b}.mp4'); shutil.copy(base + '-poster.jpg', f'{pv}/m/{b}.jpg')
        mods.append({'v': f'm/{b}.mp4', 'p': f'm/{b}.jpg'})
        gif = base + '.gif'
        if os.path.exists(gif) and os.path.getsize(gif) < 45e6:
            f = f'{num}-{b[4:]}.gif'; shutil.copy(gif, f'{up}/{f}'); order.append(f'{f}   image (GIF, {os.path.getsize(gif) / 1e6:.1f} MB)')
        else:
            f = f'{num}-{b[4:]}.mp4'; shutil.copy(base + '.mp4', f'{up}/{f}'); order.append(f'{f}   video')
        mm = MODS[int(num) - 1] if int(num) <= len(MODS) else {}
        cap = mm.get('caption') or mm.get('title') or mm.get('label', '')
        if cap: caps.append(f'{f}: {re.sub(r"^[0-9]+ ", "", cap)}')
    else:
        jpg(p, f'{pv}/m/{name}.jpg'); shutil.copy(f'{pv}/m/{name}.jpg', f'{up}/{num}-{name[4:]}.jpg')
        mods.append({'p': f'm/{name}.jpg'}); order.append(f'{num}-{name[4:]}.jpg   image')
if os.path.exists(f'{OUT}/cover.png'):
    jpg(f'{OUT}/cover.png', f'{up}/00-cover.jpg'); shutil.copy(f'{up}/00-cover.jpg', f'{pv}/cover.jpg')
bg = C.get('theme', {}).get('paper', '#ffffff')
P = C.get('post', {})  # title, tags (up to 10), fields (3 creative fields), tools, description: written in step 6
desc = P.get('description') or '\n\n'.join(B.get('text', []))
open(f'{up}/README.txt', 'w').write(f'''{B.get("name", "")}: upload order

00-cover.jpg   project cover (1616 x 1264)
''' + '\n'.join(order) + f'''

=== Behance settings ===
Spacing between content: 0. Background colour: {bg}. Without both, seams show between modules.
Upload the files in this order. Each GIF plays by itself in the feed; a video waits for a click.

=== Title ===
{P.get("title") or B.get("name", "")}

=== Tags (up to 10) ===
{", ".join(P.get("tags", [])) or "(write them in case.json → post.tags)"}

=== Creative fields (3) ===
{", ".join(P.get("fields", [])) or "Web Design, UI/UX, Interaction Design"}

=== Tools used ===
{", ".join(P.get("tools") or B.get("tech", []))}

=== Description ===
{desc}
''' + (f"\nLive: {B.get('url') or C.get('site', {}).get('url')}\n" if (B.get('url') or C.get('site', {}).get('url')) else '') + (f'''
=== Captions for the moving files ===
''' + '\n'.join(caps) + '\n' if caps else ''))
tpl = open(os.path.join(ROOT, 'templates', 'viewer.html')).read()
values = dict(TITLE=html.escape(P.get('title') or B.get('name','')), AUTHOR=html.escape(', '.join(str(pair[1]) for pair in B.get('credits',[]) if isinstance(pair,list) and len(pair)>1)), COVER='cover.jpg', README='../upload/README.txt', MODS=json.dumps(mods).replace('<',r'\u003c'), N=str(len(mods)), V=str(sum('v' in m for m in mods)))
page = re.sub(r'{{(\w+)}}', lambda m: values[m[1]], tpl)
open(f'{pv}/index.html', 'w').write(page)
print(f'{len(mods)} modules ({sum("v" in m for m in mods)} motion, {sum("t" in m for m in mods)} text) → {up}, {pv}/index.html')
