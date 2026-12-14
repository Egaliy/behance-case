"""Screencast inside a device plate (chroma-green screen), never stretched.
python3 scripts/mockvid.py plate.png clip.mp4 out.mp4 [--ss 0] [--t 40] [--speed 1] [--width 2800] [--anchor top|center]
- The screen quad is found with mock.py's key/screens; the clip is cropped (cover) to the quad's aspect,
  so the UI keeps its proportions, then warped into the quad frame by frame and keyed through the green.
- Writes out.mp4 (H.264 crf 18) and out-web.mp4 (2000 px, crf 19) plus out-poster.jpg."""
import sys, os, subprocess, argparse, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mock import key, screens

ap = argparse.ArgumentParser(); ap.add_argument('plate'); ap.add_argument('clip'); ap.add_argument('out')
ap.add_argument('--ss', type=float, default=0); ap.add_argument('--t', type=float, default=40); ap.add_argument('--speed', type=float, default=1)
ap.add_argument('--width', type=int, default=2800); ap.add_argument('--anchor', default='top'); ap.add_argument('--fps', type=int, default=30)
ap.add_argument('--crop', default='', help='w,h,x,y in source px, applied before fitting to the screen (e.g. to drop a cookie banner)')
a = ap.parse_args()

plate = cv2.imread(a.plate); H0, W0 = plate.shape[:2]; s = a.width / W0
plate = cv2.resize(plate, (a.width, round(H0 * s / 2) * 2), interpolation=cv2.INTER_AREA); H, W = plate.shape[:2]
k = key(plate); q, fill = screens(k)[0]
sw = (np.linalg.norm(q[1] - q[0]) + np.linalg.norm(q[2] - q[3])) / 2; sh = (np.linalg.norm(q[3] - q[0]) + np.linalg.norm(q[2] - q[1])) / 2
ta = sw / sh
# grow the key 2-3 px so the clip covers the green fringe at the bezel (no pink despill line)
kk = cv2.dilate(np.clip(k * 1.5, 0, 1), np.ones((5, 5), np.uint8)); alpha = (kk * (cv2.dilate(fill, np.ones((9, 9), np.uint8)) > 0))[..., None].astype(np.float32)
base = plate.astype(np.float32) * (1 - alpha)
# despill the plate's green fringe at the key edge
g = plate[..., 1].astype(np.int16); rb = np.maximum(plate[..., 0], plate[..., 2]).astype(np.int16)
edge = (k > .02) & (k < .98) & (g > rb) & (alpha[..., 0] < .5)  # only where the plate shows, never on top of the clip

probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', a.clip], capture_output=True, text=True).stdout.strip().split(',')
vw, vh = int(probe[0]), int(probe[1]); ox = oy = 0
if a.crop: vw, vh, ox, oy = [int(v) for v in a.crop.split(',')]
# crop to the screen's aspect (cover), then scale to the quad size x2 for clean warping
if vw / vh > ta: cw, ch = round(vh * ta / 2) * 2, vh; cx, cy = (vw - cw) // 2, 0
else: cw, ch = vw, round(vw / ta / 2) * 2; cx, cy = 0, (0 if a.anchor == 'top' else (vh - ch) // 2)
tw, th = int(sw * 2), int(sh * 2)
src = np.array([[0, 0], [tw, 0], [tw, th], [0, th]], np.float32); M = cv2.getPerspectiveTransform(src, q * 2)

dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', str(a.ss), '-t', str(a.t), '-i', a.clip, '-vf',
  f'setpts=PTS/{a.speed},fps={a.fps},crop={cw}:{ch}:{cx + ox}:{cy + oy},scale={tw}:{th}:flags=lanczos', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(a.fps), '-i', '-',
  '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', a.out], stdin=subprocess.PIPE)
n = 0; fsz = tw * th * 3
while True:
  buf = dec.stdout.read(fsz)
  if len(buf) < fsz: break
  fr = np.frombuffer(buf, np.uint8).reshape(th, tw, 3)
  big = cv2.warpPerspective(fr, M, (W * 2, H * 2), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
  warped = cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32)
  o = np.clip(base + warped * alpha, 0, 255).astype(np.uint8); o[..., 1][edge] = rb[edge]
  enc.stdin.write(o.tobytes()); n += 1
  if n == 1: cv2.imwrite(a.out.replace('.mp4', '-poster.jpg'), o, [cv2.IMWRITE_JPEG_QUALITY, 92])
enc.stdin.close(); enc.wait(); dec.wait()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a.out, '-vf', 'scale=2000:-2:flags=lanczos', '-c:v', 'libx264', '-crf', '19', '-preset', 'slow',
  '-pix_fmt', 'yuv420p', '-movflags', '+faststart', a.out.replace('.mp4', '-web.mp4')])
print(f'{n} frames, screen {sw:.0f}x{sh:.0f} (aspect {ta:.3f}), clip crop {cw}x{ch} of {vw}x{vh}')
