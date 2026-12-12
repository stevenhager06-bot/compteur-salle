// Calcul des chiffres du rapport à partir des passages enregistrés.
//
// Module pur : aucune dépendance au navigateur. Il est testé par tests/rapport.test.js.
//
// Un passage : { t: horodatage en ms, sens: 'entree' | 'sortie' | 'remise' }.
// « remise » = remise à zéro manuelle de la présence (bouton dans les réglages).
// Les heures et les jours sont ceux de l'appareil (heure locale).
//
// La présence = entrées − sorties depuis la dernière remise à zéro, jamais sous 0.
// Elle revient à 0 chaque jour à « heureRemiseAZero » et à chaque « remise ».

const deux = (n) => String(n).padStart(2, '0');

export function cleJour(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
}

export function cleHeure(t) {
  return `${cleJour(t)} ${deux(new Date(t).getHours())}`;
}

// Début (ms) de la période de présence qui contient t.
export function debutPeriode(t, heureRemiseAZero) {
  const d = new Date(t);
  const debut = new Date(d.getFullYear(), d.getMonth(), d.getDate(), heureRemiseAZero, 0, 0, 0);
  if (debut.getTime() > t) debut.setDate(debut.getDate() - 1);
  return debut.getTime();
}

// Rejoue les passages dans l'ordre. Renvoie, pour chacun, la présence juste après.
export function chronologie(passages, heureRemiseAZero) {
  const tries = [...passages].sort((p, q) => p.t - q.t);
  let presence = 0;
  let periode = null;
  return tries.map((p) => {
    const debut = debutPeriode(p.t, heureRemiseAZero);
    if (periode !== debut) {
      periode = debut;
      presence = 0;
    }
    if (p.sens === 'entree') presence += 1;
    else if (p.sens === 'sortie') presence = Math.max(0, presence - 1);
    else if (p.sens === 'remise') presence = 0;
    return { ...p, presence };
  });
}

export function presenceActuelle(passages, heureRemiseAZero, maintenant = Date.now()) {
  const debut = debutPeriode(maintenant, heureRemiseAZero);
  const recents = passages.filter((p) => p.t >= debut && p.t <= maintenant);
  const suite = chronologie(recents, heureRemiseAZero);
  return suite.length ? suite[suite.length - 1].presence : 0;
}

export function totaux(passages, depuis, jusqua) {
  let entrees = 0;
  let sorties = 0;
  for (const p of passages) {
    if (p.t < depuis || p.t > jusqua) continue;
    if (p.sens === 'entree') entrees += 1;
    else if (p.sens === 'sortie') sorties += 1;
  }
  return { entrees, sorties };
}

// Présence juste avant l'instant t (suite = résultat de chronologie, trié).
function presenceAvant(suite, t, heureRemiseAZero) {
  const debut = debutPeriode(t, heureRemiseAZero);
  let presence = 0;
  for (const p of suite) {
    if (p.t >= t) break;
    if (p.t >= debut) presence = p.presence;
  }
  return presence;
}

// Une ligne par heure, de la première à la dernière heure avec un passage, pour chaque jour.
// Les heures sans passage entre les deux sont listées avec 0 passage ; la présence continue.
// « presenceMax » = le plus grand nombre de personnes présentes en même temps pendant l'heure.
export function parHeure(passages, heureRemiseAZero) {
  const suite = chronologie(passages, heureRemiseAZero);
  const jours = new Map();
  for (const p of suite) {
    const jour = cleJour(p.t);
    if (!jours.has(jour)) jours.set(jour, []);
    jours.get(jour).push(p);
  }
  const resultat = [];
  for (const [jour, evenements] of jours) {
    const premiere = new Date(evenements[0].t).getHours();
    const derniere = new Date(evenements[evenements.length - 1].t).getHours();
    for (let h = premiere; h <= derniere; h += 1) {
      const debut = new Date(evenements[0].t);
      debut.setHours(h, 0, 0, 0);
      const dansLHeure = evenements.filter((p) => new Date(p.t).getHours() === h);
      let presenceMax = presenceAvant(suite, debut.getTime(), heureRemiseAZero);
      let entrees = 0;
      let sorties = 0;
      for (const p of dansLHeure) {
        if (p.sens === 'entree') entrees += 1;
        if (p.sens === 'sortie') sorties += 1;
        presenceMax = Math.max(presenceMax, p.presence);
      }
      resultat.push({ jour, heure: deux(h), entrees, sorties, presenceMax });
    }
  }
  return resultat;
}

export function parJour(passages, heureRemiseAZero) {
  const heures = parHeure(passages, heureRemiseAZero);
  const jours = new Map();
  for (const h of heures) {
    if (!jours.has(h.jour)) jours.set(h.jour, { jour: h.jour, entrees: 0, sorties: 0, presenceMax: 0, heurePleine: '', entreesHeurePleine: -1 });
    const j = jours.get(h.jour);
    j.entrees += h.entrees;
    j.sorties += h.sorties;
    j.presenceMax = Math.max(j.presenceMax, h.presenceMax);
    if (h.entrees > j.entreesHeurePleine) {
      j.entreesHeurePleine = h.entrees;
      j.heurePleine = `${h.heure}h`;
    }
  }
  return [...jours.values()].map(({ entreesHeurePleine, ...j }) => j);
}

// Fichiers CSV pour Excel (séparateur « ; », encodage UTF-8 avec BOM).
const BOM = '﻿';

function csv(enTetes, lignes) {
  const echapper = (v) => {
    const s = String(v ?? '');
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return BOM + [enTetes, ...lignes].map((l) => l.map(echapper).join(';')).join('\r\n') + '\r\n';
}

export function csvParHeure(passages, heureRemiseAZero) {
  return csv(
    ['Date', 'Heure', 'Entrées', 'Sorties', 'Présence max'],
    parHeure(passages, heureRemiseAZero).map((h) => [h.jour, `${h.heure}h`, h.entrees, h.sorties, h.presenceMax]),
  );
}

export function csvParJour(passages, heureRemiseAZero) {
  return csv(
    ['Date', 'Entrées', 'Sorties', 'Présence max', 'Heure la plus fréquentée'],
    parJour(passages, heureRemiseAZero).map((j) => [j.jour, j.entrees, j.sorties, j.presenceMax, j.heurePleine]),
  );
}
