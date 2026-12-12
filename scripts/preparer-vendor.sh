#!/usr/bin/env bash
# Télécharge MediaPipe et le modèle de détection dans www/vendor/, puis vérifie leur empreinte.
# Ces fichiers ne sont pas dans le dépôt (30 Mo) : ce script les reproduit à l'identique.
# Lancé par la CI avant chaque construction, et à la main pour tester en local.
#
# Pour changer de version : modifier les deux lignes « VERSION » et « SHA », relancer, tester.
set -euo pipefail
cd "$(dirname "$0")/.."

MEDIAPIPE_VERSION="1.4.0"
MEDIAPIPE_SHA="90c7f13f997d961821da79409f9bfa4c943641e5786d2142da26970a74adfae1"
MODELE_URL="https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite"
MODELE_SHA="4b59100025bea1235a84c1038879a6cccc9f6c49f5e41144e91e74d99e780993"

VENDOR="www/vendor"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

verifier() { # fichier empreinte
  local obtenu
  obtenu="$(sha256sum "$1" | cut -d' ' -f1)"
  if [ "$obtenu" != "$2" ]; then
    echo "❌ Empreinte inattendue pour $1 : $obtenu (attendu $2)" >&2
    exit 1
  fi
}

echo "→ MediaPipe tasks-vision $MEDIAPIPE_VERSION"
(cd "$TMP" && npm pack "@mediapipe/tasks-vision@$MEDIAPIPE_VERSION" --silent >/dev/null)
verifier "$TMP/mediapipe-tasks-vision-$MEDIAPIPE_VERSION.tgz" "$MEDIAPIPE_SHA"
tar xzf "$TMP/mediapipe-tasks-vision-$MEDIAPIPE_VERSION.tgz" -C "$TMP"

echo "→ Modèle EfficientDet-Lite0"
curl -sSfL -o "$TMP/efficientdet_lite0.tflite" "$MODELE_URL"
verifier "$TMP/efficientdet_lite0.tflite" "$MODELE_SHA"

rm -rf "$VENDOR"
mkdir -p "$VENDOR/wasm" "$VENDOR/modele"
cp "$TMP/package/vision_bundle.mjs" "$TMP/package/LICENSE" "$VENDOR/"
cp "$TMP/package/wasm/vision_wasm_internal.js" "$TMP/package/wasm/vision_wasm_internal.wasm" "$VENDOR/wasm/"
cp "$TMP/efficientdet_lite0.tflite" "$VENDOR/modele/"
echo "$MEDIAPIPE_VERSION" > "$VENDOR/VERSION"
echo "✅ www/vendor prêt ($(du -sh "$VENDOR" | cut -f1))"
