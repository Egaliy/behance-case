"""Put screenshots onto the chroma-green screens of a device plate.
python3 scripts/mock.py plate.png out.jpg shot1.png[:top|center] [shot2.png ...]   (screens are matched left to right)
- The screen quad comes from the green area; the shot is resized to the screen size first (INTER_AREA,
  no aliasing), then warped with INTER_CUBIC at 2x supersampling and scaled back down.
- Compositing uses a soft green key, so anything drawn over the screen in the plate (a thread, a finger) stays on top.
- The plate's background is colour-matched to the post's paper (PAPER_RGB) so it sits on the page with no seam."""
import sys, os, cv2, numpy as np
PAPER = np.array([int(x) for x in os.environ.get('PAPER_RGB', '255,255,255').split(',')][::-1], np.float32)  # BGR

def key(img):
    f = img.astype(np.float32); b, g, r = f[..., 0], f[..., 1], f[..., 2]
    return np.clip((g - np.maximum(r, b) - 40) / 80, 0, 1)  # soft greenness

def screens(k):
    m = (k > .5).astype(np.uint8) * 255; m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    comps = [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > m.size * .01]
    comps.sort(key=lambda i: st[i, cv2.CC_STAT_LEFT])
    # a thread crossing a screen splits it in two: merge pieces that overlap horizontally
    groups = []
    for i in comps:
        x0, x1 = st[i, cv2.CC_STAT_LEFT], st[i, cv2.CC_STAT_LEFT] + st[i, cv2.CC_STAT_WIDTH]
        for g in groups:
            if min(x1, g[1]) - max(x0, g[0]) > .5 * min(x1 - x0, g[1] - g[0]): g[0] = min(g[0], x0); g[1] = max(g[1], x1); g[2].append(i); break
        else: groups.append([x0, x1, [i]])
    out = []
    for g in groups:
        mm = np.isin(lab, g[2]).astype(np.uint8) * 255; mm = cv2.morphologyEx(mm, cv2.MORPH_CLOSE, np.ones((61, 61), np.uint8)); cs, _ = cv2.findContours(mm, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = max(cs, key=cv2.contourArea); fill = np.zeros_like(mm); cv2.drawContours(fill, [c], -1, 255, -1)
        c = c.reshape(-1, 2).astype(np.float32); s, d = c.sum(1), c[:, 0] - c[:, 1]
        q = np.array([c[np.argmin(s)], c[np.argmax(d)], c[np.argmax(s)], c[np.argmin(d)]], np.float32)
        ctr = q.mean(0); q = ctr + (q - ctr) * 1.02; out.append((q, fill))
    return out

def paper_match(plate, k):
    h, w = k.shape; ring = np.zeros((h, w), bool); b = max(8, h // 30); ring[:b] = ring[-b:] = True; ring[:, :b] = ring[:, -b:] = True
    f = plate.astype(np.float32); px = f[ring & (k < .1)]
    bright = px.mean(1) > np.median(px.mean(1)) * .9; med = np.median(px[bright], 0)
    return np.clip(f * (PAPER / np.maximum(med, 1)), 0, 255)

def main(plate_p, out_p, shots):
    plate = cv2.imread(plate_p); k = key(plate); scr = screens(k); base = plate.astype(np.float32) if os.environ.get('NOMATCH') else paper_match(plate, k)
    S = 2; H, W = plate.shape[:2]; acc = base.copy()
    for (q, fill), spec in zip(scr, shots):
        path, _, anchor = spec.partition(':'); shot = cv2.imread(path, cv2.IMREAD_UNCHANGED)
        if shot.ndim == 3 and shot.shape[2] == 4: a = shot[..., 3:].astype(np.float32) / 255; shot = (shot[..., :3] * a + PAPER * (1 - a)).astype(np.uint8)
        w = (np.linalg.norm(q[1] - q[0]) + np.linalg.norm(q[2] - q[3])) / 2; h = (np.linalg.norm(q[3] - q[0]) + np.linalg.norm(q[2] - q[1])) / 2
        sa, ta = shot.shape[1] / shot.shape[0], w / h
        if anchor == 'fit':  # contain: pad with paper instead of cropping
            if sa > ta: ph = int(shot.shape[1] / ta); pad = (ph - shot.shape[0]) // 2; shot = cv2.copyMakeBorder(shot, pad, ph - shot.shape[0] - pad, 0, 0, cv2.BORDER_CONSTANT, value=PAPER.tolist())
            else: pw = int(shot.shape[0] * ta); pad = (pw - shot.shape[1]) // 2; shot = cv2.copyMakeBorder(shot, 0, 0, pad, pw - shot.shape[1] - pad, cv2.BORDER_CONSTANT, value=PAPER.tolist())
        elif anchor == 'full':  # whole shot onto the quad: allowed only when the shot already has the screen's ratio
            if abs(sa / ta - 1) > .03 and not os.environ.get('ALLOW_STRETCH'): sys.exit(f'refusing to stretch {path}: shot {sa:.3f} vs screen {ta:.3f}; use kit.css devices or a crop anchor')
        elif sa > ta: cw = int(shot.shape[0] * ta); x0 = 0 if anchor == 'left' else (shot.shape[1] - cw) // 2; shot = shot[:, x0:x0 + cw]
        else: ch = int(shot.shape[1] / ta); y0 = 0 if anchor != 'center' else (shot.shape[0] - ch) // 2; shot = shot[y0:y0 + ch]
        tw, th = int(w * S * 1.05), int(h * S * 1.05)
        shot = cv2.resize(shot, (tw, th), interpolation=cv2.INTER_AREA if shot.shape[1] > tw else cv2.INTER_CUBIC)
        src = np.array([[0, 0], [tw, 0], [tw, th], [0, th]], np.float32)
        big = cv2.warpPerspective(shot, cv2.getPerspectiveTransform(src, q * S), (W * S, H * S), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        warped = cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32)
        a = (k * (cv2.dilate(fill, np.ones((5, 5), np.uint8)) > 0))[..., None]
        acc = acc * (1 - a) + warped * a
    o = np.clip(acc, 0, 255).astype(np.uint8)
    g = o[..., 1].astype(np.int16); rb = np.maximum(o[..., 0], o[..., 2]).astype(np.int16); sp = (k > .02) & (k < .98) & (g > rb)
    o[..., 1][sp] = rb[sp]
    cv2.imwrite(out_p, o, [cv2.IMWRITE_JPEG_QUALITY, 94])

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
