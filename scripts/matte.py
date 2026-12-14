"""Difference matting: the same render over a white and a black window gives the exact alpha of everything on top.
python3 scripts/matte.py white.png black.png out.png"""
import sys
import numpy as np
from PIL import Image
w = np.asarray(Image.open(sys.argv[1]).convert('RGB'), np.float32)
k = np.asarray(Image.open(sys.argv[2]).convert('RGB'), np.float32)
a = np.clip(1 - (w - k).max(2) / 255, 0, 1)                     # where both shots agree, the pixel is opaque
col = np.clip(k / np.maximum(a[..., None], 1e-3), 0, 255)       # over black: shot = colour * alpha
Image.fromarray(np.dstack([col, a * 255]).astype(np.uint8)).save(sys.argv[3])
