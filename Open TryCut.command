#!/bin/bash
# Double-click to open TryCut. The first time it also installs its three small packages.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin"
if ! command -v node >/dev/null; then echo "TryCut needs Node.js 22 or newer. Get it at https://nodejs.org and open this file again."; read -r -p "Press Enter to close."; exit 1; fi
if ! command -v ffmpeg >/dev/null; then echo "Note: ffmpeg is missing. Previews work, but renders need it: brew install ffmpeg"; fi
if [ ! -d node_modules ]; then echo "Installing (first time only)…"; npm ci --omit=dev || { read -r -p "The install did not finish. Press Enter to close."; exit 1; }; fi
bash ./open.sh || read -r -p "TryCut did not open. Press Enter to close."
