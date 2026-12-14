// Essai de bout en bout : Chrome sans écran, fausse caméra, page servie en local.
// Usage : node essai.mjs <camera.y4m> <adresse> <dossier-sortie>
import puppeteer from 'puppeteer-core';
import { readdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const [camera, adresse, sortie] = process.argv.slice(2);
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const navigateur = await puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
    `--use-file-for-fake-video-capture=${camera}`, '--autoplay-policy=no-user-gesture-required'],
  defaultViewport: { width: 1920, height: 1080, hasTouch: true },
});
try {
  const page = await navigateur.newPage();
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const cdp = await page.target().createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: sortie });
  await page.goto(adresse);

  await page.waitForSelector('#reglages:not([hidden])', { timeout: 15000 });
  console.log('✓ Premier lancement : les réglages s’ouvrent seuls');
  await page.waitForFunction(() => document.getElementById('infoDetection').textContent.startsWith('Comptage actif'), { timeout: 90000 });
  console.log('✓', await page.$eval('#infoDetection', (e) => e.textContent));

  await page.click('#retour');
  await attendre(35000); // trois tours de la fausse vidéo (10 s chacun)
  const passages = await page.evaluate(() => new Promise((ok) => {
    const r = indexedDB.open('compteur-salle');
    r.onsuccess = () => { const q = r.result.transaction('passages').objectStore('passages').getAll(); q.onsuccess = () => ok(q.result.map((p) => p.sens)); };
  }));
  console.log('Passages :', passages.join(', '));
  assert.ok(passages.filter((s) => s === 'entree').length >= 2, 'au moins 2 entrées');
  assert.ok(passages.filter((s) => s === 'sortie').length >= 2, 'au moins 2 sorties');
  passages.slice(1).forEach((s, i) => assert.notEqual(s, passages[i], 'entrées et sorties alternent (pas de double comptage)'));
  console.log('✓ Comptage juste pendant l’affichage');

  await page.mouse.move(1880, 40);
  await page.mouse.down();
  await attendre(3300);
  await page.mouse.up();
  await page.waitForSelector('#reglages:not([hidden])', { timeout: 10000 });
  console.log('✓ Appui long de 3 s à la souris : les réglages s’ouvrent');

  // Même geste au doigt, avec le léger tremblement d'un vrai doigt (FlexiVision Pro, 14.12.2026).
  await page.click('#retour');
  await attendre(800);
  await page.touchscreen.touchStart(1850, 60);
  await attendre(700);
  await page.touchscreen.touchMove(1853, 63);
  await attendre(2700);
  await page.touchscreen.touchEnd();
  await page.waitForSelector('#reglages:not([hidden])', { timeout: 10000 });
  console.log('✓ Appui long de 3 s au doigt (avec tremblement) : les réglages s’ouvrent');

  await page.click('[data-export="jour"][data-action="enregistrer"]');
  await attendre(1500);
  const fichier = readdirSync(sortie).find((f) => f.startsWith('compteur-salle_par-jour'));
  assert.ok(fichier, 'fichier CSV par jour téléchargé');
  const csv = readFileSync(`${sortie}/${fichier}`, 'utf8');
  assert.ok(csv.startsWith('﻿Date;Entrées;Sorties;Présence max;Heure la plus fréquentée'));
  console.log(`✓ Export : ${fichier}\n${csv.trim()}`);
  assert.deepEqual(erreurs, [], 'aucune erreur JavaScript');
  console.log('✅ Essai de bout en bout réussi');
} finally {
  await navigateur.close();
}
