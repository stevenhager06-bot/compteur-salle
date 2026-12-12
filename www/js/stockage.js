// Stockage sur l'appareil (IndexedDB). Rien ne quitte l'écran, sauf par l'export.
// Deux tables :
//   passages : { t, sens }  — un enregistrement par entrée, sortie ou remise à zéro
//   reglages : une seule fiche, les choix faits sur l'écran

import { REGLAGES_PAR_DEFAUT } from './config.js';

const BASE = 'compteur-salle';
const VERSION_BASE = 1;
let base = null;

function ouvrir() {
  if (base) return Promise.resolve(base);
  return new Promise((resoudre, rejeter) => {
    const req = indexedDB.open(BASE, VERSION_BASE);
    req.onupgradeneeded = () => {
      const db = req.result;
      const passages = db.createObjectStore('passages', { autoIncrement: true });
      passages.createIndex('t', 't');
      db.createObjectStore('reglages');
    };
    req.onsuccess = () => {
      base = req.result;
      resoudre(base);
    };
    req.onerror = () => rejeter(req.error);
  });
}

function transaction(table, mode, action) {
  return ouvrir().then(
    (db) =>
      new Promise((resoudre, rejeter) => {
        const tx = db.transaction(table, mode);
        const resultat = action(tx.objectStore(table));
        tx.oncomplete = () => resoudre(resultat && 'result' in resultat ? resultat.result : undefined);
        tx.onerror = () => rejeter(tx.error);
      }),
  );
}

export function ajouterPassage(sens, t = Date.now()) {
  return transaction('passages', 'readwrite', (table) => table.add({ t, sens }));
}

export function lirePassages(depuis = 0, jusqua = Date.now() + 1) {
  return transaction('passages', 'readonly', (table) => table.index('t').getAll(IDBKeyRange.bound(depuis, jusqua)));
}

export async function lireReglages() {
  const enregistres = (await transaction('reglages', 'readonly', (table) => table.get('reglages'))) || {};
  return { ...REGLAGES_PAR_DEFAUT, ...enregistres };
}

export function enregistrerReglages(reglages) {
  return transaction('reglages', 'readwrite', (table) => table.put(reglages, 'reglages'));
}

// Demande au navigateur de ne pas effacer les données quand l'espace manque.
export async function demanderStockagePersistant() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch (e) {
    /* sans importance : le stockage reste utilisable */
  }
  return false;
}
