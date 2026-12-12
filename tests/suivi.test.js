import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerSuivi, distanceSignee } from '../www/js/suivi.js';

// Ligne horizontale à y = 0.6, côté salle = en bas de l'image (vers la caméra).
const LIGNE = { a: { x: 0.15, y: 0.6 }, b: { x: 0.85, y: 0.6 }, interieur: 1 };
const H = 0.3; // hauteur d'une personne dans l'image

// Une personne dont les pieds sont au point (x, y).
const personne = (x, y) => ({ x: x - 0.05, y: y - H, l: 0.1, h: H });

// Joue une suite d'images. Chaque image = liste des positions des pieds.
function jouer(images, ligne = LIGNE, pasMs = 200) {
  const suivi = creerSuivi();
  const passages = [];
  images.forEach((positions, i) => {
    passages.push(...suivi.mettreAJour(positions.map(([x, y]) => personne(x, y)), i * pasMs, ligne));
  });
  return passages.map((p) => p.sens);
}

const descente = (x, de, a, pas = 0.05) => {
  const images = [];
  for (let y = de; de < a ? y <= a + 1e-9 : y >= a - 1e-9; y += de < a ? pas : -pas) images.push([[x, y]]);
  return images;
};

test('le côté salle est positif', () => {
  assert.ok(distanceSignee({ x: 0.5, y: 0.8 }, LIGNE) > 0);
  assert.ok(distanceSignee({ x: 0.5, y: 0.4 }, LIGNE) < 0);
});

test('une personne qui entre compte une entrée', () => {
  assert.deepEqual(jouer(descente(0.5, 0.35, 0.85)), ['entree']);
});

test('une personne qui sort compte une sortie', () => {
  assert.deepEqual(jouer(descente(0.5, 0.85, 0.35)), ['sortie']);
});

test('un pied qui tremble sur la ligne ne compte rien', () => {
  const images = [];
  for (let i = 0; i < 30; i += 1) images.push([[0.5, i % 2 ? 0.61 : 0.59]]);
  assert.deepEqual(jouer(images), []);
});

test('un passage à côté du segment ne compte pas', () => {
  assert.deepEqual(jouer(descente(0.03, 0.35, 0.85)), []);
});

test('deux personnes qui se croisent : une entrée et une sortie', () => {
  const entre = descente(0.35, 0.35, 0.85);
  const sort = descente(0.7, 0.85, 0.35);
  const images = entre.map((img, i) => [...img, ...sort[i]]);
  assert.deepEqual(jouer(images).sort(), ['entree', 'sortie']);
});

test('une personne déjà dans la salle qui avance ne compte rien', () => {
  assert.deepEqual(jouer(descente(0.5, 0.7, 0.95)), []);
});

test('le côté salle inversé inverse le sens', () => {
  const inverse = { ...LIGNE, interieur: -1 };
  assert.deepEqual(jouer(descente(0.5, 0.35, 0.85), inverse), ['sortie']);
});

test('une personne perdue deux images puis revue de l’autre côté compte quand même', () => {
  const images = [[[0.5, 0.4]], [[0.5, 0.45]], [], [], [[0.5, 0.7]], [[0.5, 0.75]]];
  assert.deepEqual(jouer(images), ['entree']);
});

test('aller-retour sur la ligne : une entrée puis une sortie', () => {
  assert.deepEqual(jouer([...descente(0.5, 0.4, 0.8), ...descente(0.5, 0.8, 0.4)]), ['entree', 'sortie']);
});
