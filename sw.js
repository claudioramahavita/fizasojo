/* Service worker : l'application s'ouvre tout de suite depuis l'appareil, même sans connexion ou avec un réseau qui ne passe pas.
   Une nouvelle version mise en ligne est téléchargée en entier en arrière-plan, puis utilisée à l'ouverture suivante. */
const V = '12', CACHE = 'fizasojo-v' + V; // à augmenter à chaque mise à jour, en même temps que les « ?v= » de index.html
const FILES = ['./', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/qr.svg',
  ...['app.css', 'site.js', 'mg.js', 'lang.js', 'core.js', 'seed.js', 'ui.js', 'forms.js', 'chart.js', 'pages1.js', 'pages2.js', 'people.js', 'tree.js', 'recurring.js',
    'reports.js', 'reports2.js', 'reports3.js', 'xlsx.js', 'install.js', 'sync.js', 'public.js', 'security.js'].map(f => `assets/${f}?v=${V}`)];
const DEV = ['localhost', '127.0.0.1'].includes(location.hostname); // adresse d'essai sur l'ordinateur : toujours les derniers fichiers du serveur
// Tout ou rien : si un fichier manque (connexion coupée pendant le téléchargement), l'ancienne version reste en place
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())); });
// On n'efface que les anciennes versions de cette application (d'autres sites peuvent partager la même adresse), et on garde la dernière :
// une page peut être en train de s'ouvrir dans l'ancienne version au moment où la nouvelle s'active
self.addEventListener('activate', e => { e.waitUntil((async () => {
  const num = k => parseInt(k.split('-v')[1], 10) || 0, old = (await caches.keys()).filter(k => k !== CACHE && /^(fizasojo|famille-unie)-v/.test(k)).sort((a, b) => num(b) - num(a)); let kept = false;
  for (const k of old) { if (!kept && (await (await caches.open(k)).keys()).length) kept = true; else await caches.delete(k); }
  await self.clients.claim();
})()); });
self.addEventListener('fetch', e => {
  // Google (connexion, Drive) et les polices : le navigateur s'en occupe directement
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Chaque page reçoit les fichiers de sa propre version (« ?v= »), jamais un mélange de deux versions
  const same = { ignoreVary: true }, near = { ignoreVary: true, ignoreSearch: true }, page = e.request.mode === 'navigate', ver = new URL(e.request.url).searchParams.get('v');
  const exact = async () => { const c = await caches.open(CACHE); return page ? c.match('./', near) : await c.match(e.request, same) || await caches.match(e.request, same) || (!ver || ver === V ? c.match(e.request, near) : null); };
  const online = () => fetch(e.request, { cache: 'no-cache' }), last = async () => (await exact()) || (await caches.open(CACHE)).match(e.request, near).then(r => r || Response.error());
  e.respondWith((DEV ? online() : exact().then(r => r || online())).catch(last));
});
