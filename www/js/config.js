// Réglages par défaut et constantes du compteur de salle.
// C'est le SEUL endroit où vivent ces valeurs. Les autres fichiers les importent.
// Les réglages choisis sur l'écran sont enregistrés sur l'appareil (IndexedDB)
// et remplacent ces valeurs par défaut, champ par champ.

export const REGLAGES_PAR_DEFAUT = Object.freeze({
  message: 'Bienvenue dans la salle de jeu',
  avis:
    'Cette salle est sous surveillance vidéo. ' +
    'Les images ne sont pas enregistrées : elles servent seulement à compter les entrées et les sorties.',
  responsable: '', // ex. « Responsable : … — contact : … » (à remplir sur l'écran)
  afficherPresence: false,
  // Ligne de comptage, en coordonnées de l'image (0 à 1, x vers la droite, y vers le bas).
  // Par défaut : une ligne horizontale au sol, un peu devant la porte.
  ligne: { a: { x: 0.15, y: 0.6 }, b: { x: 0.85, y: 0.6 }, interieur: 1 },
  heureRemiseAZero: 4, // la présence revient à 0 chaque jour à cette heure
  codePin: '', // vide = pas de code pour ouvrir les réglages
  cameraId: '', // vide = caméra frontale
  miroir: true, // aperçu en miroir dans les réglages
  configure: false, // passe à true en quittant les réglages la première fois
});

export const DETECTION = Object.freeze({
  intervalleMs: 200, // une analyse toutes les 200 ms (5 images par seconde)
  scoreMin: 0.35, // confiance minimale pour accepter une personne
  maxPersonnes: 15,
  modele: 'efficientdet_lite0.tflite',
});

export const SUIVI = Object.freeze({
  disparitionMs: 1500, // une personne non revue pendant ce temps est oubliée
  marge: 0.02, // bande autour de la ligne où rien ne change (évite les doubles comptages)
  porteeMin: 0.12, // distance maximale (fraction de l'image) entre deux positions d'une même personne
});

export const APPUI_LONG_MS = 3000; // appui long sur le coin en haut à droite pour ouvrir les réglages
