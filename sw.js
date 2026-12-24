/* Service worker : l'application s'ouvre tout de suite depuis l'appareil, même sans connexion ou avec un réseau qui ne passe pas.
   Une nouvelle version mise en ligne est téléchargée en entier en arrière-plan, puis utilisée à l'ouverture suivante. */
const V = '21', CACHE = 'fizasojo-v' + V; // à augmenter à chaque mise à jour, en même temps que les « ?v= » de index.html
const FILES = ['./', 'valio.html', 'kaonty.html', 'confidentialite.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/qr.svg',
  ...['app.css', 'site.js', 'mg.js', 'lang.js', 'core.js', 'seed.js', 'ui.js', 'forms.js', 'chart.js', 'pages1.js', 'pages2.js', 'people.js', 'tree.js', 'recurring.js', 'rapide.js',
    'reports.js', 'reports2.js', 'reports3.js', 'xlsx.js', 'dettes.js', 'projets.js', 'caisse.js', 'reunion.js', 'assemblee.js', 'media.js', 'actu.js', 'membre.js', 'preuve.js', 'portraits.js', 'liens.js', 'recherche.js', 'install.js', 'sync.js', 'reunir.js', 'public.js', 'security.js'].map(f => `assets/${f}?v=${V}`)];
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
// Demande de la page : une fenêtre encore dans une version d'avant la 14, en arrière-plan, est rouverte dans celle-ci (voir oldWindows, core.js)
self.addEventListener('message', e => {
  if (e.data === 'anciennes-fenetres') e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => Promise.all(l.filter(c => c.id !== e.source.id && c.visibilityState === 'hidden').map(c => c.navigate(c.url.split('#')[0]).catch(() => {})))));
});
// « Partager » depuis une autre application du téléphone (message MVola, photo, sauvegarde) : le contenu reste dans l'appareil, l'application le lit à l'ouverture (shareIn, membre.js)
async function shared(req) {
  try {
    const f = await req.formData(), c = await caches.open('fizasojo-partage'); for (const k of await c.keys()) await c.delete(k);
    const text = [...new Set(['title', 'text', 'url'].map(k => f.get(k)).filter(x => typeof x === 'string' && x.trim()))].join('\n'); if (text) await c.put('partage/texte', new Response(text)); let n = 0;
    for (const x of f.getAll('files')) if (x && x.size) await c.put(`partage/${n++}`, new Response(x, { headers: { 'Content-Type': x.type || 'application/octet-stream', 'X-Nom': encodeURIComponent(x.name || '') } }));
  } catch { /* contenu illisible : l'application s'ouvre normalement */ }
  return Response.redirect('./#partage', 303);
}
self.addEventListener('fetch', e => {
  if (e.request.method === 'POST' && e.request.url === new URL('partage', self.registration.scope).href) return e.respondWith(shared(e.request));
  // Google (connexion, Drive) et les polices : le navigateur s'en occupe directement
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Chaque page reçoit les fichiers de sa propre version (« ?v= »), jamais un mélange de deux versions
  const same = { ignoreVary: true }, near = { ignoreVary: true, ignoreSearch: true }, url = new URL(e.request.url), ver = url.searchParams.get('v'),
    page = e.request.mode === 'navigate' && ((/\/((?:valio|kaonty|confidentialite)\.html)$/.exec(url.pathname) || [])[1] || './'); // une petite page ouverte depuis un message, ou l'application
  // Adresse exacte d'abord : chercher sans tenir compte de la fin de l'adresse est 50 fois plus lent, et se sent à chaque ouverture sur un petit téléphone
  const exact = async () => { const c = await caches.open(CACHE); return page ? await c.match(page, same) || c.match(page, near) : await c.match(e.request, same) || await caches.match(e.request, same) || (!ver || ver === V ? c.match(e.request, near) : null); };
  const online = () => fetch(e.request, { cache: 'no-cache' }), last = async () => (await exact()) || (await caches.open(CACHE)).match(e.request, near).then(r => r || Response.error());
  e.respondWith((DEV ? online() : exact().then(r => r || online())).catch(last));
});
