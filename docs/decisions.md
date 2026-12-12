# Décisions de Steven — compteur de salle

Source unique des décisions de ce projet. Une décision nouvelle s'ajoute ici, datée, avec ses mots.

| Date | Décision |
|---|---|
| 22.11.2026 | Une application sur l'écran tactile FlexiVision Pro (32 pouces) compte avec la caméra frontale les personnes qui entrent et sortent d'une salle de jeu, pour rendre au client un compte rendu de l'affluence. |
| 22.11.2026 | L'écran affiche un message modifiable (ex. « Bienvenue dans la salle de jeu ») et l'avis que la salle est sous surveillance vidéo. Les données s'extraient facilement par jour et par heure. |
| 22.11.2026 | L'écran est placé face à la seule porte de la salle. |
| 23.11.2026 | Le code vit dans un dépôt GitHub privé. Pas d'hébergement pour l'instant. |
| 23.11.2026 | L'écran FlexiVision Pro est un appareil Android. |
| 12.12.2026 | L'application appartient à **Prosess** : dépôt `stevenhager06-bot/compteur-salle`, rapports dans le Drive Prosess OS. |
| 12.12.2026 | L'application existe sous **deux formes** : application Android (APK, hors ligne) **et** page web publiée. |
| 12.12.2026 | (QCM) Le dépôt devient **public**, pour publier la page web gratuitement sur GitHub Pages. Remplace « dépôt privé » du 23.11.2026. |

## Choix techniques faits par Claude (12.12.2026)

Ces choix ne sont pas des décisions de Steven. Ils se changent sans lui demander, si une meilleure solution apparaît.

- Détection des personnes : MediaPipe Tasks Vision (Google, Apache 2.0), modèle EfficientDet-Lite0, sur l'appareil.
- Comptage : une ligne au sol devant la porte ; le point suivi est le bas du cadre de la personne (les pieds).
- Une seule base de code (`www/`) pour l'application Android et la page web. L'application Android est une enveloppe (WebView) autour de `www/`.
- Les comptages restent sur l'appareil (IndexedDB) ; l'export CSV est le seul chemin de sortie.
- La clé de signature de l'APK vit dans les secrets GitHub du dépôt et dans le gestionnaire de mots de passe de Steven, jamais dans le code.
