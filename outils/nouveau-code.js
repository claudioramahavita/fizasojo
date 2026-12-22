/* Change le code de gestion (celui demandé sur un appareil neuf).
   Usage : node outils/nouveau-code.js
   Tire un code au hasard, l'affiche une seule fois et inscrit seulement son empreinte dans assets/site.js.
   Notez le code sur papier : il n'est écrit nulle part. Ensuite, publier comme une mise à jour (voir README). */
'use strict';
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', fichier = path.join(__dirname, '..', 'assets', 'site.js'); // sans I, O, 0 ni 1, faciles à confondre
const code = Array.from({ length: 8 }, () => LETTRES[crypto.randomInt(LETTRES.length)]).join(''), salt = crypto.randomBytes(12).toString('hex'), n = 310000;
const hash = crypto.pbkdf2Sync(code, salt, n, 32, 'sha256').toString('hex'), avant = fs.readFileSync(fichier, 'utf8'), motif = /gate: \{[^}]*\}/;
if (!motif.test(avant)) { console.error('Ligne « gate » introuvable dans assets/site.js : rien n\'a été changé.'); process.exit(1); }
fs.writeFileSync(fichier, avant.replace(motif, `gate: { salt: '${salt}', n: ${n}, hash: '${hash}' }`));
console.log(`Nouveau code de gestion : ${code.slice(0, 4)}-${code.slice(4)}`);
