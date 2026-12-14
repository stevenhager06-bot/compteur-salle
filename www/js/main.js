// Chef d'orchestre de l'écran : caméra, détection, comptage, affichage, réglages, export.

import { REGLAGES_PAR_DEFAUT, DETECTION, APPUI_LONG_MS } from './config.js';
import { creerSuivi } from './suivi.js';
import { presenceActuelle, totaux, parJour, csvParHeure, csvParJour, debutPeriode, cleJour } from './rapport.js';
import { ajouterPassage, lirePassages, lireReglages, enregistrerReglages, demanderStockagePersistant } from './stockage.js';
import { estAndroid, enregistrerFichier, partagerFichier, garderEcranAllume } from './plateforme.js';

const $ = (id) => document.getElementById(id);
const JOUR_MS = 24 * 3600 * 1000;
const MEMOIRE_JOURS = 35; // passages gardés en mémoire pour l'écran (l'export lit toute la base)

const etat = {
  reglages: null,
  passages: [],
  detecteur: null,
  suivi: creerSuivi(),
  detections: [],
  flux: null,
  mode: 'affichage',
  derniereImage: 0,
  dernierTempsVideo: -1,
  imagesParSeconde: 0,
  erreur: '',
  glisse: null,
};

// ---------- Démarrage ----------

async function demarrer() {
  etat.reglages = await lireReglages();
  etat.passages = await lirePassages(Date.now() - MEMOIRE_JOURS * JOUR_MS);
  $('plateforme').textContent = estAndroid() ? 'application Android' : 'page web';
  fetch('version.txt')
    .then((r) => r.text())
    .then((v) => ($('version').textContent = v.trim()))
    .catch(() => {});
  appliquerTextes();
  preparerReglages();
  brancherAppuiLong();
  demanderStockagePersistant();
  garderEcranAllume();
  enregistrerServiceWorker();

  if (!etat.reglages.configure) ouvrirReglages();
  await demarrerCamera();
  // La détection se charge en arrière-plan (environ 18 Mo au premier lancement de la page web) :
  // l'écran et les réglages restent utilisables pendant ce temps.
  creerDetecteur()
    .then((detecteur) => {
      etat.detecteur = detecteur;
    })
    .catch((e) => {
      etat.erreur = `Détection impossible : ${e.message || e}`;
      console.error(e);
    });
  boucle();
  setInterval(surveillerCamera, 5000);
  setInterval(majChiffres, 30000);
  majChiffres();
}

// Chargé à part : si MediaPipe manque, l'affichage fonctionne quand même.
async function creerDetecteur() {
  const module = await import('./detecteur.js');
  return module.creerDetecteur();
}

function enregistrerServiceWorker() {
  if (estAndroid() || !('serviceWorker' in navigator) || location.protocol !== 'https:') return;
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// ---------- Caméra ----------

async function demarrerCamera() {
  if (etat.flux) etat.flux.getTracks().forEach((piste) => piste.stop());
  etat.flux = null;
  const video = { width: { ideal: 640 }, height: { ideal: 480 } };
  const essais = etat.reglages.cameraId
    ? [{ ...video, deviceId: { exact: etat.reglages.cameraId } }, { ...video, facingMode: 'user' }]
    : [{ ...video, facingMode: 'user' }, video];
  for (const contraintes of essais) {
    try {
      etat.flux = await navigator.mediaDevices.getUserMedia({ video: contraintes, audio: false });
      break;
    } catch (e) {
      etat.erreur = `Caméra indisponible : ${e.message || e.name}`;
    }
  }
  if (!etat.flux) return;
  console.info('Caméra démarrée');
  etat.erreur = '';
  const el = $('video');
  el.srcObject = etat.flux;
  try {
    await el.play();
  } catch (e) {
    /* la lecture reprendra à la prochaine surveillance */
  }
  listerCameras();
}

async function listerCameras() {
  try {
    const appareils = (await navigator.mediaDevices.enumerateDevices()).filter((a) => a.kind === 'videoinput');
    const choix = $('camera');
    choix.innerHTML = '';
    choix.append(new Option('Caméra frontale (par défaut)', ''));
    appareils.forEach((a, i) => choix.append(new Option(a.label || `Caméra ${i + 1}`, a.deviceId)));
    choix.value = etat.reglages.cameraId;
  } catch (e) {
    /* liste vide : la caméra par défaut reste utilisée */
  }
}

// Relance la caméra si elle s'est arrêtée (débranchement, mise en veille, autre application).
function surveillerCamera() {
  const el = $('video');
  const piste = etat.flux && etat.flux.getVideoTracks()[0];
  const figee = el.currentTime === etat.dernierTempsVideo;
  etat.dernierTempsVideo = el.currentTime;
  if (!piste || piste.readyState === 'ended' || figee) {
    demarrerCamera();
  } else if (el.paused) {
    el.play().catch(() => {});
  }
  majEtat();
}

// ---------- Boucle de détection et de comptage ----------

async function boucle() {
  const debut = performance.now();
  const el = $('video');
  if (etat.detecteur && el.readyState >= 2 && !el.paused) {
    try {
      etat.detections = etat.detecteur.detecter(el, debut);
      const maintenant = Date.now();
      const passages = etat.suivi.mettreAJour(etat.detections, maintenant, etat.reglages.ligne);
      for (const p of passages) {
        etat.passages.push({ t: p.t, sens: p.sens });
        await ajouterPassage(p.sens, p.t);
      }
      if (passages.length) majChiffres();
      const ecart = maintenant - etat.derniereImage;
      if (etat.derniereImage) etat.imagesParSeconde = 0.8 * etat.imagesParSeconde + 0.2 * (1000 / Math.max(1, ecart));
      etat.derniereImage = maintenant;
    } catch (e) {
      etat.erreur = `Erreur de détection : ${e.message || e}`;
      console.error(e);
    }
  }
  if (etat.mode === 'reglages') dessinerApercu();
  majEtat();
  setTimeout(boucle, Math.max(0, DETECTION.intervalleMs - (performance.now() - debut)));
}

function majEtat() {
  const point = $('etat');
  const ok = etat.detecteur && etat.flux && Date.now() - etat.derniereImage < 3000;
  point.className = `etat ${etat.erreur ? 'etat-erreur' : ok ? 'etat-ok' : 'etat-attente'}`;
  point.setAttribute('aria-label', etat.erreur || (ok ? 'Comptage actif' : 'Démarrage'));
  if (etat.mode === 'reglages') {
    $('infoDetection').textContent = etat.erreur
      ? `⚠️ ${etat.erreur}`
      : etat.detecteur
        ? `Comptage actif · calcul ${etat.detecteur.delegate === 'GPU' ? 'graphique' : 'processeur'} · ${etat.imagesParSeconde.toFixed(1)} images/s · ${etat.detections.length} personne(s) vue(s)`
        : 'Chargement de la détection…';
  }
}

// ---------- Affichage ----------

function appliquerTextes() {
  const r = etat.reglages;
  $('message').textContent = r.message;
  $('avis').textContent = r.avis;
  $('responsable').textContent = r.responsable;
  $('responsable').hidden = !r.responsable;
  $('presence').hidden = !r.afficherPresence;
}

function majChiffres() {
  const garder = Date.now() - MEMOIRE_JOURS * JOUR_MS;
  if (etat.passages.length && etat.passages[0].t < garder) etat.passages = etat.passages.filter((p) => p.t >= garder);
  const r = etat.reglages;
  const presence = presenceActuelle(etat.passages, r.heureRemiseAZero);
  $('presenceNombre').textContent = presence;
  if (etat.mode !== 'reglages') return;
  const debut = debutPeriode(Date.now(), r.heureRemiseAZero);
  const jour = totaux(etat.passages, debut, Date.now());
  $('jourEntrees').textContent = jour.entrees;
  $('jourSorties').textContent = jour.sorties;
  $('jourPresence').textContent = presence;
  const corps = $('tableJours').querySelector('tbody');
  const jours = parJour(etat.passages.filter((p) => p.t >= Date.now() - 14 * JOUR_MS), r.heureRemiseAZero).reverse();
  corps.innerHTML = '';
  for (const j of jours) {
    const ligne = corps.insertRow();
    [j.jour, j.entrees, j.sorties, j.presenceMax, j.heurePleine].forEach((v) => (ligne.insertCell().textContent = v));
  }
  if (!jours.length) corps.insertRow().insertCell().textContent = 'Aucun passage compté ces 14 derniers jours.';
}

// ---------- Accès aux réglages (appui long + code) ----------

// Deux chemins, pour qu'une détection lente ne fasse jamais rater l'appui long :
// le minuteur ouvre pendant que le doigt reste posé, et le relâchement vérifie la durée.
function brancherAppuiLong() {
  let minuteur = null;
  let debut = 0;
  const coin = $('coin');
  // Le doigt est encore posé quand les réglages s'ouvrent : son relâchement ne doit pas
  // « cliquer » le bouton qui se trouve dessous (« Retour à l'affichage », en haut à droite).
  let doigtSurLeCoin = false;
  let relacheA = 0;
  window.addEventListener('pointerup', () => {
    if (doigtSurLeCoin) relacheA = Date.now();
    doigtSurLeCoin = false;
  }, true);
  window.addEventListener('pointercancel', () => {
    doigtSurLeCoin = false;
  }, true);
  document.addEventListener('click', (e) => {
    if (doigtSurLeCoin || Date.now() - relacheA < 600) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  const ouvrir = () => {
    clearTimeout(minuteur);
    if (!debut) return;
    debut = 0;
    demanderAcces();
  };
  coin.addEventListener('pointerdown', () => {
    doigtSurLeCoin = true;
    debut = Date.now();
    clearTimeout(minuteur);
    minuteur = setTimeout(ouvrir, APPUI_LONG_MS);
  });
  coin.addEventListener('pointerup', () => {
    if (debut && Date.now() - debut >= APPUI_LONG_MS) ouvrir();
    debut = 0;
    clearTimeout(minuteur);
  });
  ['pointerleave', 'pointercancel'].forEach((ev) =>
    coin.addEventListener(ev, () => {
      debut = 0;
      clearTimeout(minuteur);
    }),
  );
  // Écran public : aucun menu du navigateur sur l'affichage (constaté sur le FlexiVision Pro le 14.12.2026).
  $('affichage').addEventListener('contextmenu', (e) => e.preventDefault());
}

function demanderAcces() {
  if (!etat.reglages.codePin) return ouvrirReglages();
  const dialogue = $('dialoguePin');
  $('saisiePin').value = '';
  $('erreurPin').textContent = '';
  dialogue.showModal();
  dialogue.onclose = () => {
    if (dialogue.returnValue !== 'ok') return;
    if ($('saisiePin').value === etat.reglages.codePin) ouvrirReglages();
    else {
      $('erreurPin').textContent = 'Code faux.';
      dialogue.showModal();
    }
  };
}

// ---------- Réglages ----------

function enregistrer() {
  return enregistrerReglages(etat.reglages);
}

function ouvrirReglages() {
  etat.mode = 'reglages';
  $('affichage').hidden = true;
  $('reglages').hidden = false;
  const el = $('video');
  el.className = etat.reglages.miroir ? 'miroir' : '';
  $('apercu').prepend(el);
  el.play().catch(() => {});
  const r = etat.reglages;
  $('champMessage').value = r.message;
  $('champAvis').value = r.avis;
  $('champResponsable').value = r.responsable;
  $('champPresence').checked = r.afficherPresence;
  $('heureRemise').value = String(r.heureRemiseAZero);
  $('miroir').checked = r.miroir;
  $('champPin').value = r.codePin;
  const aujourdhui = cleJour(Date.now());
  if (!$('au').value) $('au').value = aujourdhui;
  if (!$('du').value) $('du').value = cleJour(Date.now() - 6 * JOUR_MS);
  ajusterApercu();
  majChiffres();
  majEtat();
}

async function fermerReglages() {
  etat.reglages.configure = true;
  await enregistrer();
  etat.mode = 'affichage';
  const el = $('video');
  el.className = 'video-cachee';
  document.body.prepend(el);
  el.play().catch(() => {});
  appliquerTextes();
  majChiffres();
  $('reglages').hidden = true;
  $('affichage').hidden = false;
}

function preparerReglages() {
  const heures = $('heureRemise');
  for (let h = 0; h < 24; h += 1) heures.append(new Option(`${String(h).padStart(2, '0')}h00`, String(h)));

  $('retour').addEventListener('click', fermerReglages);

  const texte = (id, cle) => {
    let minuteur = null;
    $(id).addEventListener('input', () => {
      etat.reglages[cle] = $(id).value;
      clearTimeout(minuteur);
      minuteur = setTimeout(enregistrer, 500);
    });
  };
  texte('champMessage', 'message');
  texte('champAvis', 'avis');
  texte('champResponsable', 'responsable');

  $('champPresence').addEventListener('change', () => {
    etat.reglages.afficherPresence = $('champPresence').checked;
    enregistrer();
  });
  $('heureRemise').addEventListener('change', () => {
    etat.reglages.heureRemiseAZero = Number($('heureRemise').value);
    enregistrer();
    majChiffres();
  });
  $('miroir').addEventListener('change', () => {
    etat.reglages.miroir = $('miroir').checked;
    $('video').className = etat.reglages.miroir ? 'miroir' : '';
    enregistrer();
  });
  $('camera').addEventListener('change', async () => {
    etat.reglages.cameraId = $('camera').value;
    await enregistrer();
    await demarrerCamera();
  });
  $('inverser').addEventListener('click', () => {
    etat.reglages.ligne = { ...etat.reglages.ligne, interieur: -etat.reglages.ligne.interieur };
    etat.suivi.vider();
    enregistrer();
  });
  $('ligneDefaut').addEventListener('click', () => {
    etat.reglages.ligne = JSON.parse(JSON.stringify(REGLAGES_PAR_DEFAUT.ligne));
    etat.suivi.vider();
    enregistrer();
  });
  $('remise').addEventListener('click', async () => {
    const t = Date.now();
    etat.passages.push({ t, sens: 'remise' });
    await ajouterPassage('remise', t);
    majChiffres();
  });
  $('enregistrerPin').addEventListener('click', () => {
    const code = $('champPin').value.trim();
    if (code && !/^\d{4,8}$/.test(code)) {
      $('infoPin').textContent = 'Le code doit avoir 4 à 8 chiffres.';
      return;
    }
    etat.reglages.codePin = code;
    enregistrer();
    $('infoPin').textContent = code ? 'Code enregistré.' : 'Code supprimé : les réglages s’ouvrent sans code.';
  });
  document.querySelectorAll('[data-export]').forEach((bouton) =>
    bouton.addEventListener('click', () => exporter(bouton.dataset.export, bouton.dataset.action)),
  );

  const toile = $('dessin');
  toile.addEventListener('pointerdown', commencerGlisse);
  toile.addEventListener('pointermove', continuerGlisse);
  ['pointerup', 'pointercancel'].forEach((ev) => toile.addEventListener(ev, finirGlisse));
  $('video').addEventListener('loadedmetadata', ajusterApercu);
  window.addEventListener('resize', ajusterApercu);
}

async function exporter(type, action) {
  const du = $('du').value;
  const au = $('au').value;
  if (!du || !au || du > au) {
    $('infoExport').textContent = 'Choisissez une date de début et une date de fin dans le bon ordre.';
    return;
  }
  const [a1, m1, j1] = du.split('-').map(Number);
  const [a2, m2, j2] = au.split('-').map(Number);
  const passages = await lirePassages(new Date(a1, m1 - 1, j1).getTime(), new Date(a2, m2 - 1, j2, 23, 59, 59, 999).getTime());
  const r = etat.reglages;
  const texte = type === 'heure' ? csvParHeure(passages, r.heureRemiseAZero) : csvParJour(passages, r.heureRemiseAZero);
  const nom = `compteur-salle_par-${type}_${du}_${au}.csv`;
  try {
    $('infoExport').textContent = action === 'partager' ? await partagerFichier(nom, texte) : await enregistrerFichier(nom, texte);
  } catch (e) {
    $('infoExport').textContent = `Export impossible : ${e.message || e}`;
  }
}

// ---------- Aperçu : vidéo, personnes vues, ligne ----------

function ajusterApercu() {
  const el = $('video');
  if (el.videoWidth && el.videoHeight) $('apercu').style.aspectRatio = `${el.videoWidth} / ${el.videoHeight}`;
}

// Passe des fractions de l'image aux pixels de la toile, en tenant compte du miroir.
function versToile(p, toile) {
  const x = etat.reglages.miroir ? 1 - p.x : p.x;
  return { x: x * toile.width, y: p.y * toile.height };
}

function depuisToile(evenement) {
  const rect = $('dessin').getBoundingClientRect();
  let x = (evenement.clientX - rect.left) / rect.width;
  const y = (evenement.clientY - rect.top) / rect.height;
  if (etat.reglages.miroir) x = 1 - x;
  return { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
}

function dessinerApercu() {
  const toile = $('dessin');
  const rect = toile.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  if (toile.width !== Math.round(rect.width * ratio)) toile.width = Math.round(rect.width * ratio);
  if (toile.height !== Math.round(rect.height * ratio)) toile.height = Math.round(rect.height * ratio);
  const c = toile.getContext('2d');
  c.clearRect(0, 0, toile.width, toile.height);
  const { a, b, interieur } = etat.reglages.ligne;

  // Côté salle en vert.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const long = Math.hypot(dx, dy) || 1;
  const n = { x: (-dy / long) * interieur * 0.15, y: (dx / long) * interieur * 0.15 };
  const coins = [a, b, { x: b.x + n.x, y: b.y + n.y }, { x: a.x + n.x, y: a.y + n.y }].map((p) => versToile(p, toile));
  c.fillStyle = 'rgba(46, 204, 113, 0.28)';
  c.beginPath();
  coins.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.closePath();
  c.fill();

  // Personnes vues : cadre et point des pieds.
  c.lineWidth = 3 * ratio;
  for (const piste of etat.suivi.pistes()) {
    if (!piste.cadre) continue;
    const h1 = versToile({ x: piste.cadre.x, y: piste.cadre.y }, toile);
    const h2 = versToile({ x: piste.cadre.x + piste.cadre.l, y: piste.cadre.y + piste.cadre.h }, toile);
    c.strokeStyle = piste.zone === 'salle' ? '#2ecc71' : '#f39c12';
    c.strokeRect(Math.min(h1.x, h2.x), h1.y, Math.abs(h2.x - h1.x), h2.y - h1.y);
    const pied = versToile(piste.point, toile);
    c.fillStyle = c.strokeStyle;
    c.beginPath();
    c.arc(pied.x, pied.y, 6 * ratio, 0, 2 * Math.PI);
    c.fill();
  }

  // La ligne et ses deux poignées.
  const pa = versToile(a, toile);
  const pb = versToile(b, toile);
  c.strokeStyle = '#ffffff';
  c.lineWidth = 5 * ratio;
  c.beginPath();
  c.moveTo(pa.x, pa.y);
  c.lineTo(pb.x, pb.y);
  c.stroke();
  for (const p of [pa, pb]) {
    c.fillStyle = '#1565c0';
    c.beginPath();
    c.arc(p.x, p.y, 16 * ratio, 0, 2 * Math.PI);
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 3 * ratio;
    c.stroke();
  }
}

function commencerGlisse(evenement) {
  const p = depuisToile(evenement);
  const rect = $('dessin').getBoundingClientRect();
  const { a, b } = etat.reglages.ligne;
  const ecart = (q) => Math.hypot((q.x - p.x) * rect.width, (q.y - p.y) * rect.height);
  const proche = ecart(a) <= ecart(b) ? 'a' : 'b';
  if (ecart(etat.reglages.ligne[proche]) > 50) return;
  etat.glisse = proche;
  $('dessin').setPointerCapture(evenement.pointerId);
}

function continuerGlisse(evenement) {
  if (!etat.glisse) return;
  etat.reglages.ligne = { ...etat.reglages.ligne, [etat.glisse]: depuisToile(evenement) };
  dessinerApercu();
}

function finirGlisse() {
  if (!etat.glisse) return;
  etat.glisse = null;
  etat.suivi.vider();
  enregistrer();
}

demarrer().catch((e) => {
  etat.erreur = `Démarrage impossible : ${e.message || e}`;
  majEtat();
  console.error(e);
});
