# FIZASOJO

Application de gestion de l'association familiale **Fikambanan'i Zafin'i Soga sy Joro** : membres, cotisations, activités, aides, caisses, arbre familial et rapports. Elle s'installe sur téléphone et sur ordinateur, et fonctionne sans connexion.

Adresse : https://claudioramahavita.github.io/fizasojo/

## Où sont les données ?

Aucune donnée de l'association n'est enregistrée ici. Elles restent sur les appareils de l'association, et sur son Google Drive si la synchronisation est activée.

## Page publique

Toute personne qui ouvre l'adresse voit la page d'accueil : la présentation de l'association, et rien d'autre tant que l'administrateur n'a rien ouvert. Dans l'application, « Pejy ho an'ny daholobe » (Page publique) ouvre ou ferme chaque rubrique : chiffres, rendez-vous, activités, finances en bref, arbre familial, rapport complet.

- **Sur l'appareil de l'association**, un visiteur voit les rubriques ouvertes, sans code.
- **À distance**, il voit seulement la présentation, tant que l'administrateur n'a pas mis la page en ligne avec Google Drive. L'application tient alors à jour un petit fichier public (lecture seule) dans le Drive de l'association. Son identifiant est à inscrire une fois dans `assets/site.js` (`publicFile`). Couper la page vide ce fichier et retire l'accès.
- La liste de ce qui peut sortir est fermée : `pubData()` dans `assets/public.js`. Téléphones, notes, dates de naissance des vivants, comptes et noms de ceux qui n'ont pas payé n'y sont jamais. Le nom des enfants est caché au départ.
- `assets/site.js` contient la présentation et le contact communs à tous les visiteurs. Ce fichier est public.

## Qui peut modifier ?

Un visiteur consulte seulement : il n'a accès ni au stockage, ni aux sauvegardes, ni à Google Drive, ni aux réglages.

- **Appareil neuf** : « Mpikambana » (Espace membres) demande le **code de gestion**, une seule fois. `assets/site.js` n'en garde que l'empreinte. Pour le changer : `node outils/nouveau-code.js`, noter le code affiché, puis publier comme une mise à jour.
- **Appareil déjà préparé** : chaque personne entre avec son code PIN, et chaque action vérifie ses droits (`GUARDS` dans `assets/security.js`). Une nouvelle action qui modifie des données doit être ajoutée à cette liste.

## Langues

L'application s'ouvre en malgache. Sur chaque appareil, on peut passer au français et revenir au malgache : bouton FR / MG, page Fandrindrana (Paramètres) ou écran de connexion. Les données enregistrées ne dépendent pas de la langue : deux personnes peuvent travailler ensemble, chacune dans la sienne.

Le français est écrit dans le code. Le malgache est dans `assets/mg.js`, un texte par ligne : à gauche le français, à droite le malgache. Pour corriger un mot, changer seulement la partie de droite et garder les repères `{0}`, `{1}`… Un texte sans traduction s'affiche en français.

## Mettre à jour l'application

1. Modifier les fichiers.
2. Augmenter le numéro `V` dans `sw.js` et tous les `?v=` de `index.html` (le même numéro partout). Sans cela, les téléphones gardent l'ancienne version.
3. Envoyer sur la branche `main` : l'adresse est mise à jour en quelques minutes. Les téléphones prennent la nouvelle version à la deuxième ouverture avec internet.
