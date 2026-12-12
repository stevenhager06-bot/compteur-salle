// Suivi des personnes d'une image à l'autre, et comptage des passages de la ligne.
//
// Module pur : aucune dépendance au navigateur. Il est testé par tests/suivi.test.js.
//
// Coordonnées : fractions de l'image (0 à 1), x vers la droite, y vers le bas.
// Une détection : { x, y, l, h } (coin haut gauche, largeur, hauteur).
// Le point suivi est le point des pieds : bas et milieu du cadre.
// La ligne : { a: {x, y}, b: {x, y}, interieur: 1 | -1 }.
//   « interieur » dit de quel côté de la ligne se trouve la salle.
//
// Règle de comptage : une personne compte une ENTRÉE quand son point des pieds passe
// du côté extérieur au côté salle, en franchissant le segment [a, b]. Une SORTIE
// dans l'autre sens. Une bande de largeur « marge » autour de la ligne ne change
// rien : un pied qui tremble sur la ligne ne compte pas deux fois.

import { SUIVI } from './config.js';

export function pointDesPieds(d) {
  return { x: d.x + d.l / 2, y: d.y + d.h };
}

// Distance signée du point à la ligne, positive du côté salle.
export function distanceSignee(p, ligne) {
  const dx = ligne.b.x - ligne.a.x;
  const dy = ligne.b.y - ligne.a.y;
  const long = Math.hypot(dx, dy) || 1;
  const produit = dx * (p.y - ligne.a.y) - dy * (p.x - ligne.a.x);
  return (produit / long) * (ligne.interieur >= 0 ? 1 : -1);
}

// Position du point projeté sur le segment : 0 = sur a, 1 = sur b.
export function positionSurSegment(p, ligne) {
  const dx = ligne.b.x - ligne.a.x;
  const dy = ligne.b.y - ligne.a.y;
  const long2 = dx * dx + dy * dy || 1;
  return ((p.x - ligne.a.x) * dx + (p.y - ligne.a.y) * dy) / long2;
}

function zone(p, ligne, marge) {
  const d = distanceSignee(p, ligne);
  if (d > marge) return 'salle';
  if (d < -marge) return 'dehors';
  return null; // dans la bande : on ne décide pas
}

export function creerSuivi(options = {}) {
  const o = { ...SUIVI, ...options };
  let pistes = [];
  let prochainId = 1;

  function associer(detections, t) {
    const paires = [];
    pistes.forEach((piste, i) => {
      const dt = Math.max(0, t - piste.vuA) / 1000;
      const prevu = { x: piste.point.x + piste.vx * dt, y: piste.point.y + piste.vy * dt };
      detections.forEach((det, j) => {
        const p = pointDesPieds(det);
        const ecart = Math.hypot(p.x - prevu.x, p.y - prevu.y);
        const portee = Math.max(o.porteeMin, 0.6 * Math.max(det.h, piste.h));
        if (ecart <= portee) paires.push({ i, j, ecart });
      });
    });
    paires.sort((p, q) => p.ecart - q.ecart);
    const pisteDe = new Map();
    const prisesP = new Set();
    const prisesD = new Set();
    for (const { i, j } of paires) {
      if (prisesP.has(i) || prisesD.has(j)) continue;
      prisesP.add(i);
      prisesD.add(j);
      pisteDe.set(j, i);
    }
    return pisteDe;
  }

  return {
    // Reçoit les personnes vues sur une image, à l'instant t (ms).
    // Renvoie les passages comptés : [{ sens: 'entree' | 'sortie', t, piste }].
    mettreAJour(detections, t, ligne) {
      const passages = [];
      const pisteDe = associer(detections, t);
      detections.forEach((det, j) => {
        const p = pointDesPieds(det);
        let piste;
        if (pisteDe.has(j)) {
          piste = pistes[pisteDe.get(j)];
          const dt = Math.max(1, t - piste.vuA) / 1000;
          const lissage = 0.5;
          piste.vx = lissage * piste.vx + (1 - lissage) * ((p.x - piste.point.x) / dt);
          piste.vy = lissage * piste.vy + (1 - lissage) * ((p.y - piste.point.y) / dt);
        } else {
          piste = { id: prochainId++, vx: 0, vy: 0, zone: null };
          pistes.push(piste);
        }
        piste.point = p;
        piste.h = det.h;
        piste.cadre = det;
        piste.vuA = t;

        const z = zone(p, ligne, o.marge);
        if (z) {
          const s = positionSurSegment(p, ligne);
          const surLeSegment = s >= -0.05 && s <= 1.05;
          if (piste.zone && piste.zone !== z && surLeSegment) {
            passages.push({ sens: z === 'salle' ? 'entree' : 'sortie', t, piste: piste.id });
          }
          // Hors du segment, on suit le côté sans compter (la personne contourne la ligne).
          piste.zone = z;
        }
      });
      pistes = pistes.filter((piste) => t - piste.vuA <= o.disparitionMs);
      return passages;
    },
    pistes() {
      return pistes.map((p) => ({ id: p.id, point: p.point, cadre: p.cadre, zone: p.zone }));
    },
    vider() {
      pistes = [];
    },
  };
}
