/* Service worker : l'application s'ouvre tout de suite depuis l'appareil, même sans connexion ou avec un réseau qui ne passe pas.
   Une nouvelle version mise en ligne est téléchargée en entier en arrière-plan, puis utilisée à l'ouverture suivante. */
const V = '10', CACHE = 'fizasojo-v' + V; // à augmenter à chaque mise à jour, en même temps que les « ?v= » de index.html
const FILES = ['./', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['app.css', 'mg.js', 'lang.js', 'core.js', 'seed.js', 'ui.js', 'forms.js', 'chart.js', 'pages1.js', 'pages2.js', 'people.js', 'tree.js', 'recurring.js',
    'reports.js', 'reports2.js', 'reports3.js', 'xlsx.js', 'install.js', 'sync.js', 'security.js'].map(f => `assets/${f}?v=${V}`)];
const DEV = ['localhost', '127.0.0.1'].includes(location.hostname); // adresse d'essai sur l'ordinateur : toujours les derniers fichiers du serveur
// Tout ou rien : si un fichier manque (connexion coupée pendant le téléchargement), l'ancienne version reste en place
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())); });
// On n'efface que les anciennes versions de cette application : d'autres sites peuvent partager la même adresse
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && /^(fizasojo|famille-unie)-v/.test(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  // Google (connexion, Drive) et les polices : le navigateur s'en occupe directement
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const saved = () => caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true, ignoreVary: true }));
  const online = () => fetch(e.request, { cache: 'no-cache' });
  e.respondWith(DEV ? online().catch(saved) : saved().then(r => r || online()));
});
