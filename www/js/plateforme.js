// Ce qui change entre l'application Android et la page web : enregistrer et envoyer un fichier.
// Dans l'application Android, l'enveloppe fournit l'objet window.CompteurAndroid
// (android/app/src/main/java/ch/prosess/compteursalle/MainActivity.java).

export function estAndroid() {
  return typeof window.CompteurAndroid !== 'undefined';
}

// Enregistre le fichier. Renvoie un message pour l'utilisateur.
export async function enregistrerFichier(nom, texte) {
  if (estAndroid()) return window.CompteurAndroid.enregistrer(nom, texte);
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(new Blob([texte], { type: 'text/csv;charset=utf-8' }));
  lien.download = nom;
  document.body.appendChild(lien);
  lien.click();
  setTimeout(() => {
    URL.revokeObjectURL(lien.href);
    lien.remove();
  }, 1000);
  return `Fichier « ${nom} » téléchargé.`;
}

// Ouvre le menu de partage (email, Drive, WhatsApp…). Sans partage possible : enregistre.
export async function partagerFichier(nom, texte) {
  if (estAndroid()) {
    window.CompteurAndroid.partager(nom, texte);
    return 'Choisissez où envoyer le fichier.';
  }
  const fichier = new File([texte], nom, { type: 'text/csv' });
  if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
    await navigator.share({ files: [fichier], title: nom });
    return 'Fichier envoyé.';
  }
  return enregistrerFichier(nom, texte);
}

// Garde l'écran allumé (page web). L'application Android le fait elle-même.
export async function garderEcranAllume() {
  if (estAndroid() || !('wakeLock' in navigator)) return;
  const demander = async () => {
    try {
      await navigator.wakeLock.request('screen');
    } catch (e) {
      /* refusé par le navigateur : l'écran peut s'éteindre selon ses réglages */
    }
  };
  await demander();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') demander();
  });
}
