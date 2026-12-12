#!/usr/bin/env bash
# Essai de bout en bout : caméra (fausse) → MediaPipe → suivi → IndexedDB → export CSV.
# Demande : Chrome (ou CHROME=<chemin>), Python 3 avec Pillow, ffmpeg, Node 20+.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f www/vendor/vision_bundle.mjs ] || bash scripts/preparer-vendor.sh
TMP="$(mktemp -d)"
mkdir -p "$TMP/sortie"
python3 scripts/essai/fausse-camera.py "$TMP" >/dev/null
(cd "$TMP" && npm init -y >/dev/null && npm i puppeteer-core@23 --silent >/dev/null)
cp scripts/essai/essai.mjs "$TMP/"
PORT=8099 node scripts/serveur-local.js >/dev/null &
SERVEUR=$!
trap 'kill $SERVEUR 2>/dev/null; rm -rf "$TMP"' EXIT
sleep 1
node "$TMP/essai.mjs" "$TMP/camera.y4m" "http://localhost:8099/" "$TMP/sortie"
