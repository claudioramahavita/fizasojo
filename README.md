# FIZASOJO

Application de gestion de l'association familiale **Fikambanan'i Zafin'i Soga sy Joro** : membres, cotisations, activités, aides, caisses, arbre familial et rapports. Elle s'installe sur téléphone et sur ordinateur, et fonctionne sans connexion.

Adresse : https://claudioramahavita.github.io/fizasojo/

## Où sont les données ?

Aucune donnée de l'association n'est enregistrée ici. Elles restent sur les appareils de l'association, et sur son Google Drive si la synchronisation est activée. L'application s'ouvre la première fois sur un exemple avec des personnes et des montants fictifs.

## Langues

L'application s'ouvre en malgache. Sur chaque appareil, on peut passer au français et revenir au malgache : bouton FR / MG, page Fandrindrana (Paramètres) ou écran de connexion. Les données enregistrées ne dépendent pas de la langue : deux personnes peuvent travailler ensemble, chacune dans la sienne.

Le français est écrit dans le code. Le malgache est dans `assets/mg.js`, un texte par ligne : à gauche le français, à droite le malgache. Pour corriger un mot, changer seulement la partie de droite et garder les repères `{0}`, `{1}`… Un texte sans traduction s'affiche en français.

## Mettre à jour l'application

1. Modifier les fichiers.
2. Augmenter le numéro `V` dans `sw.js` et tous les `?v=` de `index.html` (le même numéro partout). Sans cela, les téléphones gardent l'ancienne version.
3. Envoyer sur la branche `main` : l'adresse est mise à jour en quelques minutes. Les téléphones prennent la nouvelle version à la deuxième ouverture avec internet.
