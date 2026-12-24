/* ===== Page d'accueil publique : ce qu'une personne voit sans code, et rien d'autre =====
   pubData() est la liste fermée de ce qui peut sortir ; la page est dessinée avec ces seules données (asPublic).
   L'administrateur ouvre et ferme les rubriques dans « Page publique ». En ligne, elles passent par un fichier public
   dans le Google Drive de l'association : couper vide ce fichier et retire l'accès. L'arbre des membres et les nouvelles de la famille
   n'y partent que chiffrés, avec le code famille : pubHere() ne les contient jamais en clair. */
'use strict';
Object.assign(IC, {
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  call: '<path d="M6.5 3.5h3l1.5 4-2 1.5a12 12 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/>'
});
PAGES.splice(PAGES.findIndex(p => p[0] === 'sauvegarde'), 0, ['publique', 'Page publique', 'globe']);

/* ---------- Rubriques que l'administrateur ouvre ou ferme ---------- */
const HERE = 'transparence'; // seule rubrique avec les noms de ceux qui ont payé ou pas : sur cet appareil, jamais en ligne
const FAM_IDS = ['actusfam', 'famille']; // rubriques qui demandent le code famille
const PUBLIC = [
  ['actus', 'Actualités pour tout le monde', 'news', 'Seulement les publications marquées « Tout le monde ». Jamais les commentaires, ni qui a répondu'],
  ['chiffres', 'La famille en chiffres', 'users', 'Nombre de membres, de foyers et de générations'],
  ['agenda', 'Prochains rendez-vous', 'cal', 'Titre, date et lieu des événements à venir'],
  ['collectes', 'Activités en cours', 'flag', 'Montant demandé, total reçu et avancement. Jamais qui a payé ou pas'],
  ['projets', 'Projets de l\'association', 'target', 'Nom du projet, montant prévu et avancement. Jamais qui a donné'],
  ['comptes', 'Finances en bref', 'coins', 'Totaux seulement : argent disponible, entrées, sorties et aides de l\'année'],
  ['actusfam', 'Actualités de la famille', 'lock', 'Nouvelles, photos et commentaires. S\'ouvre seulement avec le code famille'],
  ['famille', 'Arbre familial des membres', 'lock', 'Noms et liens de toute la famille. S\'ouvre seulement avec le code famille'],
  ['arbre', 'Arbre familial pour tout le monde', 'tree', 'Visible sans code. Jamais de téléphone, ni de date de naissance d\'une personne vivante'],
  [HERE, 'Rapport complet avec les noms', 'file', 'Toutes les entrées et sorties, et qui a payé. Seulement sur cet appareil : jamais en ligne']
];
const pubOn = () => PUBLIC.map(p => p[0]).filter(id => (S.settings.publicPages || []).includes(id) && (!FAM_IDS.includes(id) || !!famCode())); // sans code valable, ce qui est réservé à la famille reste fermé
const pubOut = () => pubOn().filter(id => id !== HERE);
const pubLabel = id => (PUBLIC.find(p => p[0] === id) || [])[1] || id;
const PUB_NAMES = [['adultes', 'Tous, sauf les enfants'], ['tous', 'Tous, enfants compris'], ['anciens', 'Seulement les personnes disparues']];

/* ---------- Liste fermée de ce qui peut être montré ---------- */
const minor = p => !!p.birth && !deceased(p) && p.birth + '-12-31'.slice(p.birth.length - 4) > +today().slice(0, 4) - 18 + today().slice(4);
// Âge inconnu : une personne vivante, ni membre, ni mariée, ni parent, est peut-être un enfant. Son nom reste caché tant que sa naissance n'est pas notée
const maybeMinor = p => !p.birth && !deceased(p) && !isMember(p) && !spousesOf(p).length && !S.members.some(q => q.father === p.id || q.mother === p.id);
function pubGens() {
  const memo = new Map(), up = (p, seen) => { if (memo.has(p.id)) return memo.get(p.id); if (seen.has(p.id)) return 0; seen.add(p.id); const g = 1 + Math.max(0, ...parentsOf(p).map(q => up(q, seen))); memo.set(p.id, g); return g; };
  return Math.max(0, ...S.members.map(p => up(p, new Set())));
}
// Des numéros à la place des identifiants, dans l'ordre des naissances : l'ordre des enfants reste juste sans donner de date
function pubTree(mode = S.settings.pubNames || 'adultes') {
  const list = S.members.slice().sort(byBirth), at = new Map(list.map((p, i) => [p.id, i])), ix = id => at.has(id) ? at.get(id) : -1;
  return list.map(p => {
    const dead = deceased(p), hide = !!p.prive || (!dead && (mode === 'anciens' || (mode === 'adultes' && (minor(p) || maybeMinor(p))))), year = x => dead && !hide ? (x || '').slice(0, 4) : '';
    return { n: hide ? '' : p.name, k: hide ? '' : p.nick || '', c: hide && minor(p) ? 1 : 0, g: p.gender || '', x: dead ? 1 : 0, b: year(p.birth), e: year(p.death), f: ix(p.father), m: ix(p.mother), s: (p.spouses || []).map(ix).filter(i => i >= 0) };
  });
}
function pubData() {
  const s = S.settings, on = new Set(pubOut()), t = today(), y = t.slice(0, 4);
  const d = { v: 1, day: t, name: s.name, full: s.fullName || '', mg: s.pubMg || SITE.mg, fr: s.pubFr || SITE.fr, who: s.pubWho || SITE.who, tel: s.pubTel || SITE.tel, link: s.pubLink || SITE.link };
  if (on.has('chiffres')) { const act = members().filter(m => memberActive(m, t)); d.stats = { members: act.length, homes: new Set(act.map(m => m.foyer).filter(Boolean)).size, gens: pubGens(), people: S.members.length }; }
  if (on.has('agenda')) d.agenda = S.events.filter(e => e.date >= t && !e.prive).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12).map(e => ({ t: e.title, d: e.date, p: [e.time, e.place].filter(Boolean).join(' · ') })); // jamais les présences ni les décisions
  if (on.has('collectes')) d.acts = [
    ...S.collectes.filter(c => !c.closed && !c.prive).sort((a, b) => a.date.localeCompare(b.date)).map(c => { const st = collecteStatus(c); return { k: 'c', t: c.title, a: c.amount, d: c.date, n: st.payers, of: st.members.length, got: st.received, goal: st.expected }; }),
    ...(S.recurring || []).filter(r => recActive(r) && r.start <= ymOf(t) && !r.prive).map(r => { const mo = recMonth(r); return { k: 'm', t: r.title, a: r.amount, n: mo.ok, of: mo.ms.length }; })];
  if (on.has('projets')) d.goals = openGoals().map(g => ({ t: g.title, a: g.amount, d: g.date || '', got: gState(g).reach }));
  if (on.has('comptes')) {
    const tx = S.tx.filter(x => x.date.startsWith(y) && x.date <= t && !x.opening && !isLoan(x)), aid = tx.filter(x => x.type === 'out' && x.cat === 'Aide de solidarité');
    d.money = { year: y, total: balanceAt(t), in: sum(tx.filter(x => x.type === 'in')), out: sum(tx.filter(x => x.type === 'out')), aid: sum(aid), aids: aid.length };
  }
  if (on.has('arbre')) d.tree = pubTree();
  if (on.has('actus')) d.posts = pubPosts();
  return d;
}
function pubTreeClean(t) {
  const L = Array.isArray(t) ? t.slice(0, 5000).filter(o => o && typeof o === 'object') : [], s = (x, n = 140) => typeof x === 'string' ? x.slice(0, n) : '', ix = x => Number.isInteger(x) && x >= 0 && x < L.length ? x : -1;
  return L.map(p => ({ n: s(p.n), k: s(p.k), c: p.c ? 1 : 0, g: ['M', 'F'].includes(p.g) ? p.g : '', x: p.x ? 1 : 0, b: s(p.b, 4), e: s(p.e, 4), f: ix(p.f), m: ix(p.m), s: (Array.isArray(p.s) ? p.s : []).map(ix).filter(i => i >= 0) }));
}
// Contrôle : seuls les champs connus passent, avec le bon type et une taille raisonnable (page lue en ligne comme données de cet appareil)
function pubClean(r) {
  if (!r || r.v !== 1) return null;
  if (r.closed) return { v: 1, closed: true };
  const s = (x, n = 140) => typeof x === 'string' ? x.slice(0, n) : '', n = x => Number.isFinite(x) ? x : 0, day = x => /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : '', arr = (x, m) => Array.isArray(x) ? x.slice(0, m).filter(o => o && typeof o === 'object') : null;
  const d = { v: 1, day: day(r.day), name: s(r.name), full: s(r.full, 200), mg: s(r.mg, 2000), fr: s(r.fr, 2000), who: s(r.who), tel: s(r.tel, 40).replace(/[^\d+() .-]/g, ''), link: /^https:\/\/[^\s"'<>]+$/.test(r.link) ? s(r.link, 300) : '' };
  if (r.stats) d.stats = { members: n(r.stats.members), homes: n(r.stats.homes), gens: n(r.stats.gens), people: n(r.stats.people) };
  if (r.agenda) d.agenda = (arr(r.agenda, 12) || []).map(e => ({ t: s(e.t), d: day(e.d), p: s(e.p) })).filter(e => e.t && e.d);
  if (r.acts) d.acts = (arr(r.acts, 40) || []).map(a => ({ k: a.k === 'm' ? 'm' : 'c', t: s(a.t), a: n(a.a), d: day(a.d), n: n(a.n), of: n(a.of), got: n(a.got), goal: n(a.goal) })).filter(a => a.t);
  if (r.goals) d.goals = (arr(r.goals, 20) || []).map(g => ({ t: s(g.t), a: n(g.a), d: day(g.d), got: n(g.got) })).filter(g => g.t);
  if (r.money) d.money = { year: s(r.money.year, 4), total: n(r.money.total), in: n(r.money.in), out: n(r.money.out), aid: n(r.money.aid), aids: n(r.money.aids) };
  if (r.tree) d.tree = pubTreeClean(r.tree); if (r.posts) d.posts = postsClean(r.posts);
  const L = r.lock; if (L && /^[0-9a-f]{16,64}$/.test(L.s) && Number.isInteger(L.n) && L.n >= 1e5 && L.n <= 2e6 && /^[A-Za-z0-9+/]{16}$/.test(L.iv) && typeof L.d === 'string' && L.d.length < 4e6 && /^[A-Za-z0-9+/]+=*$/.test(L.d)) d.lock = { s: L.s, n: L.n, iv: L.iv, d: L.d, t: L.t === 0 ? 0 : 1, p: L.p ? 1 : 0 };
  return d;
}
const pubHere = () => pubClean(JSON.parse(JSON.stringify(inFr(pubData))));

/* ---------- Arbre des membres et nouvelles de la famille : ils s'ouvrent avec le code famille ----------
   En ligne, ils sont chiffrés (AES-256, clé tirée du code par PBKDF2) : sans le code, le fichier public ne dit rien.
   L'appareil d'un membre garde la clé, jamais le code ni le contenu en clair. Le code reste dans les données privées de l'association. */
const FAM_KEY = 'asso-famille-cle', FAM_WAIT = 'asso-famille-attente-arbre', FAM_N = 310000, FAM_LEN = 10;
let FAM = null, famNews = false, famTo = 't'; // contenu ouvert sur cette page ; le code a changé depuis que ce membre l'a entré ; où aller ensuite (t : arbre, p : nouvelles)
const famCode = () => { const c = (S.settings.fam || {}).code; return typeof c === 'string' && /^[A-HJ-NP-Z2-9]{10}$/.test(c) ? c : ''; };
const famOn = () => pubOn().some(id => FAM_IDS.includes(id)), famShow = () => famCode().replace(/^.{5}/, '$&-');
const famNewest = (a, b) => !a || !b ? a || b : (a.at || '') >= (b.at || '') ? a : b;
const famPlain = () => inFr(() => { const on = pubOn(); return { tree: on.includes('famille') ? pubTree(S.settings.famKids === false ? 'adultes' : 'tous') : null, posts: on.includes('actusfam') ? pubPosts(true) : null }; });
const famClean = x => Array.isArray(x) ? { tree: pubTreeClean(x), posts: null } : { tree: x && x.tree ? pubTreeClean(x.tree) : null, posts: x && x.posts ? postsClean(x.posts) : null }; // avant la version 16 : l'arbre seul
const famLock = () => { const on = pubOn(); return { t: on.includes('famille') ? 1 : 0, p: on.includes('actusfam') ? 1 : 0 }; };
const utf8 = s => new TextEncoder().encode(s), toHex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const to64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }, of64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function famMake() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', rnd = n => crypto.getRandomValues(new Uint8Array(n)); // 32 signes sans I, O, 0 ni 1, faciles à confondre
  return { code: Array.from(rnd(FAM_LEN), x => A[x % 32]).join(''), salt: toHex(rnd(12)), at: new Date().toISOString() };
}
async function codeBits(code, salt, n) {
  const k = await crypto.subtle.importKey('raw', utf8(code), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf8(salt), iterations: n }, k, 256));
}
const famAes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function famSeal(plain) {
  const f = S.settings.fam, iv = crypto.getRandomValues(new Uint8Array(12)), key = await famAes(await codeBits(f.code, f.salt, FAM_N));
  return Object.assign({ s: f.salt, n: FAM_N, iv: to64(iv), d: to64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf8(JSON.stringify(plain))))) }, famLock());
}
// Mauvaise clé : le déchiffrement échoue, on ne reçoit rien
async function famRead(L, k64) { try { return famClean(JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: of64(L.iv) }, await famAes(of64(k64)), of64(L.d))))); } catch { return null; } }
// Ouvert avec le code, le contenu réservé à la famille remplace celui de tout le monde dans la page affichée
function famApply() {
  const d = PUBS.d, L = d.lock, put = x => { if (x.tree) d.tree = x.tree; if (x.posts) d.posts = x.posts; d.open = true; }; if (!L) { FAM = null; return; }
  if (L.here) { if (FAM && FAM.here) put(famClean(JSON.parse(JSON.stringify(famPlain())))); return; }
  if (FAM && FAM.s === L.s) { put(FAM.x); if (FAM.iv === L.iv) return; }
  let k = null; try { k = JSON.parse(localStorage.getItem(FAM_KEY)); } catch { /* clé illisible : on redemande le code */ }
  famNews = !!k && k.s !== L.s; if (famNews) { FAM = null; if (k.k) localStorage.setItem(FAM_KEY, JSON.stringify({ s: k.s })); return; } // l'ancienne clé s'efface ; il reste juste de quoi dire que le code a changé
  if (!k || !k.k) return;
  const show = () => { if (modalOpen()) setTimeout(show, 400); else if (page === 'bienvenue') render(); }; d.opening = !d.open;
  famRead(L, k.k).then(x => { if (x) FAM = { s: L.s, iv: L.iv, x }; else { FAM = null; localStorage.removeItem(FAM_KEY); } show(); });
}
// Appareil de l'association : tout se referme dès qu'on quitte la page, ou sans activité
const famLeave = () => { if (ownData()) FAM = null; };
const famIdle = () => { if (FAM && ownData() && idleTooLong()) { FAM = null; if (page === 'bienvenue') { closeModal(); render(); } } };
setInterval(famIdle, 15000);
// Cinq essais, puis des pauses de plus en plus longues
const tryGet = k => { try { return JSON.parse(localStorage.getItem(k)) || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } };
const tryLeft = k => { const w = tryGet(k); return Date.now() < w.until ? $t`Trop d'essais : patientez ${Math.ceil((w.until - Date.now()) / 1000)} secondes` : ''; };
function tryFail(k) { const n = tryGet(k).n + 1, until = n >= 5 ? Date.now() + Math.min(16, 2 ** (n - 5)) * 30000 : 0; localStorage.setItem(k, JSON.stringify({ n, until })); return until ? tryLeft(k) : $t`Code incorrect : encore ${5 - n} essai(s) avant une pause`; }
function openFam(to = 't') {
  famTo = to; sheet('Espace de la famille', $t`<form onsubmit="famTry();return false"><p class="muted" style="margin:-4px 0 14px">Réservé à la famille. La personne qui gère l'association vous donne le code.</p>
    <div class="field"><label for="fm_c">Code famille</label><input class="input gate-in" id="fm_c" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14" placeholder="XXXXX-XXXXX"><div class="hint">${PUBS && PUBS.from === 'ici' ? 'Il se refermera quand vous quitterez cette page.' : 'Demandé une seule fois : cet appareil s\'en souviendra.'}</div></div>
    <div class="gate-err" id="fm_e" role="alert"></div><button hidden></button></form>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" id="fm_b" onclick="famTry()">${ic('lock')} Ouvrir</button>`);
  setTimeout(() => $('#fm_c') && $('#fm_c').focus(), 60);
}
async function famTry() {
  const L = pubSource().d.lock, b = $('#fm_b'), code = normCode(v('fm_c')), say = m => { const e = $('#fm_e'); if (e) e.textContent = $x(m); }; let good = false;
  if (!b || b.disabled) return; if (!L) { closeModal(); return render(); } // tout a été fermé entre-temps
  if (tryLeft(FAM_WAIT)) return say(tryLeft(FAM_WAIT));
  if (code.length !== FAM_LEN) return say('Ce code compte 10 caractères');
  if (L.here) { good = famOn() && code === famCode(); if (good) { FAM = { here: true }; logAdd('Espace de la famille ouvert avec le code', 'session', 'famille', pubOn().filter(id => FAM_IDS.includes(id)).map(pubLabel).join(' ; ')); persistLog(); } }
  else {
    if (!window.crypto || !crypto.subtle) return say('Ouvrez l\'application à son adresse en ligne (https)');
    b.disabled = true; say('Vérification…'); const k = to64(await codeBits(code, L.s, L.n)), x = await famRead(L, k); b.disabled = false; good = !!x;
    if (good) { FAM = { s: L.s, iv: L.iv, x }; if (!ownData()) try { localStorage.setItem(FAM_KEY, JSON.stringify({ s: L.s, k })); } catch { /* mémoire refusée : le code sera redemandé */ } }
  }
  if (!good) { say(tryFail(FAM_WAIT)); const i = $('#fm_c'); if (i) { i.value = ''; i.focus(); } return; }
  localStorage.removeItem(FAM_WAIT); closeModal(); render(); wGo(L[famTo] ? famTo === 'p' ? 'news' : 'tree' : L.t ? 'tree' : 'news');
}
function famClose() { FAM = null; if (PUBS.from !== 'ici') localStorage.removeItem(FAM_KEY); render(); }

/* ---------- D'où viennent les informations affichées ---------- */
const PUB_KEY = 'asso-famille-public', PUB_DAYS = 30; // un visiteur sans connexion garde la dernière page reçue, 30 jours au plus
let PUBS = null, PUBV = 'ici', pubLast = 0; // page affichée ; aperçu de l'administrateur : visiteur « ici » (cet appareil) ou « loin » (à distance) ; dernière lecture en ligne
function pubCached() { try { const c = JSON.parse(localStorage.getItem(PUB_KEY)); return c && SITE.publicFile && c.f === SITE.publicFile && Date.now() - c.at < PUB_DAYS * 864e5 ? c : null; } catch { return null; } }
const pubSite = () => { const o = defaultSettings(); return pubClean({ v: 1, name: o.name, full: o.fullName, mg: SITE.mg, fr: SITE.fr, who: SITE.who, tel: SITE.tel, link: SITE.link }); };
const ownData = () => !S.settings.demo || inExample();
// Les données de cet appareil ; sinon la page mise en ligne ; sinon la présentation du site. La démonstration n'apparaît que dans l'exemple
function pubSource() {
  if (ownData() && PUBV === 'ici') return { from: 'ici', demo: S.settings.demo, d: Object.assign(pubHere(), famOn() ? { lock: Object.assign({ here: true }, famLock()) } : null) };
  const c = pubCached(); return c ? { from: 'ligne', d: c.d } : { from: 'site', d: pubSite() };
}
const pubNet = (url, opt) => { const ac = new AbortController(), to = setTimeout(() => ac.abort(), 20000); return fetch(url, Object.assign({ cache: 'no-store', credentials: 'omit', signal: ac.signal }, opt)).finally(() => clearTimeout(to)); };
// Lit le fichier public comme n'importe quel visiteur, sans compte Google
const pubRead = async id => { const r = await pubNet(`https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download`); return r.ok ? pubClean(await r.json()) : null; };
// Lecture de la page mise en ligne. Refusée alors que le réseau marche : l'administrateur a coupé, on efface la copie de cet appareil
async function pubFetch(force) {
  if (!SITE.publicFile || (!force && Date.now() - pubLast < 60000)) return; pubLast = Date.now();
  const had = localStorage.getItem(PUB_KEY); let d = null, net = true;
  try { d = await pubRead(SITE.publicFile); } catch { net = await pubNet(location.pathname, { method: 'HEAD' }).then(r => r.ok, () => false); }
  const keep = () => localStorage.setItem(PUB_KEY, JSON.stringify({ f: SITE.publicFile, at: Date.now(), d }));
  if (d && !d.closed) try { keep(); } catch { (d.posts || []).forEach(p => { p.ph = []; }); try { keep(); } catch { /* mémoire pleine : on garde la page d'avant */ } } else if (net) localStorage.removeItem(PUB_KEY);
  const now = localStorage.getItem(PUB_KEY), body = x => { try { return JSON.stringify(JSON.parse(x).d); } catch { return ''; } };
  if (body(had) !== body(now) && page === 'bienvenue' && !modalOpen()) render();
}

/* ---------- La page est dessinée avec ces seules données : rien d'autre de l'appareil ne peut s'y glisser ---------- */
const pubPeople = L => (L || []).map((p, i) => ({ id: 'w' + i, rank: i, name: p.n, nick: p.k, anon: !p.n, child: !!p.c, gender: p.g, deceased: !!p.x, birth: p.b, death: p.e, father: p.f >= 0 ? 'w' + p.f : '', mother: p.m >= 0 ? 'w' + p.m : '', spouses: p.s.map(j => 'w' + j), member: false }));
function asPublic(src, fn) {
  const real = S, d = src.d;
  S = { settings: { name: d.name, fullName: d.full, demo: !!src.demo }, members: pubPeople(d.tree), tx: [], debts: [], collectes: [], recurring: [], events: [], posts: [], echos: [], users: [] };
  langReset(); try { return fn(d); } finally { S = real; langReset(); }
}
const pubName = p => p.anon ? (p.child ? 'Enfant' : 'Membre de la famille') : p.nick || p.name;
function pubCard(q, x, y) {
  const dead = deceased(q);
  return $t`<button class="tcard ${q.gender === 'F' ? 'f' : q.gender === 'M' ? 'm' : ''} ${dead ? 'dead' : ''} ${q.anon ? 'anon' : ''}" style="left:${x}px;top:${y}px;width:${TW}px;height:${TH}px" onclick="pubPerson('${q.id}')">
    <span class="tav">${q.anon ? ic('user') : esc(initials(pubName(q)))}</span><span class="tt"><b>${esc(pubName(q))}${dead ? ' †' : ''}</b>${q.nick ? $t`<small>${esc(q.name)}</small>` : ''}${dead && !q.anon ? $t`<small>${esc(lifeSpan(q))}</small>` : ''}</span></button>`;
}
function pubPerson(id) {
  asPublic(PUBS, () => {
    const p = mById(id); if (!p) return;
    const chip = x => $t`<button class="fchip ${deceased(x) ? 'dead' : ''}" onclick="pubPerson('${x.id}')">${esc(pubName(x))}${deceased(x) ? ' †' : ''}</button>`, row = (l, list) => list.length ? $t`<div class="frow"><span>${l}</span><div>${list.map(chip).join('')}</div></div>` : '';
    const links = row('Parents', parentsOf(p)) + row('Conjoint(s)', spousesOf(p)) + row('Enfants', childrenOf(p)) + row('Frères et sœurs', siblingsOf(p));
    sheet(esc($x(pubName(p))), $t`${p.nick ? $t`<p class="muted" style="margin:-4px 0 8px">${esc(p.name)}</p>` : ''}${deceased(p) ? $t`<p style="margin-bottom:8px"><span class="pill ne">${p.gender === 'F' ? 'Décédée' : 'Décédé'}${p.birth || p.death ? ` · ${esc(lifeSpan(p))}` : ''}</span></p>` : ''}${links || $t`<div class="muted small">Aucun lien familial enregistré</div>`}${!p.anon && links ? $t`<div class="actions-row" style="margin-top:14px">${kinBtns(id, true)}</div>` : ''}`, '');
  });
}

/* ---------- La page ---------- */
// Deux ancêtres réunis, puis les générations qui descendent d'eux
function pubArt() {
  const rows = [[4, 150, 8.5], [8, 250, 6], [16, 340, 4.2], [32, 415, 2.6]], W = 560, xs = n => Array.from({ length: n }, (_, i) => 24 + (W - 48) * (i + .5) / n); let p = '', c = '', up = [[W / 2, 74]];
  for (const [n, y, r] of rows) { const now = xs(n).map(x => [x, y]); now.forEach(([x], i) => { const [px, py] = up[Math.floor(i / (n / up.length))], m = (py + y) / 2; p += `M${px} ${py}C${px} ${m} ${x} ${m} ${x} ${y}`; c += `<circle cx="${x}" cy="${y}" r="${r}"/>`; }); up = now; }
  return `<svg viewBox="0 0 ${W} 440" aria-hidden="true" focusable="false"><defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6cf94"/><stop offset="1" stop-color="#c8a04a" stop-opacity=".25"/></linearGradient></defs><path class="w-br" d="${p}" fill="none" stroke="url(#wg)" stroke-width="1.6"/><g fill="url(#wg)" class="w-dots">${c}</g><g fill="none" stroke="#e6cf94" stroke-width="3"><circle cx="${W / 2 - 15}" cy="48" r="23"/><circle cx="${W / 2 + 15}" cy="48" r="23"/></g></svg>`;
}
const pubWhen = x => { const n = Math.round((toDate(x) - toDate(today())) / 864e5); return n <= 0 ? 'Aujourd\'hui' : n === 1 ? 'Demain' : n < 60 ? $t`Dans ${n} jours` : $t`Dans ${Math.round(n / 30.4)} mois`; };
const pubHost = u => { try { const h = new URL(u).hostname.replace(/^(www|m)\./, ''); return /(^|\.)(facebook|fb)\.(com|me)$/.test(h) ? 'Facebook' : h; } catch { return ''; } };
const wGo = id => { const e = $('#w-' + id); if (e) e.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
function pubHtml(d, c) {
  const text = d[LANG] || d[isMg() ? 'fr' : 'mg'], t = today(), wa = waNumber(d.tel), contact = d.who || d.tel || d.link, tree = !!(d.tree && d.tree.length), lock = d.lock || {}, news = d.posts || lock.p;
  const nav = [['news', 'Actualités', 'news', news], ['agenda', 'Rendez-vous', 'cal', d.agenda], ['acts', 'Activités', 'flag', d.acts], ['goals', 'Projets', 'target', d.goals && d.goals.length], ['money', 'Finances', 'coins', d.money], ['tree', 'Arbre familial', tree ? 'tree' : 'lock', tree || lock.t]].filter(x => x[3]);
  const sec = (id, title, body, sub = '', cls = '') => $t`<section class="w-sec ${cls}" id="w-${id}"><div class="w-in"><h2>${title}</h2>${sub ? $t`<p class="w-sub">${sub}</p>` : ''}${body}</div></section>`;
  const values = [['heart', 'Entraide', 'Deuil, maladie, accident, mariage, baptême, soutenance : la famille est présente et participe.'], ['coins', 'Cotisation', 'Une petite somme par mois ou pour toute l\'année, pour être prêts quand un proche a besoin de nous.'], ['cal', 'Activités', 'Chaque mois, une occasion de se retrouver et de garder les liens vivants.'],
    ['tree', 'Mémoire de la famille', 'L\'arbre familial garde le nom des anciens et les liens entre nous.'], ['shield', 'Transparence', 'Chaque entrée et chaque sortie d\'argent est notée, et les membres reçoivent des rapports clairs.'], ['users', 'Ouvert à toute la famille', 'Chacun a sa place dans l\'arbre familial. Seuls les membres inscrits cotisent.']];
  const event = e => { const x = toDate(e.d); return $t`<li class="w-ev"><div class="w-date"><b>${x.getDate()}</b><span>${dloc(x, { month: 'short' })}</span></div><div class="w-evt"><h3>${esc(e.t)}</h3><p>${cap(dloc(x, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</p>${e.p ? $t`<p class="w-place">${ic('pin')} ${esc(e.p.split(' · ').map($x).join(' · '))}</p>` : ''}</div><span class="w-when">${pubWhen(e.d)}</span></li>`; };
  const act = a => { const pc = Math.round(100 * Math.min(1, a.k === 'm' ? (a.of ? a.n / a.of : 0) : a.goal ? a.got / a.goal : 0)); return $t`<li class="w-actv"><div class="w-row"><h3>${esc(a.t)}</h3><b class="w-pc">${pc} %</b></div><p>${a.k === 'm' ? $t`Chaque mois · ${ar(a.a)} par membre` : a.d >= t ? $t`Avant le ${fdate(a.d)} · ${ar(a.a)} par membre` : $t`Encore ouverte · ${ar(a.a)} par membre`}</p>
    <div class="w-bar" role="img" aria-label="${pc} %"><i style="width:${pc}%"></i></div><p class="w-fine">${a.k === 'm' ? $t`<b>${a.n}</b> sur ${a.of} ont participé ce mois-ci` : $t`<b>${ar(a.got)}</b> reçus sur ${ar(a.goal)}`}</p></li>`; };
  const goal = g => { const pc = g.a ? Math.min(100, Math.floor(100 * g.got / g.a)) : 0; return $t`<li class="w-actv"><div class="w-row"><h3>${esc(g.t)}</h3><b class="w-pc">${pc} %</b></div>${g.d ? $t`<p>Pour le ${fdateL(g.d)}</p>` : ''}<div class="w-bar" role="img" aria-label="${pc} %"><i style="width:${pc}%"></i></div><p class="w-fine">${$t`<b>${ar(g.got)}</b> réunis sur ${ar(g.a)}`}</p></li>`; };
  const ev = (d.agenda || []).filter(e => e.d >= t), fig = (l, v, s, big) => $t`<div class="${big ? 'w-big' : ''}"><span>${l}</span><b>${v}</b>${s ? $t`<small>${s}</small>` : ''}</div>`;
  const agenda = d.agenda ? $t`<div id="w-agenda"><h2>Prochains rendez-vous</h2><ul class="w-list">${ev.map(event).join('') || $t`<li class="w-none">Aucun rendez-vous annoncé pour le moment.</li>`}</ul></div>` : '';
  const acts = d.acts ? $t`<div id="w-acts"><h2>Activités en cours</h2><ul class="w-list">${d.acts.map(act).join('') || $t`<li class="w-none">Aucune activité en cours pour le moment.</li>`}</ul></div>` : '';
  return $t`${c.preview ? $t`<div class="w-prev"><span>${ic('eye')} <b>Aperçu</b></span>${c.example ? $t`<span class="w-ex">Exemple : noms et montants inventés</span>` : $t`<div class="chips"><button class="${PUBV === 'ici' ? 'on' : ''}" onclick="PUBV='ici';render()">Visiteur sur cet appareil</button><button class="${PUBV === 'loin' ? 'on' : ''}" onclick="PUBV='loin';render()">Visiteur à distance</button></div>`}${c.me ? $t`<button class="btn sm" onclick="pubLend()">${ic('lock')} Verrouiller</button>` : ''}<button class="btn sm" onclick="PUBV='ici';go('publique')">Revenir</button></div>` : ''}
  <header class="w-top"><div class="w-in"><div class="brand"><div class="logo">${esc(orgInitials())}</div><b>${esc(d.name)}</b></div>
    <nav class="w-nav" aria-label="Rubriques">${nav.map(([id, l]) => $t`<button onclick="wGo('${id}')">${l}</button>`).join('')}<button onclick="wGo('values')">L'association</button>${contact ? $t`<button onclick="wGo('contact')">Contact</button>` : ''}</nav>
    <div class="w-acts"><button class="w-lang" onclick="setSize((SIZE+1)%3)" title="Taille du texte" aria-label="Taille du texte">A+</button><button class="w-lang" onclick="setLang()" title="${isMg() ? 'Français' : 'Malagasy'}">${isMg() ? 'FR' : 'MG'}</button><button class="w-in-btn" onclick="enterApp()">${ic('lock')}<span>${isMg() ? 'Mpikambana' : 'Espace membres'}</span></button></div></div></header>
  <div class="w-hero"><div class="w-art">${pubArt()}</div><div class="w-in"><div class="w-txt"><p class="w-eye">Association familiale</p><h1>${esc(d.name)}</h1>${d.full ? $t`<p class="w-full">${esc(d.full)}</p>` : ''}
    <p class="w-tag">Ensemble, dans la joie comme dans l'épreuve.</p><p class="w-intro">${text ? esc(text) : 'Notre association réunit la famille, garde vivants les liens entre les générations et aide chacun quand il en a besoin.'}</p>
    <div class="w-cta">${nav.length ? nav.map(([id, l, i], n) => $t`<button class="${n ? '' : 'pri'}" onclick="wGo('${id}')">${ic(i)} ${l}</button>`).join('') : $t`<button class="pri" onclick="wGo('values')">Découvrir l'association</button>`}${contact ? $t`<button onclick="wGo('contact')">${ic('msg')} Contact</button>` : ''}</div></div></div></div>
  ${d.stats ? $t`<div class="w-in"><div class="w-stats">${[[d.stats.members, 'Membres'], [d.stats.homes, 'Foyers'], [d.stats.gens, 'Générations'], [d.stats.people, 'Personnes dans l\'arbre familial']].filter(x => x[0]).map(([n, l]) => $t`<div><b>${num(n)}</b><span>${l}</span></div>`).join('')}</div></div>` : ''}
  ${news ? sec('news', 'Actualités', famHtml(d, c, 'p', d.posts ? wNews(d, c) : '') + (c.from === 'ligne' ? $t`<p class="w-prop"><button class="btn sec" onclick="wReact(-1)">${ic('edit')} Partager une nouvelle</button></p>` : '')) : ''}
  ${agenda || acts ? $t`<section class="w-sec"><div class="w-in ${agenda && acts ? 'w-two' : ''}">${agenda}${acts}</div></section>` : ''}
  ${d.goals && d.goals.length ? sec('goals', 'Nos projets', $t`<ul class="w-list w-goals">${d.goals.map(goal).join('')}</ul>`, 'Ce que nous préparons ensemble, et où nous en sommes.') : ''}
  ${d.money ? sec('money', 'Les finances en bref', $t`<div class="w-figs">${fig('Argent disponible', ar(d.money.total), 'toutes caisses confondues', true)}${fig($t`Entrées ${d.money.year}`, ar(d.money.in), 'cotisations, activités, dons')}${fig($t`Sorties ${d.money.year}`, ar(d.money.out), 'aides, activités et frais')}${fig($t`Aides versées en ${d.money.year}`, ar(d.money.aid), $t`${d.money.aids} aide${d.money.aids > 1 ? 's' : ''}`)}</div>`, '', 'w-navy') : ''}
  ${tree || lock.t ? sec('tree', 'Notre arbre familial', famHtml(d, c, 't', tree ? pubTreeHtml() : ''), tree ? 'Touchez une personne pour voir ses liens de famille.' : '') : ''}
  ${c.report ? $t`<div class="w-in"><div class="w-rep">${ic('file')}<div><b>Rapport complet avec les noms</b><span>Entrées, sorties et participation de chaque membre. Visible seulement sur cet appareil.</span></div><button class="btn sec" onclick="pubReport()">Consulter</button></div></div>` : ''}
  ${sec('values', 'Ce que nous faisons ensemble', $t`<ul class="w-vals">${values.map(([i, h, p]) => $t`<li><span class="w-ic">${ic(i)}</span><div><h3>${h}</h3><p>${p}</p></div></li>`).join('')}</ul>`)}
  ${contact ? sec('contact', 'Nous contacter', $t`<div class="w-cont"><div>${d.who ? $t`<b>${esc(d.who)}</b>` : ''}<p>Une question, une nouvelle à partager ? Écrivez-nous.</p></div><div class="w-cta">${d.tel ? $t`<a class="pri" href="tel:${esc(d.tel.replace(/[^\d+]/g, ''))}">${ic('call')} ${esc(d.tel)}</a>` : ''}${wa ? $t`<a href="https://wa.me/${wa}" target="_blank" rel="noopener">${ic('msg')} WhatsApp</a>` : ''}${d.link ? $t`<a href="${esc(d.link)}" target="_blank" rel="noopener nofollow">${ic('globe')} ${esc(pubHost(d.link))}</a>` : ''}</div></div>`, '', 'w-sand') : ''}
  <footer class="w-foot"><div class="w-in"><div class="w-fb"><div class="logo">${esc(orgInitials())}</div><div><b>${esc(d.name)}</b><span>${esc(d.full)}</span></div></div>
    <div class="w-cta"><button onclick="pubShare()">${ic('share')} Partager cette page</button>${c.install ? $t`<button onclick="openInstall()">${ic('phone')} Installer sur ce téléphone</button>` : ''}<button onclick="enterApp()">${ic('lock')} Espace membres</button></div>
    <p>Cette page montre seulement ce que l'association a choisi de partager.${d.day && c.from === 'ligne' ? ` ${navigator.onLine ? $t`Informations du ${fdate(d.day)}.` : $t`Hors connexion : informations du ${fdate(d.day)}.`}` : ''}</p><p><a href="confidentialite.html">Confidentialité</a></p></div></footer>`;
}
// k : t pour l'arbre, p pour les nouvelles ; body : ce que tout le monde voit déjà
function famHtml(d, c, k, body) {
  const T = k === 't', L = d.lock && d.lock[k], card = (t, p, b) => $t`<div class="w-rep w-fam">${ic('lock')}<div><b>${t}</b><span>${p}</span></div>${b}</div>`; if (!L) return body;
  if (d.open) return card(T ? 'Arbre complet, réservé à la famille' : 'Toutes les nouvelles, réservées à la famille', T ? 'Ne le publiez pas : il montre des personnes vivantes.' : 'Ne les publiez pas ailleurs : elles sont pour la famille.', $t`<button class="btn sec" onclick="famClose()">${c.from === 'ici' ? 'Refermer' : 'Oublier le code ici'}</button>`) + (body || $t`<p class="muted">Aucune personne dans l'arbre pour le moment.</p>`);
  if (d.opening) return body + card('Réservé à la famille', T ? 'Ouverture de l\'arbre…' : 'Ouverture des nouvelles…', '');
  return body + card(body ? 'Vous êtes de la famille ?' : 'Réservé à la famille', famNews ? 'Le code famille a changé : demandez le nouveau code.' : !T ? 'Avec le code famille, vous voyez toutes les nouvelles, les photos et les commentaires.' : body ? 'Avec le code famille, vous voyez l\'arbre complet.' : 'Avec le code famille, vous voyez tous les noms et les liens. Demandez-le à la personne qui gère l\'association.', $t`<button class="btn pri" onclick="openFam('${k}')">${ic('lock')} Entrer le code</button>`);
}
function pubTreeHtml() {
  const roots = treeRoots(); if (!mById(window.wroot)) window.wroot = (roots[0] || { p: S.members[0] }).p.id;
  const L = window.tL = treeLayout(window.wroot);
  return $t`<div class="filters">${roots.length > 1 ? $t`<select class="select" onchange="window.wroot=this.value;window.tz=0;render()" aria-label="Ancêtre de départ">${roots.map(r => opt(r.p.id, $t`Descendance de ${pubName(r.p)}${r.n ? ` (${r.n})` : ''}`, r.p.id === window.wroot)).join('')}</select>` : ''}
    <div class="actions-row" style="margin-left:auto"><button class="icon-btn" onclick="treeZoom(-0.15)" title="Réduire">${ic('zout')}</button><span class="small muted" id="tree-z" style="align-self:center;min-width:44px;text-align:center"></span><button class="icon-btn" onclick="treeZoom(0.15)" title="Agrandir">${ic('zin')}</button><button class="btn sec sm" onclick="treeZoom('fit')">Ajuster</button></div></div>
  <div class="tree-wrap" id="tree-wrap"><div id="tree-size"><div id="tree-canvas" style="width:${L.W}px;height:${L.H}px">${treeHtml(L, pubCard)}</div></div></div>`;
}

/* ---------- La porte d'entrée : page publique d'abord, gestion ensuite ---------- */
const ENT_KEY = 'asso-famille-entree'; // choix fait pendant cette visite : « membres » ou « exemple »
const entry = () => { try { return sessionStorage.getItem(ENT_KEY) || ''; } catch { return ''; } };
const setEntry = x => { try { x ? sessionStorage.setItem(ENT_KEY, x) : sessionStorage.removeItem(ENT_KEY); } catch { /* mémoire refusée : le choix dure jusqu'au rechargement */ } };
/* Appareil neuf : la gestion s'ouvre avec le code de l'association. Sans lui, rien ne peut être démarré, repris, relié ni modifié (voir can() dans security.js).
   Les données de l'association ne sont de toute façon jamais sur l'appareil d'un visiteur. */
const GATE_KEY = 'asso-famille-acces';
const gateOpen = () => { try { return !SITE.gate || sessionStorage.getItem(GATE_KEY) === SITE.gate.hash; } catch { return false; } };
const atDoor = () => !hasUsers() && S.settings.demo && !gateOpen(); // appareil d'un visiteur : aucune donnée de l'association, pas de code
const inExample = () => S.settings.demo && entry() === 'exemple' && !atDoor();
Pages.bienvenue = () => '';
// Personne n'est connecté : on montre la page publique, sauf dans l'application installée de quelqu'un qui a déjà ses comptes (code PIN directement)
function pubGate() {
  if (page !== 'bienvenue' && !curUser() && !isVisitor() && (S.settings.demo ? !inExample() : hasUsers() && !entry() && !installed())) { page = 'bienvenue'; history.replaceState(null, '', '#bienvenue'); }
  return page === 'bienvenue';
}
function showPub() {
  const el = $('#welcome'), demo = S.settings.demo, example = inExample(), first = el.hidden;
  $('#main').innerHTML = ''; el.hidden = false; document.body.classList.add('welcome'); if (hasUsers() && !curUser()) PUBV = 'ici'; PUBS = pubSource(); famApply();
  const c = { from: PUBS.from, example, me: !!curUser(), preview: example || !!curUser() || (!demo && !hasUsers()), report: !demo && PUBV === 'ici' && pubOn().includes(HERE), install: !installed() && isSecureContext && devName() === 'téléphone' };
  el.innerHTML = asPublic(PUBS, d => pubHtml(d, c)); mFill(el); if ($('#tree-wrap')) treeZoom(!first && window.tz ? 0 : 'auto');
  document.title = [PUBS.d.name, PUBS.d.full].filter(Boolean).join(' — '); pubFetch();
}
function hidePub() {
  famLeave(); const el = $('#welcome'); if (el.hidden) return;
  el.hidden = true; el.innerHTML = ''; document.body.classList.remove('welcome'); window.tz = 0; langPage();
}
function pubHome() { famLeave(); setSession({}); LK = lkInit(); go('bienvenue'); }
// L'administrateur prête son appareil : la gestion est verrouillée, la page publique reste à l'écran
function pubLend() { const u = curUser(); PUBV = 'ici'; if (u) { logAdd('Verrouillage', 'session', u.id, u.name); persistLog(); } pubHome(); toast('Gestion verrouillée : vous pouvez prêter cet appareil'); }
function pubPreview() { PUBV = 'ici'; go('bienvenue'); }
function pubReport() { return curUser() || !hasUsers() ? go(HERE) : startVisit(HERE); }
function enterApp() {
  PUBV = 'ici'; if (S.settings.demo && !inExample()) return gateOpen() ? memberDoor() : openGate();
  if (hasUsers() && !curUser()) setEntry('membres'); go('dashboard');
}
function openGate() {
  sheet('Espace membres', $t`<form onsubmit="gateTry();return false"><p class="muted" style="margin:-4px 0 14px">Réservé aux personnes qui gèrent l'association. Tout ce qui est partagé avec les visiteurs est déjà sur la page d'accueil.</p>
    <div class="field"><label for="gt_c">Code de gestion</label><input class="input gate-in" id="gt_c" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="XXXX-XXXX"><div class="hint">Demandé une seule fois sur un nouvel appareil. Ensuite, votre code PIN suffit.</div></div>${pubSource().d.lock ? $t`<p class="small muted" style="margin-bottom:8px">Vous avez le code famille ? Entrez-le ici aussi : il ouvre seulement ce qui est réservé à la famille.</p>` : ''}
    <div class="gate-err" id="gt_e" role="alert"></div><button hidden></button></form>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" id="gt_b" onclick="gateTry()">${ic('lock')} Entrer</button>`);
  setTimeout(() => $('#gt_c') && $('#gt_c').focus(), 60);
}
async function gateTry() {
  const code = normCode(v('gt_c')), say = m => { const e = $('#gt_e'); if (e) e.textContent = $x(m); }, G = SITE.gate;
  if (tryLeft(WKEY)) return say(tryLeft(WKEY));
  if (code.length === FAM_LEN) { if (!pubSource().d.lock) return say('Rien n\'est ouvert à la famille pour le moment'); openFam(); $('#fm_c').value = code; return famTry(); }
  if (code.length !== 8) return say('Ce code compte 8 caractères');
  if (!window.crypto || !crypto.subtle) return say('Ouvrez l\'application à son adresse en ligne (https)');
  const b = $('#gt_b'); if (b.disabled) return; b.disabled = true; say('Vérification…');
  if (toHex(await codeBits(code, G.salt, G.n)) === G.hash) { localStorage.removeItem(WKEY); sessionStorage.setItem(GATE_KEY, G.hash); return memberDoor(); }
  b.disabled = false; say(tryFail(WKEY)); if ($('#gt_c')) { $('#gt_c').value = ''; $('#gt_c').focus(); }
}
function memberDoor() {
  if (atDoor()) return openGate();
  const b = (i, t, d, f) => $t`<button type="button" class="store" onclick="${f}"><span class="store-i">${ic(i)}</span><span class="store-t"><b>${t}</b><small>${d}</small></span></button>`;
  sheet('Préparer cet appareil', $t`<p class="muted" style="margin:-4px 0 14px">Cet appareil n'a pas encore les données de l'association. Choisissez comment commencer.</p>
    <div class="stores" style="grid-template-columns:1fr">${b('flag', 'Démarrer avec nos données', 'Première fois : l\'association, la cotisation, puis votre compte avec un code PIN', 'openSetup()')}${b('up', 'Reprendre une sauvegarde', 'Vous avez reçu le fichier d\'un autre téléphone ou ordinateur', 'openFile()')}${b('cloud', 'Relier à Google Drive', 'Les données de l\'association y sont déjà', "setEntry('exemple');go('sauvegarde')")}${b('eye', 'Voir un exemple', 'Découvrir l\'application avec une famille inventée', "setEntry('exemple');go('dashboard')")}</div>`, '');
}
const leaveExample = () => { famLeave(); setEntry(''); PUBV = 'ici'; go('bienvenue'); };
const pubUrl = () => /^https:/.test(location.protocol) ? location.origin + location.pathname.replace(/(index|valio|kaonty|confidentialite)\.html$/, '') : SITE.url;
async function pubCopy(text, msg) {
  try { await navigator.clipboard.writeText(text); } catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  toast(msg);
}
async function pubShare() {
  const s = S.settings.demo ? defaultSettings() : S.settings, url = pubUrl();
  if (navigator.share) { try { await navigator.share({ title: s.name, text: [s.name, s.fullName].filter(Boolean).join(' — '), url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  pubCopy(url, 'Adresse copiée : collez-la dans WhatsApp ou Messenger');
}
window.addEventListener('online', () => { if (page === 'bienvenue') pubFetch(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) return; famIdle(); if (page === 'bienvenue') pubFetch(); });

/* ---------- Page de réglage de l'administrateur ---------- */
// demo : exemple ; drive : Google Drive pas encore relié ; fige : en ligne, mais cet appareil n'est plus relié ; pret : peut être mise en ligne ; attente / coupe : pas encore fait ; site : l'adresse ne connaît pas encore le fichier ; ligne : tout est en place
function pubState() {
  const s = S.settings;
  return s.demo ? 'demo' : !s.pubOnline && s.pubLive ? 'coupe' : ST.mode !== 'drive' ? (s.pubLive ? 'fige' : 'drive') : !s.pubOnline ? 'pret' : !s.pubLive ? 'attente' : SITE.publicFile === s.pubFile ? 'ligne' : 'site';
}
function pubRemote() {
  const st = pubState(), go1 = (cls, f, i, l) => $t`<button class="btn ${cls}" onclick="${f}">${ic(i)} ${l}</button>`, cut = go1('danger', 'pubCut()', 'x', 'Couper maintenant');
  const T = {
    demo: ['ne', 'Exemple', 'Dans l\'exemple, rien n\'est mis en ligne. Avec vos vraies données, vous pourrez montrer ces rubriques à distance et les couper quand vous voulez.', ''],
    drive: ['wa', 'Présentation seulement', 'Aujourd\'hui, une personne qui ouvre l\'adresse sur son propre téléphone voit la présentation de l\'association, pas les rubriques ouvertes ici. Pour les montrer aussi à distance, reliez l\'application à votre Google Drive : vous pourrez alors les mettre en ligne, et les couper, avec un seul bouton.', go1('pri', "go('sauvegarde')", 'cloud', 'Relier Google Drive')],
    fige: ['wa', 'En ligne, sans mise à jour', 'La page est visible en ligne, mais cet appareil n\'est plus relié à Google Drive : ses changements n\'y arrivent plus. Reliez-le de nouveau, ou coupez la page.', cut + go1('sec', "go('sauvegarde')", 'cloud', 'Relier Google Drive')],
    pret: ['ne', 'Pas en ligne', 'Les rubriques ouvertes ne sont visibles que sur cet appareil. Vous pouvez les montrer à toute personne qui a l\'adresse, et les couper à tout moment.', go1('pri', 'pubAsk()', 'globe', 'Mettre en ligne')],
    attente: ['wa', 'Mise en ligne en attente', 'La page partira dès que cet appareil aura internet et sera relié à Google.', go1('pri', 'pubGo()', 'sync', 'Réessayer') + cut],
    coupe: ['ko', 'Coupure en attente', 'La page est encore visible en ligne. Elle sera coupée dès que cet appareil aura internet et sera relié à Google.', cut],
    site: ['wa', 'Dernière étape', $t`Le fichier public est prêt. Pour que l'adresse l'affiche, cet identifiant doit être inscrit une seule fois dans le site : <b style="overflow-wrap:anywhere">${esc(S.settings.pubFile || '')}</b>`, go1('sec', "pubCopy(S.settings.pubFile,'Identifiant copié')", 'copy', 'Copier l\'identifiant') + cut],
    ligne: ['ok', 'En ligne', 'Toute personne qui ouvre l\'adresse voit les rubriques ouvertes. La page se met à jour à chaque synchronisation.', cut + go1('sec', 'pubGo()', 'sync', 'Mettre à jour')]
  }[st];
  return $t`<div class="card"><div class="card-h"><h3>À distance</h3><span class="pill ${T[0]}">${T[1]}</span></div><p class="muted">${T[2]}</p>${['ligne', 'site'].includes(st) && ST.pubAt ? $t`<p class="small muted" style="margin-top:6px">Dernière mise à jour depuis cet appareil : ${dt(ST.pubAt)}</p>` : ''}${T[3] ? $t`<div class="actions-row" style="margin-top:12px">${T[3]}</div>` : ''}</div>`;
}
function famOpt(adm, dis) {
  const s = S.settings, live = pubState() === 'ligne', tree = pubOn().includes('famille');
  return $t`<div class="pub-opt"><span class="fam-l">Code famille</span><b class="fam-c">${adm ? famShow() : '•••••-•••••'}</b>
    ${adm ? $t`<div class="actions-row">${live ? $t`<button class="btn pri sm" onclick="famShare()">${ic('share')} Envoyer aux membres</button>` : ''}<button class="btn sec sm" onclick="pubCopy('${famShow()}','Code copié')">${ic('copy')} Copier</button><button class="btn sec sm" onclick="famNew()">${ic('sync')} Changer le code</button></div>` : ''}
    <p class="small muted">${live ? 'Les membres ouvrent l\'adresse, touchent « Entrer le code » et donnent ce code une seule fois.' : 'Pour l\'instant, ce code marche seulement sur cet appareil. Pour les membres à distance, il faut d\'abord mettre la page en ligne.'}</p>
    ${tree ? $t`<label class="check"><input type="checkbox" ${s.famKids === false ? '' : 'checked'} ${dis} onchange="setFamKids(this.checked)"> Montrer aussi le nom des enfants</label>` : ''}</div>`;
}
Pages.publique = () => {
  const s = S.settings, adm = can('admin'), on = pubOn(), url = pubUrl(), dis = adm ? '' : 'disabled', unsure = (s.pubNames || 'adultes') === 'adultes' ? S.members.filter(p => !p.prive && maybeMinor(p)).length : 0, codeAt = on.includes('famille') ? 'famille' : 'actusfam', open = S.posts.filter(p => p.see === 'tous').length;
  return head('Page publique', 'Ce qu\'une personne voit sans code quand elle ouvre l\'adresse de l\'application', $t`<button class="btn pri" onclick="pubPreview()">${ic('eye')} Voir comme un visiteur</button>`) + $t`<button class="btn pri block pub-see" onclick="pubPreview()">${ic('eye')} Voir comme un visiteur</button>
  ${s.demo || hasUsers() ? '' : $t`<div class="banner"><span>${ic('shield')} Sans code PIN, toute personne qui utilise cet appareil peut tout modifier, pas seulement consulter.</span><button class="btn gold sm" onclick="openUser()">Créer mon compte</button></div>`}
  <div class="grid g21 pub-g">
    <div><div class="card"><div class="card-h"><div><h3>Ce que le visiteur peut voir</h3><div class="sub">Au départ, tout est fermé. Ouvrez ou fermez une rubrique à tout moment ; un visiteur ne peut rien modifier.</div></div></div>
      <div class="pub-list">${PUBLIC.map(([id, l, i, d]) => $t`<label class="pub"><span>${ic(i)}<span><b>${l}</b><small>${d}</small></span></span><input type="checkbox" class="switch" ${on.includes(id) ? 'checked' : ''} ${dis} onchange="setPublic('${id}',this.checked)" aria-label="${l}"></label>${id === codeAt && famOn() ? famOpt(adm, dis) : ''}${id === 'actus' && on.includes(id) ? $t`<div class="pub-opt"><p class="small muted">${open ? $t`Publications marquées « Tout le monde » : ${open}.` : 'Aucune publication n\'est marquée « Tout le monde » pour le moment.'}</p></div>` : ''}${id === 'arbre' && on.includes(id) ? $t`<div class="pub-opt"><label for="pb_names">Noms montrés dans l'arbre</label><select class="select" id="pb_names" ${dis} onchange="setPubNames(this.value)">${PUB_NAMES.map(([k, x]) => opt(k, x, (s.pubNames || 'adultes') === k)).join('')}</select>${s.pubNames === 'anciens' ? '' : $t`<p class="small muted">Conseil : pour tout le monde, montrez seulement les personnes disparues. Pour la famille, utilisez l'arbre des membres.</p>`}${(s.pubNames || 'adultes') === 'adultes' ? $t`<p class="small muted">Enfants : moins de 18 ans. Leur place reste visible dans l'arbre, sans leur nom.</p>` : ''}${unsure ? $t`<p class="small muted">Personnes sans date de naissance, peut-être des enfants : ${unsure}. Leur nom reste caché ; ajoutez l'année de naissance pour le montrer.</p>` : ''}</div>` : ''}`).join('')}</div>
      <p class="small muted" style="margin-top:10px">Pour cacher une seule personne, une activité ou un événement : ouvrez sa fiche et cochez « Cacher ».</p>${adm && on.length ? $t`<button class="btn sec sm" style="margin-top:12px" onclick="pubCloseAll()">${ic('lock')} Tout fermer</button>` : ''}</div>
    <div class="card pub-text"><div class="card-h"><div><h3>Présentation et contact</h3><div class="sub">Laissez vide ce que vous ne voulez pas montrer.</div></div></div>
      <div class="field"><label for="pb_mg">Présentation en malgache</label><textarea class="input" id="pb_mg" rows="3" maxlength="2000" ${dis} placeholder="Quelques lignes sur la famille et l'association">${esc(s.pubMg || '')}</textarea></div>
      <div class="field"><label for="pb_fr">Présentation en français</label><textarea class="input" id="pb_fr" rows="3" maxlength="2000" ${dis} placeholder="Quelques lignes sur la famille et l'association">${esc(s.pubFr || '')}</textarea></div>
      <div class="f2"><div class="field"><label for="pb_who">Personne à contacter</label><input class="input" id="pb_who" ${dis} value="${esc(s.pubWho || '')}"></div><div class="field"><label for="pb_tel">Téléphone (WhatsApp)</label><input class="input" id="pb_tel" type="tel" ${dis} value="${esc(s.pubTel || '')}" placeholder="034 00 000 00"></div></div>
      <div class="field"><label for="pb_link">Lien (page ou groupe Facebook…)</label><input class="input" id="pb_link" type="url" ${dis} value="${esc(s.pubLink || '')}" placeholder="https://"></div>
      <button class="btn pri" onclick="savePub()">${ic('save')} Enregistrer</button></div></div>
    <div>${pubRemote()}
      <div class="card"><div class="card-h"><h3>Adresse à partager</h3></div><div class="pub-qr"><img src="icons/qr.svg" alt="Code QR de l'adresse" width="148" height="148"><div><b>${esc(url.replace(/^https:\/\/|\/$/g, '')).replace(/[./]/g, '$&<wbr>')}</b><p class="small muted">Faites viser ce code par l'appareil photo du téléphone du visiteur, ou envoyez-lui l'adresse.</p>
        <div class="actions-row"><button class="btn sec sm" onclick="pubShare()">${ic('share')} Envoyer</button><button class="btn sec sm" onclick="pubCopy(pubUrl(),'Adresse copiée')">${ic('copy')} Copier</button></div></div></div></div></div>
  </div>`;
};
// Une rubrique fermée doit aussi disparaître en ligne sans attendre la prochaine synchronisation
async function pubNow(msg) {
  const s = S.settings; syncSoon(); if (s.demo || (!s.pubOnline && !s.pubLive)) return toast(msg);
  if (ST.mode !== 'drive' && s.pubOnline) return toast('C\'est fait sur cet appareil seulement : la page en ligne n\'a pas changé');
  if (!navigator.onLine) return toast('C\'est fait sur cet appareil. En ligne, le changement partira au retour de la connexion');
  try { await gdToken(); await pubSync(); toast($t`${$x(msg)} · page en ligne à jour`); } catch (e) { toast(e.message); }
  if (page === 'publique') render();
}
function setPublic(id, on) {
  if (!can('admin')) { render(); return denied('admin'); }
  const s = new Set(pubOn()); if (on) s.add(id); else s.delete(id); S.settings.publicPages = [...s]; touchData();
  if (on && FAM_IDS.includes(id) && !famCode()) S.settings.fam = famMake();
  if (on && id === 'arbre' && !S.settings.pubNames) S.settings.pubNames = 'anciens'; // au départ, tout le monde ne voit que les noms des disparus
  const fam = id === 'famille' ? (on ? 'Arbre ouvert aux membres, avec le code famille' : 'Arbre fermé aux membres') : id === 'actusfam' && (on ? 'Actualités ouvertes à la famille, avec le code famille' : 'Actualités fermées à la famille');
  logAdd(fam || (on ? 'Accès visiteur ouvert' : 'Accès visiteur fermé'), 'settings', id, pubLabel(id)); save(); render();
  pubNow(fam || (on ? 'Rubrique ouverte aux visiteurs' : 'Rubrique fermée aux visiteurs'));
}
function pubCloseAll() {
  const was = pubOn(); S.settings.publicPages = []; touchData(); logAdd('Accès visiteur fermé', 'settings', '', was.map(pubLabel).join(' ; ')); save(); render(); pubNow('Toutes les rubriques sont fermées');
}
function famNew() {
  if (!confirm($x('Changer le code famille ? L\'ancien code ne marchera plus : il faudra donner le nouveau aux membres.'))) return;
  S.settings.fam = famMake(); FAM = null; touchData(); logAdd('Code famille changé', 'settings', 'famille', 'L\'ancien code ne marche plus'); save(); render(); pubNow('Nouveau code famille : donnez-le aux membres');
}
function setFamKids(on) { S.settings.famKids = !!on; touchData(); logAdd('Modification', 'settings', 'famille', pubLabel('famille'), on ? 'Noms des enfants montrés' : 'Noms des enfants cachés'); save(); render(); pubNow('Enregistré'); }
function famShare() {
  shareText($t`*${S.settings.name}* — Espace de la famille\n1. Ouvrez ${pubUrl()}\n2. Touchez « Ampidiro ny kaody » (Entrer le code)\n3. Entrez ce code : *${famShow()}*\n\nCe code est pour la famille : ne le publiez pas.`, 'Espace de la famille', '', true);
}
function setPubNames(x) { S.settings.pubNames = x; save(); render(); pubNow('Enregistré'); }
function savePub() {
  const link = v('pb_link').trim(); if (link && !pubClean({ v: 1, link }).link) return toast('Le lien doit commencer par https://');
  Object.assign(S.settings, { pubMg: v('pb_mg').trim(), pubFr: v('pb_fr').trim(), pubWho: v('pb_who').trim(), pubTel: v('pb_tel').trim(), pubLink: link }); save(); render(); pubNow('Présentation enregistrée');
}

/* ---------- Plusieurs appareils : une coupure ou une fermeture l'emporte toujours ---------- */
// b : dernière version commune ; m : cet appareil ; t : l'autre ; o : réglages réunis
function pubMerge(b, m, t, o) {
  const P = m.publicPages, Q = t.publicPages, B = b.publicPages || (P && Q && !b.name ? [...P, ...Q] : []);
  if (P || Q) o.publicPages = [...new Set([...(P || []), ...(Q || [])])].filter(id => !B.includes(id) || ((P || Q).includes(id) && (Q || P).includes(id)));
  if ([m, t].some(x => x.pubOnline === false && b.pubOnline !== false)) o.pubOnline = false;
  const L = ['anciens', 'adultes', 'tous'], at = x => L.indexOf(x.pubNames || 'adultes'); if (at(m) !== at(b) && at(t) !== at(b)) o.pubNames = L[Math.min(at(m), at(t))];
  const f = famNewest(m.fam, t.fam); if (f) o.fam = f; // deux codes : le plus récent, jamais un ancien code peut-être déjà connu
  if ([m, t].some(x => x.famKids === false && b.famKids !== false)) o.famKids = false;
}
// Reprise d'une sauvegarde : la mise en ligne reste celle d'aujourd'hui, et une rubrique fermée depuis ne se rouvre pas
function pubKeep(was, s) {
  if (was.demo) return;
  s.publicPages = (s.publicPages || []).filter(id => (was.publicPages || []).includes(id));
  Object.assign(s, { pubOnline: !!was.pubOnline, pubLive: !!was.pubLive, pubFile: was.pubFile || s.pubFile || '' });
  const f = famNewest(was.fam, s.fam); if (f) s.fam = f; if (was.famKids === false) s.famKids = false;
}

/* ---------- Mettre en ligne, mettre à jour, couper (Google Drive) ---------- */
function pubAsk() {
  const on = pubOut().filter(id => !FAM_IDS.includes(id)), fam = famPlain(), count = L => L.filter(p => p.n).length, names = on.includes('arbre') ? count(pubTree()) : 0;
  sheet('Mettre la page en ligne', $t`<p style="margin:-4px 0 10px">Toute personne qui a l'adresse pourra voir, sans code :</p>
    <ul class="pub-ask"><li>${ic('globe')} la présentation et le contact</li>${on.map(id => $t`<li>${ic(PUBLIC.find(p => p[0] === id)[2])} ${pubLabel(id)}${id === 'arbre' ? $t` : ${names} noms visibles` : id === 'actus' ? ` : ${nPub(pubPosts().length)}` : ''}</li>`).join('')}</ul>
    ${on.length ? '' : $t`<div class="alert wa">Aucune rubrique n'est ouverte : le visiteur verra seulement la présentation.</div>`}
    ${famOn() ? $t`<p style="margin:14px 0 10px">Avec le code famille seulement :</p><ul class="pub-ask">${fam.posts ? $t`<li>${ic('lock')} ${pubLabel('actusfam')}${` : ${nPub(fam.posts.length)}`}</li>` : ''}${fam.tree ? $t`<li>${ic('lock')} ${pubLabel('famille')}${$t` : ${count(fam.tree)} noms visibles`}</li>` : ''}</ul>` : ''}
    <p class="small muted" style="margin-top:10px">Ni les téléphones des membres, ni qui a payé ou pas, ni le journal. Vous pouvez couper à tout moment avec « Couper maintenant ».</p>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="pubGo()">Mettre en ligne</button>`);
}
async function pubGo() {
  const s = S.settings; closeModal();
  if (!s.pubOnline) { s.pubOnline = true; touchData(); logAdd('Page publique mise en ligne', 'settings', '', pubOut().map(pubLabel).join(' ; ') || 'Présentation seulement'); save(); }
  await syncNow(true); render(); if (pubState() === 'ligne') toast('La page publique est en ligne');
}
async function pubCut() {
  const s = S.settings; if (s.pubOnline) { s.pubOnline = false; touchData(); logAdd('Page publique coupée', 'settings', '', 'Plus rien n\'est visible en ligne, sauf la présentation du site'); save(); }
  render(); if (!s.pubLive) return toast('Page coupée');
  if (!navigator.onLine) return toast('Hors connexion : la page sera coupée dès le retour d\'internet');
  try { await gdToken(); await pubSync(); } catch (e) { render(); return toast(e.message); }
  render(); toast(s.pubLive ? 'La page est encore visible en ligne : réessayez' : 'Page coupée : les visiteurs ne voient plus que la présentation');
}
// Met le fichier public en accord avec la décision de l'administrateur. Appelé après chaque synchronisation, sur n'importe quel appareil relié ; un seul envoi à la fois
let pubRun = Promise.resolve();
const pubSync = () => (pubRun = pubRun.catch(() => {}).then(pubPush));
async function pubPush() {
  const s = S.settings, was = `${s.pubFile}|${s.pubLive}`, all = { appProperties: { famille: 'public' } }; if (s.demo || (!s.pubOnline && !s.pubLive) || (s.pubOnline && ST.mode !== 'drive')) return;
  const gone = e => { if (!/erreur 404/.test(e.message)) throw e; return null; }; s.pubFile ||= SITE.publicFile;
  if (!s.pubOnline) { // couper : on vide le fichier, on retire l'accès public, puis on vérifie comme un visiteur que plus rien n'est visible
    if (s.pubFile) await gdUpload(s.pubFile, JSON.stringify({ v: 1, closed: true }), all).catch(gone);
    if (s.pubFile) await gdFetch(`${GD_API}/files/${s.pubFile}/permissions/anyoneWithLink`, { method: 'DELETE' }).catch(gone);
    for (let i = 0, seen = !!s.pubFile; seen; i++) { const d = await pubRead(s.pubFile).catch(() => null); seen = d && !d.closed; if (seen && i > 1) throw new Error('La page est encore visible en ligne. Choisissez le compte Google qui l\'a mise en ligne, puis réessayez.'); if (seen) await new Promise(r => setTimeout(r, 1500)); }
    s.pubLive = false; ST.pubH = '';
  } else {
    const d = pubHere(), plain = famOn() ? famPlain() : null, h = sha256(JSON.stringify(d) + (plain ? JSON.stringify([s.fam, plain]) : '')).slice(0, 20); if (s.pubLive && ST.pubH === h) return;
    await pubPix(d.posts); if (plain) { await pubPix(plain.posts); d.lock = await famSeal(plain); } const json = JSON.stringify(d); // ce qui est réservé à la famille ne quitte cet appareil que chiffré
    let f = s.pubFile ? await gdUpload(s.pubFile, json, all).catch(gone) : null; const fresh = !f;
    if (fresh) f = await gdUpload('', json, Object.assign({ name: `page-publique-${slug(s.name)}.json`, parents: [await gdFolder()], mimeType: 'application/json', description: 'Page publique de l\'association : visible par toute personne qui a l\'adresse. Ne pas modifier à la main.' }, all));
    if (fresh || !s.pubLive) await gdFetch(`${GD_API}/files/${f.id}/permissions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'reader', type: 'anyone' }) });
    s.pubFile = f.id; s.pubLive = true; ST.pubH = h; ST.pubAt = new Date().toISOString();
  }
  stSave(); if (was !== `${s.pubFile}|${s.pubLive}`) { touchData(); persistLog(); }
}
