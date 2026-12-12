import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chronologie, presenceActuelle, parHeure, parJour, csvParHeure, csvParJour, totaux } from '../www/js/rapport.js';

// Heure locale de l'appareil, comme sur l'écran.
const t = (jour, h, m = 0) => new Date(2026, 11, jour, h, m).getTime();
const p = (sens, jour, h, m) => ({ sens, t: t(jour, h, m) });

test('la présence ne descend jamais sous 0', () => {
  const suite = chronologie([p('sortie', 12, 14, 0), p('entree', 12, 14, 5)], 4);
  assert.deepEqual(suite.map((x) => x.presence), [0, 1]);
});

test('la présence revient à 0 à l’heure de remise à zéro', () => {
  const passages = [p('entree', 12, 22, 0), p('entree', 12, 22, 1), p('entree', 13, 5, 0)];
  assert.deepEqual(chronologie(passages, 4).map((x) => x.presence), [1, 2, 1]);
  assert.equal(presenceActuelle(passages, 4, t(13, 6)), 1);
  assert.equal(presenceActuelle(passages, 4, t(13, 3)), 2);
});

test('la remise manuelle met la présence à 0', () => {
  const passages = [p('entree', 12, 14, 0), p('entree', 12, 14, 1), p('remise', 12, 14, 2), p('entree', 12, 14, 3)];
  assert.equal(presenceActuelle(passages, 4, t(12, 15)), 1);
});

test('rapport par heure : heures vides comblées et présence maximale', () => {
  const passages = [
    p('entree', 12, 14, 0),
    p('entree', 12, 14, 10),
    p('sortie', 12, 14, 50),
    // 15h : rien, une personne reste
    p('entree', 12, 16, 5),
    p('sortie', 12, 16, 30),
    p('sortie', 12, 16, 40),
  ];
  assert.deepEqual(parHeure(passages, 4), [
    { jour: '2026-12-12', heure: '14', entrees: 2, sorties: 1, presenceMax: 2 },
    { jour: '2026-12-12', heure: '15', entrees: 0, sorties: 0, presenceMax: 1 },
    { jour: '2026-12-12', heure: '16', entrees: 1, sorties: 2, presenceMax: 2 },
  ]);
});

test('rapport par jour : totaux, pic et heure la plus fréquentée', () => {
  const passages = [p('entree', 12, 14, 0), p('entree', 12, 16, 0), p('entree', 12, 16, 5), p('sortie', 12, 17, 0), p('entree', 13, 10, 0)];
  assert.deepEqual(parJour(passages, 4), [
    { jour: '2026-12-12', entrees: 3, sorties: 1, presenceMax: 3, heurePleine: '16h' },
    { jour: '2026-12-13', entrees: 1, sorties: 0, presenceMax: 1, heurePleine: '10h' },
  ]);
});

test('totaux sur une période', () => {
  const passages = [p('entree', 12, 14, 0), p('sortie', 12, 15, 0), p('entree', 13, 10, 0)];
  assert.deepEqual(totaux(passages, t(12, 0), t(12, 23, 59)), { entrees: 1, sorties: 1 });
});

test('les fichiers CSV s’ouvrent dans Excel (BOM, point-virgule)', () => {
  const passages = [p('entree', 12, 14, 0)];
  const heures = csvParHeure(passages, 4);
  assert.ok(heures.startsWith('﻿Date;Heure;Entrées;Sorties;Présence max\r\n'));
  assert.ok(heures.includes('2026-12-12;14h;1;0;1'));
  assert.ok(csvParJour(passages, 4).includes('2026-12-12;1;0;1;14h'));
});
