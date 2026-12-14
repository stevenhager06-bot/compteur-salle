# Compteur de salle — FlexiVision Pro

Application de **Prosess-Concept Sàrl**. L'écran tactile FlexiVision Pro (32 pouces, Android) est posé face à la porte d'une salle de jeu. Sa caméra frontale compte les entrées et les sorties. L'écran affiche un message de bienvenue et l'avis de surveillance vidéo. Un rapport par jour et par heure se donne au client.

- **Aucune image n'est enregistrée ni envoyée.** Le calcul se fait sur l'écran. Seuls l'heure et le sens de chaque passage sont gardés.
- **Sans internet.** L'application Android contient tout ce qu'il lui faut.

## Où se trouve quoi

| Quoi | Où |
|---|---|
| Le code, ce mode d'emploi, les décisions | ce dépôt GitHub **public** : `stevenhager06-bot/compteur-salle` |
| La page web | https://stevenhager06-bot.github.io/compteur-salle/ |
| Les décisions de Steven (datées) | [`docs/decisions.md`](docs/decisions.md) |
| Les questions en attente | [`docs/questions-ouvertes.md`](docs/questions-ouvertes.md) |
| Le fichier à installer (APK) | lien fixe, toujours la dernière version : https://github.com/stevenhager06-bot/compteur-salle/releases/latest/download/compteur-salle.apk |
| Les comptages | sur l'écran seulement, jusqu'à l'export |
| Les rapports donnés au client | le dossier du client, dans le Drive Prosess OS |

## Installer sur l'écran (une fois)

1. Sur l'écran, ouvrez le lien fixe de l'APK (tableau ci-dessus) dans Chrome. Sans internet : copiez le fichier sur une clé USB formatée en ExFAT ou FAT32.
2. Sur l'écran, ouvrez le fichier avec le gestionnaire de fichiers.
3. Si Android le demande, autorisez « Installer des applications inconnues » pour cette source.
4. Touchez **Installer**, puis **Ouvrir**.
5. Autorisez la **caméra**.
6. Les réglages s'ouvrent seuls au premier lancement. Faites le réglage ci-dessous.

Pour que l'application démarre seule à l'allumage : beaucoup d'écrans d'affichage Android ont un réglage « application au démarrage » (Paramètres › Démarrage, ou Paramètres › Affichage dynamique). Choisissez **Compteur de salle**.

## Régler (à chaque nouvelle salle)

1. Posez l'écran face à la porte. La caméra doit voir la porte et le sol devant la porte.
2. Dans **Caméra et ligne de comptage**, glissez les deux points ronds. Placez la ligne **au sol, juste devant la porte**, d'un montant à l'autre.
3. Vérifiez que la **zone verte** est du côté de la salle. Sinon, touchez **Inverser le côté salle**.
4. Passez la porte une fois dans chaque sens. Vérifiez que **Aujourd'hui** compte 1 entrée et 1 sortie.
5. Écrivez le **message** et l'**avis de surveillance**. Remplissez **Responsable et contact** (nom de l'exploitant de la salle et moyen de le joindre).
6. Choisissez un **code** de 4 à 8 chiffres pour protéger les réglages.
7. Touchez **Retour à l'affichage**.

## Utiliser

- **Ouvrir les réglages** : appui long de 3 secondes dans le coin en haut à droite de l'écran (un carré d'environ 5 cm), puis le code. Gardez le doigt immobile.
- **Point en haut à gauche** : vert = le comptage tourne ; orange = démarrage ; rouge clignotant = problème (ouvrez les réglages pour lire le message).
- **Présence** : entrées moins sorties. Elle revient à 0 chaque jour à l'heure choisie (4 h par défaut), ou avec le bouton **Remettre la présence à 0**.

## Donner le rapport au client

1. Ouvrez les réglages.
2. Dans **Rapport pour le client**, choisissez les dates **Du** et **Au**.
3. Touchez **Envoyer, par jour** ou **Envoyer, par heure**. Choisissez Gmail, Drive ou une autre application.
4. Le fichier CSV s'ouvre dans Excel. Colonnes : date, heure, entrées, sorties, présence maximale (et l'heure la plus fréquentée dans le fichier par jour).

« Enregistrer » met le fichier dans **Téléchargements › Compteur de salle** sur l'écran.

## Si la caméra est refusée

Message de Chrome « Ce site ne peut pas demander votre autorisation » (constaté sur le FlexiVision Pro le 14.12.2026) : une application dessine par-dessus l'écran (souvent la barre flottante de l'écran). Android bloque alors la demande d'autorisation.

1. Touchez **Annuler**.
2. Touchez l'icône à gauche de l'adresse, puis **Autorisations** (ou **Paramètres du site**).
3. Mettez **Appareil photo** sur **Autoriser**, puis rechargez la page.
4. Si Chrome n'a pas lui-même le droit à la caméra : Paramètres Android › Applications › Chrome › Autorisations › Appareil photo › **Autoriser**.

L'application Android (APK) est moins exposée : Android masque les superpositions pendant sa propre demande d'autorisation. Si elle est quand même bloquée : Paramètres Android › Applications › Compteur de salle › Autorisations › Appareil photo › **Autoriser**.

## Limites à connaître

- Le comptage est une **estimation**. Deux personnes collées l'une à l'autre peuvent compter pour une. Une personne cachée par une autre peut ne pas compter.
- La caméra doit voir la ligne en entier. Évitez le contre-jour (fenêtre derrière la porte).
- Si l'application est désinstallée, les comptages de l'écran sont perdus. Exportez avant.

## Page web (même application, dans un navigateur)

Adresse : **https://stevenhager06-bot.github.io/compteur-salle/**. C'est la même application que l'APK, dans Chrome, sur tout appareil avec une caméra (tablette, ordinateur, téléphone).

1. Ouvrez l'adresse dans Chrome.
2. Autorisez la caméra.
3. Menu ⋮ › **Ajouter à l'écran d'accueil** : elle s'ouvre ensuite en plein écran, même sans internet.

Les comptages restent dans ce navigateur, sur cet appareil. Ils ne passent jamais par internet.

## Faire modifier l'application

Demandez à Claude, dans n'importe quelle conversation : « modifie le compteur de salle (dépôt stevenhager06-bot/compteur-salle) pour … ». Claude lit [`CLAUDE.md`](CLAUDE.md), change le code, teste, et publie une nouvelle version. Installez ensuite le nouvel APK par-dessus l'ancien : les comptages sont gardés.
