# FIZASOJO

Application de gestion de l'association familiale **Fikambanan'i Zafin'i Soga sy Joro** : membres, cotisations, activités, aides, caisses, actualités, arbre familial et rapports. Elle s'installe sur téléphone et sur ordinateur, et fonctionne sans connexion.

Adresse : https://claudioramahavita.github.io/fizasojo/

## Où sont les données ?

Aucune donnée de l'association n'est enregistrée ici. Elles restent sur les appareils de l'association, et sur son Google Drive si la synchronisation est activée.

## Page publique

Toute personne qui ouvre l'adresse voit la page d'accueil : la présentation de l'association, et rien d'autre tant que l'administrateur n'a rien ouvert. Dans l'application, « Pejy ho an'ny daholobe » (Page publique) ouvre ou ferme chaque rubrique : actualités et arbre familial (ceux de la famille, ceux de tout le monde), chiffres, rendez-vous, activités, finances en bref, rapport complet.

- **Sur l'appareil de l'association**, un visiteur voit les rubriques ouvertes, sans code.
- **À distance**, il voit seulement la présentation, tant que l'administrateur n'a pas mis la page en ligne avec Google Drive. L'application tient alors à jour un petit fichier public (lecture seule) dans le Drive de l'association. Son identifiant est à inscrire une fois dans `assets/site.js` (`publicFile`). Couper la page vide ce fichier et retire l'accès.
- La liste de ce qui peut sortir est fermée : `pubData()` dans `assets/public.js`. Téléphones, notes, dates de naissance des vivants, comptes, commentaires et noms de ceux qui ont répondu ou qui n'ont pas payé n'y sont jamais. Sans code, l'arbre montre au départ seulement les personnes disparues.
- `assets/site.js` contient la présentation et le contact communs à tous les visiteurs. Ce fichier est public.

### Code famille

L'arbre familial des membres et les actualités de la famille s'ouvrent avec un code que l'application crée : l'administrateur le trouve, l'envoie ou le change dans « Pejy ho an'ny daholobe ». Le public voit seulement une carte « Réservé à la famille ».

- **Sur l'appareil de l'association** : l'espace de la famille se referme quand on quitte la page ou après un moment sans activité.
- **À distance** : ces rubriques partent dans le fichier public, mais chiffrées (AES-256, clé tirée du code par PBKDF2). Le téléphone du membre garde la clé, jamais le code ni les noms en clair, et les ouvre même sans connexion.
- **Changer le code** ferme cet espace chez tout le monde à la prochaine connexion. Ce qui a déjà été vu, recopié ou capturé ne peut pas être repris.
- Le code est dans les données privées de l'association (et donc dans les sauvegardes), jamais dans le journal, ni dans ce dépôt. Il ouvre seulement ces rubriques : ni l'argent, ni la gestion.

## Qui peut modifier ?

Un visiteur consulte seulement : il n'a accès ni au stockage, ni aux sauvegardes, ni à Google Drive, ni aux réglages.

- **Appareil neuf** : « Mpikambana » (Espace membres) demande le **code de gestion**, une seule fois. `assets/site.js` n'en garde que l'empreinte. Pour le changer : `node outils/nouveau-code.js`, noter le code affiché, puis publier comme une mise à jour.
- **Appareil déjà préparé** : chaque personne entre avec son code PIN, et chaque action vérifie ses droits (`GUARDS` dans `assets/security.js`). Une nouvelle action qui modifie des données doit être ajoutée à cette liste.

## Dettes et prêts

La page « Trosa sy fampindramana » (Dettes et prêts) suit ce que l'association doit (emprunt, aide promise, facture à payer plus tard) et ce qu'on doit lui rendre (prêt accordé).

- Chaque fiche est dans `S.debts` ; l'argent reçu ou rendu est une opération ordinaire, avec sa pièce numérotée, liée à la fiche par `debt`. Le reste à payer est toujours recalculé à partir des opérations.
- Un emprunt n'est pas une recette, un prêt accordé n'est pas une dépense : leurs natures sont à part (`LOAN_IN`, `LOAN_OUT`, `LENT_OUT`, `LENT_IN` dans `assets/core.js`), jamais dans `CATS`. Les rapports les montrent sur des lignes séparées.
- Quand quelqu'un paie à la place de l'association, deux opérations liées sont créées avec `direct` : aucune caisse ne bouge, la dépense et la dette sont notées.
- Les mandataires du compte (présents ou absents) servent seulement à prévenir qu'un retrait n'est pas possible : l'application ne bloque rien.

## Actualités

La page « Vaovao » (Actualités) réunit les nouvelles, les événements, les moments partagés, les discours, les vidéos et les avis demandés aux membres (`assets/actu.js`).

- **Données** : une publication est dans `S.posts` ; réactions, votes et commentaires sont dans `S.echos`. Le numéro d'une réponse contient la publication et la personne : une même personne ne compte qu'une fois, même si deux appareils l'ont notée.
- **Qui voit** (`see`) : la famille (`famille`, avec le code), tout le monde (`tous`) ou le bureau (`bureau`, dans l'application seulement). Rien ne sort tant que la rubrique est fermée dans « Pejy ho an'ny daholobe ».
- **Réponses des membres** : le message envoyé à la famille contient un lien vers `valio.html#v=…`. Le membre l'ouvre sans compte, réagit, vote ou écrit, et sa réponse repart dans un message avec un lien `#r=`. Elle n'entre dans les données que si la personne qui gère l'accepte dans « Valiny voaray » (Réponses reçues).
- **`valio.html`** (« répondez ») : une page à part, en un seul petit fichier (6 Ko), pour s'ouvrir vite avec un réseau faible. Ses textes, dans les deux langues, sont dans la page. Elle suit le même format que `invite`, `openReact` et `reSend` dans `assets/actu.js` : les deux changent ensemble. Sur un appareil qui a les données, elle ouvre l'application.
- **Texte écrit par une personne** : jamais traduit, toujours affiché comme du texte simple. Un nom reçu passe par `given()`. Seul l'exemple est traduit (`inDemo()`).
- **Photos et vidéos** (`assets/media.js`) : gardées sur l'appareil (IndexedDB), à côté des données. Une photo est réduite, ce qui retire aussi le lieu de la prise de vue. Les photos partent dans la sauvegarde et sur Google Drive quand il est relié ; une vidéo reste sur son appareil, ou se donne par un lien (YouTube, Facebook…).

## Paiement complet, comptage et réunions

- **Un membre paie** (`assets/caisse.js`) : une somme est partagée entre tout ce que la personne doit. Chaque part reste une opération à part, avec son numéro ; `grp` les relie pour le reçu complet.
- **Comptage** (`S.counts`) : l'argent compté est comparé au solde de l'application ce jour-là. Un écart se ferme quand il est expliqué, ajusté par une opération « Écart de caisse », ou quand la saisie fautive est corrigée.
- **Réunions** (`assets/reunion.js`, `S.events`) : ordre du jour, présents et excusés, décisions, compte rendu. Une amende d'absence est une collecte ordinaire demandée aux absents.
- **Annuler une suppression** : toute suppression passe par `withUndo()`, qui remet les fiches comme avant pendant dix secondes. Le journal garde les deux lignes.
- **Taille du texte** : chaque taille est écrite `calc(Npx*var(--fs))`, ou `--fb` pour les grands titres et les montants.

## Page du membre, messages Mobile Money et bulletin

- **`kaonty.html`** (« compte ») : une page à part, en un seul petit fichier, qui s'ouvre sans compte. `#k=` montre la situation d'un membre (ce qui reste à payer, ses mois, ses derniers paiements, où payer) ; `#b=` montre le bulletin du mois. Tout est dans le lien, après le `#` : rien ne passe par un serveur, et la page ne change pas d'elle-même. Ses textes, dans les deux langues, sont dans la page. Elle suit le format de `pageData` et `buData` (`assets/membre.js`) : les deux changent ensemble.
- **« J'ai payé »** : le membre prépare un message avec un lien `#p=`. Rien n'entre dans les données : la personne qui gère l'ouvre, vérifie que l'argent est arrivé, puis encaisse.
- **Lire un message** (`smsRead`) : reconnaît la somme, les frais, la personne, la date et la référence d'un message MVola, Orange Money ou Airtel Money, en français, en malgache ou en anglais. La référence (`note: 'Réf. …'`) évite de noter deux fois le même paiement (`txOfRef`).
- **Tournée des rappels** (`openTour`) : un message par personne, avec le lien vers sa page. La date du dernier rappel est gardée dans `rem`.
- **Partager vers l'application** : sur Android, un message, une photo ou une sauvegarde partagé depuis une autre application arrive par `share_target` (`manifest.webmanifest`, `shared` dans `sw.js`, `shareIn` dans `assets/membre.js`). Le contenu ne quitte pas l'appareil.

## Preuves, contrôle et clôture

- **Preuves** (`assets/preuve.js`) : une opération peut garder jusqu'à quatre photos (`t.pics`) et la signature au doigt de la personne payée (`t.sig`, un tracé de moins de 1 000 caractères). Une signature dit la somme signée : si le montant change ensuite, la pièce le signale. Les photos sont rangées avec celles des actualités, dans la mémoire des photos de l'appareil, et partent dans le fichier de sauvegarde.
- **Rapport de contrôle** (`Rep.controle`) : chaque sortie et sa preuve, les opérations changées ou supprimées après coup, les comptages, et l'état du journal.
- **Clôture** (`S.settings.shut`) : ce qui est daté d'avant la clôture ne peut plus être changé. `shutFix()` le remet comme avant à chaque enregistrement, quel que soit l'écran utilisé. On peut encore ajouter une preuve, pas en retirer. Si une réunion de deux appareils change un solde clos, l'application le dit (`shutDrift`).

## Plusieurs fenêtres et plusieurs appareils

**Sans Google** (`assets/reunir.js`) : un fichier de sauvegarde venu d'un autre appareil de l'association est réuni avec les saisies d'ici, au lieu de les remplacer. Chaque fichier porte le nom de sa version (`meta.ver`, `meta.seen`) et l'appareil garde une copie des versions envoyées (`base:…`, dans la mémoire des photos) : on sait ainsi ce que chacun a changé. Sans version commune, le journal des actions dit ce qui a été supprimé et quelle modification est la plus récente. Le résultat ne dépend pas de l'appareil qui réunit.

**Avec Google Drive, ou deux fenêtres.** Deux fenêtres ouvertes sur le même appareil, ou deux appareils reliés au même Drive, ne s'écrasent jamais : leurs saisies sont réunies (`mergeData` dans `assets/sync.js`). Sur l'appareil, les données sont rangées sous une forme plus petite (`toText`, `fromText`) ; les fichiers de sauvegarde gardent la forme complète.

## Langues

L'application s'ouvre en malgache. Sur chaque appareil, on peut passer au français et revenir au malgache : bouton FR / MG, page Fandrindrana (Paramètres) ou écran de connexion. Les données enregistrées ne dépendent pas de la langue : deux personnes peuvent travailler ensemble, chacune dans la sienne.

Le français est écrit dans le code. Le malgache est dans `assets/mg.js`, un texte par ligne : à gauche le français, à droite le malgache. Pour corriger un mot, changer seulement la partie de droite et garder les repères `{0}`, `{1}`… Un texte sans traduction s'affiche en français.

## Mettre à jour l'application

1. Modifier les fichiers. Un nouveau fichier s'ajoute à la fois dans `index.html` et dans la liste `FILES` de `sw.js`.
2. Augmenter le numéro `V` dans `sw.js` et tous les `?v=` de `index.html` (le même numéro partout). Sans cela, les téléphones gardent l'ancienne version.
3. Envoyer sur la branche `main` : l'adresse est mise à jour en quelques minutes. Les téléphones prennent la nouvelle version à la deuxième ouverture avec internet.
