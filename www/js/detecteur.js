// Détection des personnes dans l'image de la caméra, avec MediaPipe (Google, Apache 2.0).
// Tout se calcule sur l'appareil. Aucune image n'est envoyée ni enregistrée.
// Les fichiers de MediaPipe et le modèle sont dans www/vendor/ (scripts/preparer-vendor.sh).

import { FilesetResolver, ObjectDetector } from '../vendor/vision_bundle.mjs';
import { DETECTION } from './config.js';

export async function creerDetecteur() {
  const fichiers = await FilesetResolver.forVisionTasks(new URL('../vendor/wasm', import.meta.url).href);
  const modele = new URL(`../vendor/modele/${DETECTION.modele}`, import.meta.url).href;
  let derniereErreur = null;
  // Le processeur graphique est plus rapide ; s'il manque, on passe au processeur central.
  for (const delegate of ['GPU', 'CPU']) {
    try {
      const detecteur = await ObjectDetector.createFromOptions(fichiers, {
        baseOptions: { modelAssetPath: modele, delegate },
        runningMode: 'VIDEO',
        scoreThreshold: DETECTION.scoreMin,
        maxResults: DETECTION.maxPersonnes,
        categoryAllowlist: ['person'],
      });
      return { delegate, detecter: (video, t) => detecter(detecteur, video, t) };
    } catch (e) {
      derniereErreur = e;
    }
  }
  throw derniereErreur;
}

// Renvoie les personnes vues, en fractions de l'image : [{ x, y, l, h, score }].
function detecter(detecteur, video, t) {
  const largeur = video.videoWidth;
  const hauteur = video.videoHeight;
  if (!largeur || !hauteur) return [];
  const resultat = detecteur.detectForVideo(video, t);
  return resultat.detections.map((d) => ({
    x: d.boundingBox.originX / largeur,
    y: d.boundingBox.originY / hauteur,
    l: d.boundingBox.width / largeur,
    h: d.boundingBox.height / hauteur,
    score: d.categories[0] ? d.categories[0].score : 0,
  }));
}
