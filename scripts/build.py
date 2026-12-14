"""Stage 4: lay out the case. case.json (brief, theme, modules) -> case.html + clips.json + cover.html.

python3 scripts/build.py <case-dir>

Every module is a full-bleed <section class="m"> 1400 px wide, placed with absolute coordinates so screen and video
windows have exact sizes. Video windows are `.fr.clip[data-clip=<name>]`; clips.json says which part of which recording
plays in each (from rec/marks.json by name). Clip windows are never transformed (no tilt), so motion.mjs can lay the
video under them; stills can tilt. Creativity (brief.creativity, 1 to 10) sets the layout's freedom, see RULES.md.

Module types: walkthrough, text, statement, section, loops, mobile, full, type, colors, band, credits, image, html.
Each module can set: bg (paper|alt|accent|ink or a hex), chapter (micro header), h (height, where it applies).
"""
import json, os, sys, subprocess, html as H
from urllib.parse import urlparse
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
W, M = 1400, 80                     # module width, outer margin
VW, VH = 1440, 810                  # the CSS viewport of captures and recordings (16:9)

if len(sys.argv) < 2: sys.exit(__doc__)
D = os.path.abspath(sys.argv[1])
P = lambda *a: os.path.join(D, *a)
C = json.load(open(P('case.json')))
B, T, S = C.get('brief', {}), C.get('theme', {}), C.get('site', {})
STYLE = json.load(open(P('scout/style.json'))) if os.path.exists(P('scout/style.json')) else {}
CR = max(1, min(10, int(B.get('creativity', 5))))
TIER = 'clean' if CR <= 3 else 'editorial' if CR <= 6 else 'expressive'
HOST = urlparse(S.get('url', '')).hostname or ''
HOST = HOST[4:] if HOST.startswith('www.') else HOST
esc = lambda s: H.escape(str(s or ''), quote=True)

# ---------------------------------------------------------------- colour
def rgb(h):
    h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def lum(h):
    def ch(v): v /= 255; return v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    r, g, b = rgb(h); return .2126 * ch(r) + .7152 * ch(g) + .0722 * ch(b)
def contrast(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + .05) / (lb + .05)
PAL = {'paper': T.get('paper', '#ffffff'), 'alt': T.get('alt', '#f2f2f2'), 'accent': T.get('accent', '#000000'), 'ink': T.get('ink', '#111111')}
def fg_for(bg):
    cands = [PAL['ink'], PAL['paper'], '#ffffff', '#0b0b0b']
    return max(cands, key=lambda c: contrast(c, bg) + (0.6 if c in (PAL['ink'], PAL['paper']) else 0))
def acc_for(bg):
    a = PAL['accent']; return a if contrast(a, bg) >= 3 else fg_for(bg)

# ---------------------------------------------------------------- media
def size(src):
    with Image.open(P(src)) as im: return im.size
MARKS = {}
if os.path.exists(P('rec/marks.json')):
    MARKS = json.load(open(P('rec/marks.json')))
MASTER = S.get('video') or ('rec/master.mp4' if 'master.mp4' in MARKS else 'rec/preview.mp4')  # a master still recording has no marks yet
def probe(src):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', P(src)], capture_output=True, text=True).stdout
    j = json.loads(out or '{}'); st = (j.get('streams') or [{}])[0]
    return st.get('width', 0), st.get('height', 0), float((j.get('format') or {}).get('duration', 0))
CLIPS, POSTERS = {}, {}
def resolve(spec):
    """clip spec -> (name, entry). spec: 'mark-name' | {'clip': name, 'ss', 't', 'src', 'crop': [x,y,w,h] in CSS px of the 1440x810 viewport}"""
    if isinstance(spec, str): spec = {'clip': spec}
    name = spec.get('as') or spec['clip']
    src = spec.get('src') or MASTER
    marks = MARKS.get(os.path.basename(src)) or next(iter(MARKS.values()), [])
    mk = {m['name']: m for m in marks}
    if 'ss' in spec: ss, t = spec['ss'], spec.get('t', 6)
    elif spec['clip'] == 'walkthrough' and 'walkthrough:end' in mk: ss, t = mk['walkthrough:end']['t'], mk['walkthrough:end']['end'] - mk['walkthrough:end']['t']
    elif spec['clip'] in mk:
        m = mk[spec['clip']]; ss = m['t'] + spec.get('skip', 0.3); end = m.get('end') or ss + 6
        t = max(2, min(end - ss, spec.get('t', 7)))
    else: sys.exit(f'clip "{spec["clip"]}": no such mark in {src} (marks: {", ".join(mk)})')
    vw, vh, _ = probe(src)
    e = {'src': P(src), 'ss': round(ss, 2), 't': round(t, 2), 'w': vw, 'h': vh}
    if spec.get('speed'): e['speed'] = spec['speed']
    if spec.get('crop'):  # CSS px of the viewport -> source px
        k = vw / VW; x, y, w, h = spec['crop']; e['crop'] = [round(w * k / 2) * 2, round(h * k / 2) * 2, round(x * k), round(y * k)]
    CLIPS[name] = e
    os.makedirs(P('posters'), exist_ok=True)
    poster = f'posters/{name}.jpg'
    if True:  # posters are cheap: always from the current recording and crop
        vf = (f"crop={e['crop'][0]}:{e['crop'][1]}:{e['crop'][2]}:{e['crop'][3]}," if 'crop' in e else '') + 'scale=1600:-2'
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', str(ss + spec.get('poster', min(3.0, t * .3))), '-i', e['src'], '-frames:v', '1', '-vf', vf, '-q:v', '3', P(poster)])
    POSTERS[name] = poster
    return name, e
def aspect_of(e):
    return (e['crop'][0] / e['crop'][1]) if 'crop' in e else e['w'] / e['h']
def maxw(e):  # a window may be at most half the source pixels wide (renders are 2x)
    return (e['crop'][0] if 'crop' in e else e['w']) / 2

# ---------------------------------------------------------------- pieces
def frame_clip(spec, x, y, w=None, h=None, cls='scr'):
    name, e = resolve(spec); a = aspect_of(e)
    if w is None: w = round(h * a)
    w = min(w, maxw(e)); h = round(w / a)
    return f'<div class="{cls} fr clip" data-clip="{esc(name)}" style="left:{x}px;top:{y}px;width:{round(w)}px;height:{h}px"><img src="{POSTERS[name]}" alt=""></div>', round(w), h
def frame_img(src, x, y, w, h=None, cls='scr', pos='50% 0', tilt=''):
    if h is None: iw, ih = size(src); h = round(w * ih / iw)
    st = f'left:{x}px;top:{y}px;width:{round(w)}px;height:{round(h)}px;object-position:{pos}'
    return f'<div class="{cls}" style="{st};{tilt}"><img src="{esc(src)}" alt="" style="object-position:{pos}"></div>', round(w), round(h)
def screen(m, x, y, w):
    """desktop screen: a clip if the module names one, else the still"""
    if m.get('clip'): return frame_clip(m['clip'], x, y, w)
    src = m.get('desktop') or f"cap/d-{m.get('name')}.png"
    if not os.path.exists(P(src)): return f'<div class="scr miss" style="left:{x}px;top:{y}px;width:{w}px;height:{round(w * 9 / 16)}px">missing {esc(src)}</div>', w, round(w * 9 / 16)
    return frame_img(src, x, y, w, round(w * VH / VW))
STATUS = '<svg viewBox="0 0 68 12"><rect x="0" y="5" width="3" height="6" rx="1"/><rect x="5" y="3.5" width="3" height="7.5" rx="1"/><rect x="10" y="2" width="3" height="9" rx="1"/><rect x="15" y=".5" width="3" height="10.5" rx="1"/><rect x="44" y=".5" width="21" height="11" rx="3" fill="none" stroke="currentColor"/><rect x="46" y="2.5" width="15" height="7" rx="1.5"/></svg>'
def phone(src, x, y, w=230, tilt=''):
    """CSS iPhone: screen w x (w*844/390); the page area takes the 390x664 mobile capture 1:1"""
    ow = round(w * 1.075); oh = round(w * 844 / 390 + w * .075)
    img = f'<img src="{esc(src)}" alt="" class="fill">' if src and os.path.exists(P(src)) else ''
    return (f'<div class="phone" style="--w:{w}px;left:{x}px;top:{y}px;{tilt}"><div class="scr"><div class="isl"></div>'
            f'<div class="sb"><span>9:41</span>{STATUS}</div><div class="pg">{img}</div>'
            f'<div class="sf"><div class="url">{esc(HOST)}</div><div class="home"></div></div></div></div>'), ow, oh
def text(x, y, w, label=None, title=None, body=None, disp=False):
    s = f'<div class="a" style="left:{x}px;top:{y}px;width:{w}px">'
    if label: s += f'<div class="l acc">{esc(label)}</div>'
    if title: s += f'<div class="{"d" if disp else "h"}"{" style=margin-top:22px" if label else ""}>{esc(title)}</div>'
    if body:
        for i, para in enumerate(body if isinstance(body, list) else [body]): s += f'<p class="b" style="margin-top:{26 if i == 0 else 14}px">{esc(para)}</p>'
    return s + '</div>'
def tilt(i, k=1.0):
    if TIER != 'expressive': return ''
    a = (CR - 6) * 2.2 * k * (1 if i % 2 else -1)
    return f'transform:perspective(2400px) rotateY({a:.1f}deg) rotateX({abs(a) * .35:.1f}deg)'

# ---------------------------------------------------------------- modules
MODS = []
def section(m, k, body, h, bg):
    n = len(MODS) + 1
    fg = fg_for(bg)
    head = '' if m.get('header') is False else f'<div class="mh"><span>{n:02d}</span><span><i></i>{esc(m.get("chapter", ""))}</span><span>{esc(m.get("note", ""))}</span><span>{esc(HOST)}</span></div>'
    MODS.append(f'<!-- {n:02d} {k} {esc(m.get("name", ""))} -->\n<section class="m" data-k="{k}" data-name="{esc(m.get("name", k))}" '
                f'style="height:{round(h)}px;--bg:{bg};--fg:{fg};--ac:{acc_for(bg)}" data-bg="{bg}" data-fg="{fg}">\n  {head}\n  {body}\n</section>')

TOP = 130  # content starts under the micro header

def m_walkthrough(m, i):
    bw = m.get('w', 1240 if TIER == 'clean' else 1160)
    name, e = resolve(m.get('clip', 'walkthrough'))
    bw = min(bw, maxw(e)); vh = round(bw / aspect_of(e))
    x = (W - bw) // 2
    win, _, _ = frame_clip(m.get('clip', 'walkthrough'), x, TOP + 38, bw, cls='vp0')
    bar = f'<div class="bar" style="left:{x}px;top:{TOP}px;width:{bw}px"><i></i><i></i><i></i><b>{esc(HOST)}</b></div>'
    cap = text(x, TOP + 38 + vh + 40, 700, m.get('label'), None, m.get('body')) if m.get('body') or m.get('label') else ''
    return bar + win + cap, TOP + 38 + vh + (220 if m.get('body') else 150 if m.get('label') else 100)

def m_text(m, i):
    b = B
    paras = m.get('body') or b.get('text') or [b.get('what', '')]
    dl = m.get('facts') or [r for r in [['Role', b.get('role')], ['Built with', ', '.join(b.get('tech', []))], ['Year', b.get('year')], ['Live', HOST]] if r[1]]
    inner = f'<h2>{esc(m.get("title") or b.get("name"))}</h2>' + ''.join(f'<p>{esc(p)}</p>' for p in paras)
    inner += '<dl>' + ''.join(f'<dt>{esc(a)}</dt><dd>{esc(v)}</dd>' for a, v in dl) + '</dl>'
    return f'<div class="bt">{inner}</div>', None  # height from content

def m_statement(m, i):
    title = m.get('title', ''); body = m.get('body')
    ds = {'clean': 72, 'editorial': 96, 'expressive': 124}[TIER]
    tw = 900 if TIER == 'clean' else 760
    lines = max(1, -(-int(len(title) * .5 * ds) // tw))           # rough line count for the display size
    th = TOP + 40 + 38 + lines * ds * .98
    if TIER == 'clean':
        h = th + (60 + 140 if body else 0) + 120
        return text(M, TOP + 40, tw, m.get('label'), title, None, disp=True) + (text(M, round(th + 60), 620, None, None, body) if body else ''), m.get('h', round(max(h, 620)))
    return text(M, TOP + 40, tw, m.get('label'), title, None, disp=True) + (text(860, TOP + 52, 460, None, None, body) if body else ''), m.get('h', round(max(th + 130, 620)))

def m_section(m, i):
    side = m.get('side') or ('left' if i % 2 == 0 else 'right')
    has_m = m.get('mobile', f"cap/m-{m.get('name')}.png")
    has_m = has_m if has_m and os.path.exists(P(has_m)) else None
    out = text(M, TOP, 560, m.get('label'), m.get('title'), None) + (text(760, TOP + 6, 560, None, None, m.get('body')) if m.get('body') else '')
    y0 = TOP + (230 if m.get('title') or m.get('body') else 40)
    if not has_m:
        dw = m.get('w', 1080); s, w, h = screen(m, (W - dw) // 2, y0, dw)
        return out + s, y0 + h + 100
    dw = m.get('w', 860 if TIER != 'clean' else 820); pw = m.get('pw', 236)
    pow_ = round(pw * 1.075); poh = round(pw * 844 / 390 + pw * .075)
    if side == 'left': dx, px = M, W - M - pow_ - (30 if TIER == 'clean' else 60)
    else: dx, px = W - M - dw, M + (30 if TIER == 'clean' else 60)
    if TIER == 'expressive':  # the phone overlaps the screen's edge
        px = dx + dw - pow_ * .45 if side == 'left' else dx - pow_ * .55
    py = y0 + (0 if TIER == 'clean' else 70)
    s, w, h = screen(m, dx, y0, dw)
    ph, _, _ = phone(has_m, round(px), py, pw, tilt(i, .5) if not m.get('clip') else '')
    return out + s + ph, max(y0 + h, py + poh) + 100

def m_loops(m, i):
    items = m['items']; n = len(items)
    cols = m.get('cols') or (1 if n == 1 else 2 if n in (2, 4) else 3)
    gap = 40 if TIER != 'clean' else 30
    cw = (W - 2 * M - gap * (cols - 1)) / cols
    out = text(M, TOP, 760, m.get('label'), m.get('title'), m.get('body'))
    y = TOP + (240 if m.get('title') else 60); rowh = 0; col = 0
    for it in items:
        spec = it if isinstance(it, dict) else {'clip': it}
        name, e = resolve(spec); a = aspect_of(e)
        w = min(cw, maxw(e)); h = round(w / a)
        x = M + col * (cw + gap) + (cw - w) / 2
        s, w, h = frame_clip(spec, round(x), y, w)
        out += s
        if it.get('label') if isinstance(it, dict) else None: out += f'<div class="a l mu" style="left:{round(x)}px;top:{y + h + 18}px;width:{round(w)}px">{esc(it["label"])}</div>'
        rowh = max(rowh, h + 70); col += 1
        if col == cols: col = 0; y += rowh; rowh = 0
    return out, y + rowh + 60

def m_mobile(m, i):
    shots = m.get('shots') or [f'cap/m-{s["name"]}.png' for s in S.get('sections', [])][:4]
    shots = [s for s in shots if os.path.exists(P(s))][:5]; n = len(shots) or 1
    pw = m.get('pw') or (260 if n <= 3 else 220 if n == 4 else 186)
    ow = round(pw * 1.075); oh = round(pw * 844 / 390 + pw * .075)
    gap = (W - 2 * M - n * ow) / max(1, n - 1) if n > 1 else 0
    gap = min(gap, 110); x0 = (W - (n * ow + (n - 1) * gap)) / 2
    y0 = TOP + (200 if m.get('title') else 40)
    out = text(M, TOP, 760, m.get('label'), m.get('title'), None)
    off = 0 if TIER == 'clean' else 90
    for k, s in enumerate(shots):
        ph, _, _ = phone(s, round(x0 + k * (ow + gap)), y0 + (off if k % 2 else 0), pw, tilt(k, .8))
        out += ph
    return out, y0 + oh + off + 100

def m_full(m, i):
    src = m.get('src', 'cap/d-full.png'); fw = m.get('w', 900)
    iw, ih = size(src); fh = min(round(fw * ih / iw), m.get('max', 3200))
    x = W - M - fw if m.get('title') or m.get('body') else (W - fw) // 2
    out = text(M, TOP, max(260, x - M - 60), m.get('label', 'Homepage'), m.get('title'), m.get('body'))
    y = TOP + (0 if x != (W - fw) // 2 else 60)
    s, _, _ = frame_img(src, x, y, fw, fh, cls='scr long')
    return out + s, y + fh + 100

def m_type(m, i):
    disp, body = T.get('display', T.get('font', 'sans-serif')), T.get('font', 'sans-serif')
    heads = [h[1] for h in STYLE.get('headings', [])][:3]
    lines = m.get('lines') or heads or [B.get('name', '')]
    out = f'<div class="a l acc" style="left:{M}px;top:{TOP}px">{esc(m.get("label", "Typography"))}</div>'
    out += f'<div class="a glyph" style="left:{M - 14}px;top:{TOP + 20}px;font-family:\'{esc(disp)}\'">Aa</div>'
    out += f'<div class="a" style="left:760px;top:{TOP + 60}px;width:560px"><div class="h" style="font-family:\'{esc(disp)}\'">{esc(disp)}</div><p class="b" style="margin-top:14px">Display and headings</p>'
    if body != disp: out += f'<div class="h" style="margin-top:46px;font-family:\'{esc(body)}\'">{esc(body)}</div><p class="b" style="margin-top:14px">Body and interface</p>'
    out += f'<p class="b" style="margin-top:46px;font-family:\'{esc(body)}\'">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz<br>0123456789 &amp;@?!→</p></div>'
    y = TOP + 560
    for ln in lines:
        out += f'<div class="a spec" style="left:{M}px;top:{y}px;width:{W - 2 * M}px;font-family:\'{esc(disp)}\'">{esc(ln)}</div>'; y += 120
    return out, y + 60

def m_colors(m, i):
    cols = m.get('colors') or [PAL['paper'], PAL['alt'], PAL['accent'], PAL['ink']]
    cols = list(dict.fromkeys(cols))[:6]; n = len(cols); h = m.get('h', 900)
    out = ''; cw = W / n
    for k, c in enumerate(cols):
        f = fg_for(c); r, g, b = rgb(c)
        out += (f'<div class="sw" style="left:{round(k * cw)}px;width:{round(cw) + 1}px;background:{c};color:{f}">'
                f'<div class="l">{esc(m.get("names", [""] * n)[k] if k < len(m.get("names", [])) else "")}</div><div class="h">{c.upper()}</div><div class="l mu">RGB {r} {g} {b}</div></div>')
    return out, h

def m_band(m, i):
    t = m.get('text') or B.get('name', ''); h = m.get('h', 380)
    fit = (W * (1.08 if TIER != 'clean' else .8)) / max(1, len(t) * .56)
    fs = m.get('size') or int(max(120, min(380, fit)))
    left = -int(fs * .06) if TIER != 'clean' else M
    return f'<div class="a band" style="left:{left}px;top:{(h - fs * .82) / 2 + 20:.0f}px;font-size:{fs}px">{esc(t)}</div>', h

def m_credits(m, i):
    rows = m.get('credits') or B.get('credits') or []
    out = f'<div class="a" style="left:{M}px;top:{TOP}px;width:{W - 2 * M}px"><div class="l acc">{esc(m.get("label", "Credits"))}</div><div class="cr" style="margin-top:30px">'
    out += ''.join(f'<div class="l mu">{esc(r)}</div><div class="b o1">{esc(n)}</div>' for r, n in rows)
    extra = [['Live', HOST]] + ([['Year', B.get('year')]] if B.get('year') else []) + [['Recognition', ', '.join(B.get('awards'))]] * bool(B.get('awards'))
    out += ''.join(f'<div class="l mu">{esc(r)}</div><div class="b o1">{esc(n)}</div>' for r, n in extra)
    out += '</div></div>'
    y = TOP + 90 + 62 * (len(rows) + len(extra))
    word = m.get('word') or B.get('name', '')
    fs = m.get('size') or max(160, min(420, int((W + 80) / max(1, len(word)) * 1.7)))
    h = y + 80 + int(fs * .74)
    out += f'<div class="a band" style="left:-20px;top:{h - int(fs * .74)}px;font-size:{fs}px;line-height:1">{esc(word)}</div>'
    return out, h

def m_image(m, i):
    src = m['src']; iw, ih = size(src); h = m.get('h') or round(W * ih / iw)
    return f'<img class="bgimg" src="{esc(src)}" alt="" style="object-position:{m.get("pos", "50% 50%")}">', h

def m_html(m, i):
    return m['html'], m.get('h', 900)

BUILD = {k[2:]: v for k, v in globals().items() if k.startswith('m_')}

# ---------------------------------------------------------------- backgrounds
def auto_bg(k, n, prev):
    if k in ('colors',): return PAL['paper']
    if k == 'band': return PAL['accent'] if TIER != 'clean' else PAL['alt']
    if TIER == 'clean': return PAL['paper'] if k not in ('type', 'credits') else PAL['alt']
    seq = [PAL['paper'], PAL['alt']] + ([PAL['accent']] if TIER == 'expressive' and k in ('statement', 'loops') else [])
    for c in seq[::-1] if n % 3 == 2 else seq:
        if c != prev: return c
    return PAL['paper']

prev = None
mods = C.get('modules', [])
if not mods: sys.exit('case.json has no modules yet: write them first (see SKILL.md, step 5)')
for i, m in enumerate(mods):
    k = m['type']
    if k not in BUILD: sys.exit(f'unknown module type "{k}" (known: {", ".join(BUILD)})')
    bg = m.get('bg'); bg = PAL.get(bg, bg) if bg else auto_bg(k, i, prev)
    body, h = BUILD[k](m, i)
    if k == 'text':
        n = len(MODS) + 1; fg = fg_for(bg)
        MODS.append(f'<!-- {n:02d} text -->\n<section class="m tx" data-k="text" data-name="text" style="--bg:{bg};--fg:{fg};--ac:{acc_for(bg)}" data-bg="{bg}" data-fg="{fg}">{body}</section>')
    else: section(m, k, body, h, bg)
    prev = bg

# ---------------------------------------------------------------- page
DISP = T.get('display', T.get('font', 'sans-serif')); BODY = T.get('font', 'sans-serif')
SIZES = {'clean': 72, 'editorial': 96, 'expressive': 124}
css = open(os.path.join(ROOT, 'templates', 'kit.css')).read() + open(os.path.join(ROOT, 'templates', 'case.css')).read()
fonts = '<link rel="stylesheet" href="scout/fonts.css">' if os.path.exists(P('scout/fonts.css')) else ''
extra = T.get('css', '')
page = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{esc(B.get("name"))} · Behance case</title>{fonts}
<style>
:root{{--paper:{PAL["paper"]};--alt:{PAL["alt"]};--accent:{PAL["accent"]};--ink:{PAL["ink"]};--r:{T.get("radius", 0)}px;
--display:'{DISP}',sans-serif;--font:'{BODY}',sans-serif;--ds:{SIZES[TIER]}px}}
{css}
{extra}
</style></head><body class="{TIER}">
{chr(10).join(MODS)}
<script>
// module boxes for render.mjs and motion.mjs (clip windows relative to their module)
addEventListener('load', () => document.fonts.ready.then(() => {{
  window.MODS = [...document.querySelectorAll('.m')].map((s, i) => {{ const r = s.getBoundingClientRect(); const top = r.top + scrollY;
    return {{ i: i + 1, k: s.dataset.k, name: s.dataset.name, top: Math.round(top), h: Math.round(r.height),
      clips: [...s.querySelectorAll('.fr.clip')].map(c => {{ const b = c.getBoundingClientRect(); return {{ name: c.dataset.clip, x: b.left, y: b.top + scrollY - top, w: b.width, h: b.height }}; }}) }}; }});
}}));
</script></body></html>'''
open(P('case.html'), 'w').write(page)
json.dump(CLIPS, open(P('clips.json'), 'w'), indent=1)

# ---------------------------------------------------------------- cover (808x632, shot at 2x)
cv = C.get('cover', {})
cbg = PAL.get(cv.get('bg', 'accent' if TIER != 'clean' else 'paper'), cv.get('bg')) if cv.get('bg') else (PAL['accent'] if TIER != 'clean' else PAL['paper'])
hero = cv.get('src') or f"cap/d-{(S.get('sections') or [{'name': 'hero'}])[0]['name']}.png"
logo = next((f'scout/{f}' for f in ('logo.svg', 'logo.png', 'logo.webp') if os.path.exists(P('scout', f))), None)
logo = cv.get('logo', logo)
mob = cv.get('mobile') or f"cap/m-{(S.get('sections') or [{'name': 'hero'}])[0]['name']}.png"
ct = 'transform:perspective(1800px) rotateY(-16deg) rotateX(6deg) rotateZ(1deg)' if TIER == 'expressive' else 'transform:perspective(1800px) rotateY(-8deg) rotateX(3deg)' if TIER == 'editorial' else ''
mark = (f'<img class="logo" src="{esc(logo)}" alt="">' if logo else f'<div class="word">{esc(B.get("name"))}</div>') if cv.get('mark', True) else ''
ph = ''
if os.path.exists(P(mob)) and cv.get('phone', True):
    ph, _, _ = phone(mob, 560, 150, 170, '')
cover = f'''<!doctype html><html><head><meta charset="utf-8">{fonts}<style>
{open(os.path.join(ROOT, 'templates', 'kit.css')).read()}
*{{margin:0;box-sizing:border-box}} body{{width:808px;height:632px;overflow:hidden;position:relative;background:{cbg};font-family:'{DISP}',sans-serif}}
.shot{{position:absolute;left:70px;top:120px;width:620px;border-radius:10px;overflow:hidden;box-shadow:0 40px 80px rgba(0,0,0,.35),0 0 0 1px rgba(127,127,127,.25);{ct}}}
.shot img{{display:block;width:100%}}
.phone{{position:absolute;{ct.replace("-16deg", "-10deg")}}}
.logo{{position:absolute;left:48px;top:40px;height:44px;max-width:260px;object-fit:contain;object-position:left}}
.word{{position:absolute;left:48px;top:34px;font-size:40px;color:{fg_for(cbg)};letter-spacing:-.02em}}
{cv.get('css', '')}
</style></head><body>{cv.get('html') or (mark + (f'<div class="shot"><img src="{esc(hero)}" alt=""></div>' if os.path.exists(P(hero)) else '') + ph)}</body></html>'''
open(P('cover.html'), 'w').write(cover)
print(f'{len(MODS)} modules ({TIER}, creativity {CR}), {len(CLIPS)} clips → {P("case.html")}, clips.json, cover.html')
