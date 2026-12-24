# FIZASOJO

Application de gestion de l'association familiale **Fikambanan'i Zafin'i Soga sy Joro** : membres, cotisations, activités, aides, caisses, actualités, arbre familial et rapports. Elle s'installe sur téléphone et sur ordinateur, et fonctionne sans connexion.

Adresse : https://claudioramahavita.github.io/fizasojo/

## Où sont les données ?

Aucune donnée de l'association n'est enregistrée ici. Elles restent sur les appareils de l'association, et sur son Google Drive si la synchronisation est activée.

## Page publique

Toute personne qui ouvre l'adresse voit la page d'accueil : la présentation de l'association, et rien d'autre tant que l'administrateur n'a rien ouvert. Dans l'application, « Pejy ho an'ny daholobe » (Page publique) ouvre ou ferme chaque rubrique : actualités et arbre familial (ceux de la famille, ceux de tout le monde), chiffres, rendez-vous, activités, projets, finances en bref, rapport complet.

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

## Projets, prévisions et assemblée générale

- **Projets** (`assets/projets.js`) : `S.goals` garde chaque projet (somme, date), `S.puts` l'argent mis de côté ou repris. Mettre de côté ne change aucune caisse : la somme est seulement retirée de « l'argent libre » (caisses, moins les dettes, moins ce qui est mis de côté). Une activité (`c.goal`) ou une dépense (`t.goal`) peut être liée à un projet.
- **Prévisions** (`forecast`) : douze mois, à partir de ce qui est déjà su (cotisations à venir selon la part vraiment payée, activités ouvertes, projets datés, dettes et prêts), puis de la moyenne des douze derniers mois pour le reste. C'est une estimation. « Et si… » essaie une idée sans rien enregistrer.
- **Assemblée générale** (`assets/assemblee.js`) : une page pour avant, pendant et après. Les votes sont rangés avec le rendez-vous (`e.votes`). Le bilan à l'écran (`deckList`) et le bilan à imprimer (`Rep.annuel`) sont faits à partir des mêmes chiffres (`yearData`).
- Rien de tout cela n'est public, sauf la rubrique « Projets » si l'administrateur l'ouvre : nom, somme, date et avancement seulement.

## Parenté, photos, cartes et recherche

- **Lien de parenté** (`assets/liens.js`) : le chemin le plus court par les parents, les enfants et les mariages, dit en mots dans la langue choisie. Les mots malgaches changent selon que l'on parle d'un homme ou d'une femme : sans le sexe sur les fiches, l'application emploie un mot neutre.
- **Photo d'une personne** (`assets/portraits.js`) : réduite sur l'appareil, puis gardée comme les autres photos. Elle n'est jamais sur la page publique, ni dans l'arbre ouvert avec le code famille.
- **Cartes de membre** (`Rep.cartes`) : au format d'une carte bancaire, à imprimer et à découper. Le numéro de membre (`m.no`) ne change plus une fois donné.
- **Recherche** (`assets/recherche.js`) : loupe en haut de l'écran, ou Ctrl + K. Un nouveau type de fiche s'ajoute dans `findAll`.

## Plusieurs fenêtres et plusieurs appareils

**Sans Google** (`assets/reunir.js`) : un fichier de sauvegarde venu d'un autre appareil de l'association est réuni avec les saisies d'ici, au lieu de les remplacer. Chaque fichier porte le nom de sa version (`meta.ver`, `meta.seen`) et l'appareil garde une copie des versions envoyées (`base:…`, dans la mémoire des photos) : on sait ainsi ce que chacun a changé. Si deux appareils se sont envoyé leurs fichiers en même temps, il y a deux versions communes : elles sont d'abord réunies entre elles (`verBase`), sinon une fiche supprimée ensuite reviendrait. Sans version commune, le journal des actions dit ce qui a été supprimé et quelle modification est la plus récente. Le résultat ne dépend pas de l'appareil qui réunit.

**Relier Google.** Il faut un identifiant client Google, créé une seule fois avec le compte Google de l'association. Les étapes et les valeurs à recopier sont dans l'application, page « Stockage & sauvegarde » (`gdGuide` dans `assets/sync.js`) : la page de Google « pour un usage personnel » crée le projet et l'identifiant d'un coup, sans validation. Seul le compte qui crée l'identifiant peut ensuite s'y relier : prendre un compte de l'association, que l'on peut transmettre, plutôt que celui d'une personne. Pour changer de compte, il faut créer un nouvel identifiant avec le nouveau compte. Google efface un identifiant resté six mois sans aucun usage, après un e-mail d'avertissement.

L'identifiant s'inscrit dans `assets/site.js` (`googleClientId`) : aucun appareil n'a plus rien à coller. Ce n'est pas un secret ; le « code secret » de Google ne sert pas et ne doit être écrit nulle part. La seule autorisation demandée est `drive.file` : l'application voit seulement les fichiers qu'elle crée. Si un jour plusieurs comptes Google doivent s'y relier, il faut un projet « Externe », publié : Google demande alors l'adresse de l'application et celle de la page de confidentialité, `confidentialite.html`. Cette page est à corriger si l'application garde ou envoie un jour autre chose.

La fenêtre de Google ne peut s'ouvrir que juste après un toucher. Son programme est donc chargé d'avance (`gdLoad`) ; si le réseau est trop lent, l'application demande de toucher encore une fois (`gdToken`).

**Avec Google Drive, ou deux fenêtres.** Deux fenêtres ouvertes sur le même appareil, ou deux appareils reliés au même Drive, ne s'écrasent jamais : leurs saisies sont réunies (`mergeData` dans `assets/sync.js`). Sur l'appareil, les données sont rangées sous une forme plus petite (`toText`, `fromText`) ; les fichiers de sauvegarde gardent la forme complète. À l'ouverture, rien n'est réécrit si rien n'a changé. Si la mémoire du téléphone est pleine, ce qui est à l'écran est gardé (`saveKo`), un bandeau le dit, et tout est enregistré dès que c'est possible.

## Langues

L'application s'ouvre en malgache. Sur chaque appareil, on peut passer au français et revenir au malgache : bouton FR / MG, page Fandrindrana (Paramètres) ou écran de connexion. Les données enregistrées ne dépendent pas de la langue : deux personnes peuvent travailler ensemble, chacune dans la sienne.

Le français est écrit dans le code. Le malgache est dans `assets/mg.js`, un texte par ligne : à gauche le français, à droite le malgache. Pour corriger un mot, changer seulement la partie de droite et garder les repères `{0}`, `{1}`… Un texte sans traduction s'affiche en français.

## Mettre à jour l'application

1. Modifier les fichiers. Un nouveau fichier s'ajoute à la fois dans `index.html` et dans la liste `FILES` de `sw.js`.
2. Augmenter le numéro `V` dans `sw.js` et tous les `?v=` de `index.html` (le même numéro partout). Sans cela, les téléphones gardent l'ancienne version.
3. Pour annoncer des nouveautés, changer la liste `NEWS` de `assets/install.js` et augmenter `NEW_V` : chaque appareil qui a de vraies données l'annonce une seule fois sur l'accueil, puis la liste reste dans « Plus ».
4. Envoyer sur la branche `main` : l'adresse est mise à jour en quelques minutes. Les téléphones prennent la nouvelle version à la deuxième ouverture avec internet.
