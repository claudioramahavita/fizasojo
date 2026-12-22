/* ===== Le site en ligne : réglages communs à tous les visiteurs =====
   Ce fichier est public : n'y mettez que ce que tout le monde peut voir. */
'use strict';
const SITE = {
  url: 'https://claudioramahavita.github.io/fizasojo/', // adresse à partager (celle du code QR)
  // Présentation et contact montrés à tout visiteur. Vides : la présentation habituelle, sans contact
  mg: '', fr: '', who: '', tel: '', link: '',
  // Fichier public tenu à jour par l'application dans le Google Drive de l'association (page « Page publique »)
  publicFile: '',
  // Identifiant client Google : inscrit ici, il n'est plus à coller sur chaque appareil
  googleClientId: '',
  // Code de gestion demandé sur un appareil neuf : ici, seulement son empreinte (PBKDF2-SHA-256), jamais le code. Pour le changer : README
  gate: { salt: 'a8865177fc8a317f89380ecb', n: 310000, hash: '396784530186d5b17b71f82443e87caf3e14030fa720bed21393a0b9c866295b' }
};
