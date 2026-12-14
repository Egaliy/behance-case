#!/usr/bin/env bash
# One-time setup: Node packages, a headless browser, Python packages, and a check for ffmpeg.
set -e
cd "$(dirname "$0")/.."
command -v node >/dev/null || { echo "Node.js 18+ is needed: https://nodejs.org"; exit 1; }
command -v ffmpeg >/dev/null || { echo "ffmpeg is needed: brew install ffmpeg (macOS) or apt install ffmpeg (Linux)"; exit 1; }
command -v python3 >/dev/null || { echo "Python 3 is needed"; exit 1; }
npm install --no-audit --no-fund
# Google Chrome plays H.264 site videos in recordings; Playwright's Chromium is the fallback
if [ -d "/Applications/Google Chrome.app" ] || command -v google-chrome >/dev/null || command -v google-chrome-stable >/dev/null; then
  echo "Google Chrome found"
else
  echo "Google Chrome not found, installing Playwright's Chromium (site videos with H.264 may not play in recordings)"
  npx playwright install chromium
fi
python3 -c "import PIL, numpy" 2>/dev/null || python3 -m pip install --user -r requirements.txt
command -v gifsicle >/dev/null || echo "Optional: gifsicle makes GIFs 30 to 50% smaller (brew install gifsicle / apt install gifsicle)"
echo "ready"
