# Compteur de salle — instructions pour Claude

Application de Prosess-Concept Sàrl. Écran tactile FlexiVision Pro (Android), face à la porte d'une salle de jeu : la caméra compte les entrées et les sorties ; l'écran affiche un message et l'avis de surveillance vidéo ; un rapport CSV par jour et par heure se donne au client. Mode d'emploi pour Steven : `README.md`. Décisions : `docs/decisions.md`.

Écrire en français, en phrases courtes. Le nom s'écrit **Prosess** (jamais « Process »).

## Carte du code

| Fichier | Rôle |
|---|---|
| `www/version.txt` | **la** version (ex. 1.2.0). Lue par la page et par Android (versionCode = 10200). |
| `www/js/config.js` | **les** réglages par défaut et les constantes (détection, suivi, appui long). |
| `www/js/suivi.js` | suivi des personnes et comptage des passages de la ligne. Pur, testé. |
| `www/js/rapport.js` | présence, totaux, rapport par heure et par jour, CSV. Pur, testé. |
| `www/js/stockage.js` | IndexedDB : `passages` ({t, sens}) et `reglages`. |
| `www/js/detecteur.js` | MediaPipe ObjectDetector (personnes seulement), GPU puis CPU. |
| `www/js/plateforme.js` | enregistrer / partager un fichier : pont Android ou navigateur. |
| `www/js/main.js` | caméra, boucle de détection, affichage, réglages, export. |
| `www/vendor/` | MediaPipe + modèle. **Pas dans git** : `bash scripts/preparer-vendor.sh` (versions et empreintes figées dans le script). |
| `android/` | enveloppe WebView : page servie en `https://appassets.androidplatform.net`, caméra, plein écran, pont `window.CompteurAndroid` (enregistrer, partager). |
| `.github/workflows/construire.yml` | tests, APK signé, Release GitHub, page web sur GitHub Pages. |

## Règles

0. **Le dépôt est public** (décision du 12.12.2026). Rien de secret ni de personnel n'y entre : pas de clé, pas de mot de passe, pas de nom de client, pas de donnée de comptage réelle. La clé de signature vit dans les secrets GitHub.
1. **Vie privée.** Aucune image ne quitte la mémoire de l'appareil : pas d'enregistrement, pas d'envoi, pas d'appel réseau depuis l'application. Seuls `{t, sens}` sont stockés. Une modification qui changerait cela se décide avec Steven.
2. **Une information = un seul endroit.** Version : `www/version.txt`. Réglages par défaut et constantes : `www/js/config.js`. Décisions : `docs/decisions.md`. Ailleurs, on renvoie, on ne recopie pas.
3. **Une logique de comptage ou de rapport changée = un test changé** dans `tests/`.
4. **Une question pour Steven se pose en QCM.** Sans réponse, elle va dans `docs/questions-ouvertes.md` avec ses options.

## Tester

```bash
TZ=Europe/Zurich npm test            # logique de comptage et de rapport
bash scripts/preparer-vendor.sh      # une fois, avant la page ou l'APK
bash scripts/essai-bout-en-bout.sh   # Chrome sans écran + fausse caméra (une personne entre et sort)
```

L'essai de bout en bout demande Chrome, Python (Pillow) et ffmpeg. Il vérifie le vrai chemin : caméra → MediaPipe → suivi → IndexedDB → export CSV.

## Livrer une nouvelle version

1. Monter la version dans `www/version.txt` (correctif : 1.0.1 ; fonction : 1.1.0).
2. `npm test` doit passer.
3. Commit et push sur `main`. La CI construit l'APK signé, le publie dans la Release `v<version>`, et met à jour la page web.
4. Ne jamais changer l'`applicationId` ni la clé de signature : sinon l'APK ne s'installe plus par-dessus l'ancien et les comptages de l'écran sont perdus.

Construire l'APK à la main : `cd android && ./gradlew assembleRelease` (variables `COMPTEUR_KEYSTORE` et `COMPTEUR_KEYSTORE_MDP` ; sans elles, APK d'essai signé avec la clé de débogage, à ne pas installer sur l'écran du client).

## Non testé à ce jour

L'APK n'a pas encore tourné sur le vrai FlexiVision Pro (pas d'émulateur dans la session de Claude). Le premier essai réel est à noter dans `docs/decisions.md` avec ce qui a été constaté (vitesse, justesse du comptage).
