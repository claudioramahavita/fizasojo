/* ===== FIZASOJO — socle : utilitaires, données, règles de gestion ===== */
'use strict';
const KEY = 'asso-famille-v2';
const DEMO_VERSION = 10;

/* ---------- Utilitaires ---------- */
const uid = () => Math.random().toString(36).slice(2, 10);
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NF = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const num = n => NF.format(Math.round(n || 0));
const ar = n => num(n) + '\u00a0Ar';
const arS = n => (n > 0 ? '+' : n < 0 ? '−' : '') + ar(Math.abs(n));
const compact = n => n < 0 ? '−' + compact(-n) : n >= 1e6 ? (n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + '\u00a0M' : n >= 1e3 ? Math.round(n / 1e3) + '\u00a0k' : num(n);
const parseAmt = v => parseInt(String(v).replace(/\D/g, ''), 10) || 0;
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const fdate = s => !s ? '' : s.length === 10 ? `${s.slice(8)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : toDate(s).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const fdateL = s => s ? dloc(toDate(s), { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const ymOf = s => s.slice(0, 7);
const ymAdd = (ym, k) => { const n = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + k; return `${Math.floor(n / 12)}-${pad(n % 12 + 1)}`; };
const ymDiff = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);
const YML = new Map(); // mois déjà écrits, par langue : la mise en forme du navigateur est lente (une seconde pour 5000 opérations)
const ymLabel = (ym, long) => { const k = LANG + ym + (long ? 'l' : ''); let s = YML.get(k); if (s === undefined) YML.set(k, s = dloc(toDate(ym + '-01'), { month: long ? 'long' : 'short', year: 'numeric' })); return s; };
const ymFr = (ym, long) => toDate(ym + '-01').toLocaleDateString('fr-FR', { month: long ? 'long' : 'short', year: 'numeric' }); // pour les libellés enregistrés, toujours en français
const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(new Date(y, m, 0).getDate())}`; };
const initials = n => n.trim().split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
const orgInitials = () => initials(S.settings.fullName || S.settings.name); // lettres du logo : « FZ » pour Fikambanan'i Zafin'i…
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const flat = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'").toLowerCase(); // sans accents ni majuscules : pour chercher et comparer

/* ---------- Montant en lettres (français) ---------- */
const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const DZ = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante' };
function lt100(n, pl) {
  if (n < 17) return U[n];
  if (n < 20) return 'dix-' + U[n - 10];
  const t = Math.floor(n / 10), u = n % 10;
  if (t === 7) return n === 71 ? 'soixante et onze' : 'soixante-' + lt100(n - 60);
  if (t === 9) return 'quatre-vingt-' + lt100(n - 80);
  if (t === 8) return u ? 'quatre-vingt-' + U[u] : (pl ? 'quatre-vingts' : 'quatre-vingt');
  return u === 0 ? DZ[t] : u === 1 ? DZ[t] + ' et un' : DZ[t] + '-' + U[u];
}
function lt1000(n, pl) {
  const h = Math.floor(n / 100), r = n % 100;
  if (!h) return lt100(r, pl);
  const c = h === 1 ? 'cent' : U[h] + ' cent' + (r === 0 && pl ? 's' : '');
  return r ? c + ' ' + lt100(r, pl) : c;
}
function enLettres(n) {
  n = Math.round(Math.abs(n)); if (!n) return 'zéro';
  const b = Math.floor(n / 1e9), m = Math.floor(n % 1e9 / 1e6), k = Math.floor(n % 1e6 / 1e3), r = n % 1e3, p = [];
  if (b) p.push((b === 1 ? 'un' : lt1000(b, true)) + ' milliard' + (b > 1 ? 's' : ''));
  if (m) p.push((m === 1 ? 'un' : lt1000(m, true)) + ' million' + (m > 1 ? 's' : ''));
  if (k) p.push(k === 1 ? 'mille' : lt1000(k, false) + ' mille');
  if (r) p.push(lt1000(r, true));
  return p.join(' ');
}
const arLettres = n => cap(isMg() ? enLettresMg(n) : enLettres(n)) + ' ariary';

/* ---------- Référentiels ---------- */
const MODES = ['Espèces', 'MVola', 'Orange Money', 'Airtel Money', 'Virement bancaire', 'Chèque'];
const MODE_ACCOUNT = { 'Espèces': 'caisse', 'MVola': 'mobile', 'Orange Money': 'mobile', 'Airtel Money': 'mobile', 'Virement bancaire': 'banque', 'Chèque': 'banque' };
const CATS = {
  in: ['Cotisation', 'Activité mensuelle', 'Contribution activité', 'Don', 'Intérêts bancaires', 'Écart de caisse', 'Autre recette'],
  out: ['Aide de solidarité', 'Participation de l\'association', 'Dépense d\'activité', 'Frais bancaires', 'Frais de retrait / transfert', 'Frais de déplacement', 'Frais de parking', 'Achats & fournitures', 'Transport', 'Écart de caisse', 'Autre dépense']
};
const ROLES = ['Président(e)', 'Vice-président(e)', 'Trésorier(e)', 'Secrétaire', 'Conseiller(e)', 'Membre'];
const DEFAULT_AIDES = [
  { id: 'deces-m', label: 'Décès du membre', amount: 500000 },
  { id: 'deces-f', label: 'Décès conjoint(e) ou enfant', amount: 300000 },
  { id: 'deces-p', label: 'Décès père ou mère', amount: 200000 },
  { id: 'maladie', label: 'Maladie / hospitalisation', amount: 100000 },
  { id: 'accident', label: 'Accident', amount: 100000 },
  { id: 'mariage', label: 'Mariage', amount: 150000 },
  { id: 'naissance', label: 'Naissance / baptême', amount: 50000 },
  { id: 'soutenance', label: 'Soutenance / diplôme', amount: 50000 },
  { id: 'autre', label: 'Autre événement', amount: 0 }
];

/* ---------- Stockage ---------- */
let S;
// Enregistrement compact : les opérations et le journal répètent les mêmes mots des milliers de fois. Chaque mot n'est écrit qu'une fois,
// ce qui laisse de la place pour beaucoup plus d'années. Les fichiers de sauvegarde et Google Drive gardent la forme complète, lisible partout.
const WORDS = ['type', 'cat', 'label', 'date', 'member', 'mode', 'account', 'to', 'recur', 'collecte', 'aide', 'payee', 'note', 'u', 'un', 'a', 'o', 'd', 'debt', 'from', 'grp', 'post', 'k', 'n', 'mid', 'by'], PACKED = ['tx', 'log', 'echos'];
function pack(rows) {
  const s = [], si = new Map(), w = [], wi = new Map(), coded = new Set(WORDS);
  const word = v => { if (typeof v !== 'string') return [v]; let i = wi.get(v); if (i === undefined) wi.set(v, i = w.push(v) - 1); return i; };
  const r = rows.map(x => {
    const ks = Object.keys(x).filter(k => x[k] !== undefined), id = ks.join(); let n = si.get(id);
    if (n === undefined) si.set(id, n = s.push(ks) - 1);
    return [n, ...ks.map(k => coded.has(k) ? word(x[k]) : x[k])];
  });
  return { k: WORDS, s, w, r };
}
function unpack(p) {
  const coded = new Set(p.k);
  return p.r.map(([n, ...v]) => { const o = {}; p.s[n].forEach((k, i) => { o[k] = !coded.has(k) ? v[i] : typeof v[i] === 'number' ? p.w[v[i]] : v[i][0]; }); return o; });
}
const toText = d => { const o = Object.assign({}, d, { packed: 1 }); for (const k of PACKED) if (Array.isArray(o[k])) o[k] = pack(o[k]); return JSON.stringify(o); };
// Une version d'avant peut rendre une liste encore rangée qu'elle ne connaît pas : on la déplie avant de s'en servir
const openPacks = d => { for (const k of PACKED) if (d[k] && d[k].r) d[k] = unpack(d[k]); return d; };
function fromText(js) {
  const d = JSON.parse(js); if (!d || !d.packed) return d; // forme complète : version précédente, fichier de sauvegarde
  delete d.packed; return openPacks(d);
}
const okData = d => !!d && Array.isArray(d.members) && Array.isArray(d.tx) && !!d.settings;
const BAD_KEY = KEY + '-illisible';
let lastJs = ''; // dernière version lue ou écrite par cette fenêtre : dit si une autre fenêtre a enregistré depuis
let frozen = false; // données illisibles qu'on n'a pas pu mettre à l'abri : on n'écrit rien par-dessus
const otherSaved = () => { const js = localStorage.getItem(KEY); return !!js && !!lastJs && js !== lastJs; };
// Une fenêtre restée ouverte dans une version d'avant la 14 enregistre sans réunir : elle écraserait les saisies faites ailleurs.
// En arrière-plan, elle est donc rouverte dans la version d'aujourd'hui (sw.js) ; sinon, ses saisies sont réunies aux nôtres (sync.js)
const fromOldApp = js => !!js && !js.endsWith('"packed":1}');
function oldWindows() { const c = navigator.serviceWorker && navigator.serviceWorker.controller; if (c && !document.hidden) c.postMessage('anciennes-fenetres'); }
function readStore() { const js = localStorage.getItem(KEY); if (!js) return null; const d = fromText(js); if (fromOldApp(js)) oldWindows(); if (!okData(d)) throw new Error('données incomplètes'); lastJs = js; return d; }
const tidy = () => { S.settings = Object.assign(defaultSettings(), S.settings); S.collectes ||= []; S.events ||= []; S.recurring ||= []; S.debts ||= []; S.counts ||= []; S.posts ||= []; S.echos ||= []; S.goals ||= []; S.puts ||= []; openPacks(S); };
let saveKo = false; // dernier enregistrement refusé par l'appareil : ce qui est à l'écran est plus récent que ce qui est rangé
const shape = () => Object.keys(S).length + Object.keys(S.settings).length;
function load() {
  if (saveKo && S) return; // on ne revient jamais à la version d'avant (sauvegarde reprise ou appareils réunis, mémoire pleine)
  let kept = false; // déjà rangées sous la forme d'aujourd'hui : rien à réécrire, l'ouverture est plus rapide
  try { S = readStore(); kept = !!S && !fromOldApp(lastJs); }
  catch { // jamais effacées : elles sont mises à part avant de continuer
    S = null; const js = localStorage.getItem(KEY); lastJs = js;
    try { localStorage.setItem(BAD_KEY, js); } catch { frozen = true; }
    setTimeout(() => alert($x('Les données de cet appareil n\'ont pas pu être lues. Elles sont gardées à part, rien n\'est effacé. Restaurez votre dernière sauvegarde, ou demandez de l\'aide avant de continuer.')), 300);
  }
  // Nouvelle version de la démo : on la régénère, sauf si quelqu'un y a déjà saisi quelque chose (les vraies données ne sont jamais touchées)
  if (!S || (S.settings.demo && (S.settings.demoVersion || 0) < DEMO_VERSION && !(S.log || []).length)) { S = seedDemo(); kept = false; }
  const n = shape(); tidy(); if (!kept || n !== shape()) return save();
  langReset(); idxReset(); FIND.l = ''; snapNow();
}
function save() {
  langReset(); idxReset(); FIND.l = ''; if (frozen) return saveBar(true);
  if (otherSaved()) joinWindows(); // une autre fenêtre a enregistré entre-temps : on réunit, on n'écrase pas (sync.js)
  const js = toText(S);
  try { localStorage.setItem(KEY, js); lastJs = js; saveBar(false); }
  catch { saveBar(true); }
}
// Un enregistrement refusé par l'appareil (mémoire pleine ou bloquée) ne passe jamais inaperçu
function saveBar(bad) {
  saveKo = !!bad;
  let b = $('#save-bar'); if (!bad) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'save-bar'; b.setAttribute('role', 'alert'); document.body.appendChild(b); }
  b.innerHTML = $t`<span><b>Vos derniers changements ne sont pas enregistrés :</b> la mémoire de cet appareil est pleine ou bloquée. Envoyez une copie avant de fermer.</span><button class="btn gold sm" onclick="shareBackup()">Envoyer une copie</button>`;
}
// Place utilisée sur cet appareil (les navigateurs donnent environ 5 millions de caractères, la moitié sur iPhone)
function storeUse() { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += k.length + (localStorage.getItem(k) || '').length; } return n / (isIOS() ? 2.6e6 : 5.2e6); }
function defaultSettings() {
  return {
    name: 'FIZASOJO', fullName: 'Fikambanan\'i Zafin\'i Soga sy Joro', siege: 'Antananarivo', bank: 'Caisse d\'Épargne', accountNo: '', fee: 10000, phone: '',
    president: '', tresorier: '', demo: false, lastBackup: '',
    rules: { requireUpToDate: true, minMonths: 3, yearCap: 600000 },
    aides: DEFAULT_AIDES.map(a => ({ ...a }))
  };
}
const accounts = () => [
  { id: 'banque', name: S.settings.bank || 'Banque' },
  { id: 'caisse', name: 'Caisse (espèces)' },
  { id: 'mobile', name: 'Mobile Money' }
];
const accName = id => (accounts().find(a => a.id === id) || {}).name || '—';
// Index : retrouve les opérations d'une personne ou d'une activité sans relire toute la liste (refait à chaque enregistrement et à chaque écran)
let IDX = null;
function idxReset() { IDX = null; }
function idx() {
  if (IDX && IDX.tx === S.tx && IDX.n === S.tx.length) return IDX;
  IDX = { tx: S.tx, n: S.tx.length, member: new Map(), recur: new Map(), collecte: new Map(), link: new Map(), debt: new Map(), grp: new Map(), ob: new Map() };
  for (const t of S.tx) for (const f of ['member', 'recur', 'collecte', 'link', 'debt', 'grp']) if (t[f]) { const l = IDX[f].get(t[f]); if (l) l.push(t); else IDX[f].set(t[f], [t]); }
  return IDX;
}
const txOf = (f, id) => idx()[f].get(id) || [];
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const newest = (a, b) => cmp(b.date, a.date) || cmp(b.ref || '', a.ref || ''); // de la plus récente à la plus ancienne
const mById = id => S.members.find(m => m.id === id);
// Noms : le surnom (nom d'usage dans la famille) dans les listes, le nom officiel sur les documents
const callName = m => m ? $x(m.nick || m.name) : '—';
const optName = m => m.nick ? $t`${m.nick} (${m.name})` : $x(m.name);
const offName = m => m ? (m.nick ? $t`${m.name} (« ${m.nick} »)` : $x(m.name)) : '—';
// Texte de recherche d'une personne ou d'une opération, gardé jusqu'au prochain enregistrement
let FIND = { l: '', m: new WeakMap() };
function findText(o, f) { if (FIND.l !== LANG) FIND = { l: LANG, m: new WeakMap() }; let s = FIND.m.get(o); if (s === undefined) FIND.m.set(o, s = flat(f(o))); return s; }
const memberText = m => findText(m, m => [m.name, m.nick, m.foyer, m.role].filter(Boolean).flatMap(x => [x, $x(x)]).concat(m.phone || '', (m.phone || '').replace(/\D/g, '')).join(' '));
const cById = id => S.collectes.find(c => c.id === id);

function nextRef(type, date) {
  const p = { in: 'R', out: 'D', tr: 'V' }[type], y = date.slice(0, 4), re = new RegExp(`^${p}-${y}-(\\d+)$`);
  const max = S.tx.reduce((mx, t) => { const k = re.exec(t.ref || ''); return k ? Math.max(mx, +k[1]) : mx; }, 0);
  return `${p}-${y}-${String(max + 1).padStart(4, '0')}`;
}
// Plusieurs opérations à la fois : chacune a son numéro, un seul enregistrement
function addTxs(L) {
  const last = {};
  for (const t of L) { const k = t.type + t.date.slice(0, 4); t.id ||= uid(); t.ref = last[k] = last[k] ? last[k].replace(/\d+$/, n => String(+n + 1).padStart(4, '0')) : nextRef(t.type, t.date); S.tx.push(t); }
  save(); return L;
}
const addTx = t => addTxs([t])[0];

/* ---------- Comptabilité ---------- */
// Solde à une date (incluse), pour un compte ou tous
function balanceAt(date = '9999-12-31', acc) {
  let s = 0;
  for (const t of S.tx) {
    if (t.date > date) continue;
    if (t.type === 'tr') { if (acc) { if (t.account === acc) s -= t.amount; if (t.to === acc) s += t.amount; } continue; }
    if (acc && t.account !== acc) continue;
    s += t.type === 'in' ? t.amount : -t.amount;
  }
  return s;
}
const inPeriod = (t, p) => t.date >= p.from && t.date <= p.to;
const isOpening = t => !!t.opening;

/* ---------- Dettes et prêts : les calculs (écrans et formulaires dans dettes.js) ---------- */
// Argent emprunté ou prêté : il change les caisses, mais ce n'est ni une recette ni une dépense
const FAR = '9999-12-31', LOAN_IN = 'Emprunt', LOAN_OUT = 'Remboursement d\'emprunt', LENT_OUT = 'Prêt accordé', LENT_IN = 'Remboursement de prêt';
const isLoan = t => t.cat === LOAN_IN || t.cat === LOAN_OUT || t.cat === LENT_OUT || t.cat === LENT_IN;
const isLent = d => d.kind === 'pret'; // l'association a prêté ; dans tous les autres cas, c'est elle qui doit
const dById = id => S.debts.find(d => d.id === id);
const debtSum = (d, type, at) => txOf('debt', d.id).reduce((s, t) => s + (t.type === type && t.date <= at ? t.amount : 0), 0);
// Montant de départ : ce qui est entré ou sorti d'une caisse ce jour-là, ou la somme notée quand aucune caisse n'a changé
const debtTotal = (d, at = FAR) => (d.date <= at ? d.amount || 0 : 0) + debtSum(d, isLent(d) ? 'out' : 'in', at);
const debtPaid = (d, at = FAR) => debtSum(d, isLent(d) ? 'in' : 'out', at);
const debtRest = (d, at = FAR) => d.closed && d.closed.date <= at ? 0 : Math.max(0, debtTotal(d, at) - debtPaid(d, at));
const debtLate = (d, at) => !!d.due && d.due < (at || today()) && debtRest(d, at) > 0;
const openDebts = at => S.debts.filter(d => !isLent(d) && debtRest(d, at) > 0), openLent = at => S.debts.filter(d => isLent(d) && debtRest(d, at) > 0);
const owedTotal = at => openDebts(at).reduce((s, d) => s + debtRest(d, at), 0), lentTotal = at => openLent(at).reduce((s, d) => s + debtRest(d, at), 0);
function dayAdd(iso, n) { const d = toDate(iso); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
const dayDiff = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);

/* ---------- Cotisations : dû, versé, retard ---------- */
// Une personne de la famille n'est « membre » (avec obligations) que si member !== false (prépare l'arbre familial)
const isMember = m => m.member !== false;
const members = () => S.members.filter(isMember);
// Fin d'adhésion : sortie ou décès (une date incomplète compte dès son début)
const fullDate = s => !s ? '' : s.length === 4 ? s + '-01-01' : s.length === 7 ? s + '-01' : s;
const memberEnd = m => { const a = fullDate(m.left), b = fullDate(m.death); return a && b ? (a < b ? a : b) : a || b; };
const memberActive = (m, date) => isMember(m) && !!m.joined && m.joined <= date && (!memberEnd(m) || memberEnd(m) >= date);
// Repris d'un cahier : mois déjà payés avant d'utiliser l'application. Le calcul commence au mois suivant, et cet argent n'entre pas dans les caisses une deuxième fois
const paidBefore = m => m.paidTo && m.joined && m.paidTo >= ymOf(m.joined) ? m.paidTo : '';
const duesStart = m => paidBefore(m) ? ymAdd(m.paidTo, 1) : ymOf(m.joined);
// Nombre de mois de cotisation exigibles à une date (négatif : mois payés d'avance dans le cahier)
function duesSpan(m, date) {
  if (!isMember(m) || m.exempt || !m.joined || m.joined > date) return 0;
  const e = memberEnd(m), stopped = e && e < date;
  let end = ymOf(stopped ? e : date);
  if (m.plan === 'annuel' && !stopped) end = `${end.slice(0, 4)}-12`;
  return ymDiff(duesStart(m), end) + 1;
}
const monthsDue = (m, date) => Math.max(0, duesSpan(m, date));

/* Montant mensuel d'une cotisation (paramètres) ou d'une activité. Quand il change, les mois d'avant gardent l'ancien montant (« rates »),
   et ce qui était déjà payé d'avance à ce moment-là reste payé, comme écrit sur les reçus */
const rateNow = o => (o.fee ?? o.amount) || 0;
// Versement fait avant le changement : à l'ancien montant, sauf s'il a été fait depuis ce mois-là et correspond seulement au nouveau (changement noté en retard)
function paidOld(o, t, r) {
  if (t.date > r.on || (t.date === r.on && (t.ref || '') > (r.ref || ''))) return false;
  const from = ymAdd(r.to, 1); return !(ymOf(t.date) >= from && t.amount % rateAt(o, from) === 0 && t.amount % r.amount !== 0);
}
function rateAt(o, ym, t) { for (const r of o.rates || []) if (ym <= r.to || (t && paidOld(o, t, r))) return r.amount; return rateNow(o); }
const hasRates = o => !!(o.rates && o.rates.length), lastRate = o => hasRates(o) ? o.rates[o.rates.length - 1].to : '';
function rateSum(o, from, n) { if (!hasRates(o)) return n * rateNow(o); let s = 0; for (let i = 0; i < n; i++) s += rateAt(o, ymAdd(from, i)); return s; }
// Nouveau montant à partir d'un mois ; sans mois, c'est une correction qui vaut depuis le début
function setRate(o, n, from) {
  if (n === rateNow(o)) return; const k = o === S.settings ? 'fee' : 'amount';
  if (!from) delete o.rates;
  else {
    const to = ymAdd(from, -1), was = rateAt(o, to), on = today(), L = (o.rates || []).filter(r => r.to < to);
    if (was !== n) L.push({ to, amount: was, on, ref: S.tx.filter(x => x.type === 'in' && x.date === on).map(x => x.ref || '').sort().pop() || '' });
    if (L.length) o.rates = L; else delete o.rates;
  }
  o[k] = n;
}
// Mois couverts par des versements : chacun complète les mois dans l'ordre, au montant en vigueur quand il a été fait
function cover(o, start, pays) {
  const paid = pays.reduce((s, t) => s + t.amount, 0), f = rateNow(o);
  if (!hasRates(o)) return f ? { paid, covered: Math.floor(paid / f), rest: paid % f } : { paid, covered: 0, rest: 0 };
  let n = 0, rest = 0, ym = start; const last = lastRate(o), cost = [];
  for (const t of pays.slice().sort((a, b) => cmp(a.date, b.date) || cmp(a.ref || '', b.ref || ''))) {
    rest += t.amount;
    for (;;) { const x = rateAt(o, ym, t); if (rest < x || (!x && ym > last)) break; rest -= x; cost[n++] = x; ym = ymAdd(ym, 1); }
  }
  return { paid, covered: n, rest, cost };
}
// Situation après n mois exigibles : reste dû, avance, mois couverts
function duesState(o, start, n, pays) {
  const st = cover(o, start, pays), miss = Math.max(0, n - st.covered), left = rateSum(o, ymAdd(start, st.covered), miss);
  st.arrears = Math.max(0, left - st.rest);
  st.monthsLate = !st.arrears ? 0 : !hasRates(o) ? miss : Array.from({ length: miss }, (_, i) => rateAt(o, ymAdd(start, st.covered + i))).filter(Boolean).length;
  st.advance = miss ? 0 : st.rest + (st.cost ? st.cost.slice(n).reduce((s, x) => s + x, 0) : (st.covered - n) * rateNow(o));
  st.paidUntil = st.covered ? ymAdd(start, st.covered - 1) : null;
  return st;
}
function cotisStatus(m, date = today()) {
  const o = S.settings, span = duesSpan(m, date), start = m.joined ? duesStart(m) : ymOf(date);
  const st = duesState(o, start, Math.max(0, span), txOf('member', m.id).filter(t => t.type === 'in' && t.cat === 'Cotisation' && t.date <= date));
  if (paidBefore(m)) { st.paidUntil ||= m.paidTo; if (span < 0) st.advance += rateSum(o, ymAdd(start, span), -span); }
  return st;
}
// Un nouveau versement : les mois qu'il complète, à la suite de ce qui est déjà payé
function nextMonths(o, start, st, amt, date) {
  const a = ymAdd(start, st.covered), last = lastRate(o), t = { date, ref: '~' }; let n = 0, left = st.rest + amt;
  if (!hasRates(o)) n = rateNow(o) ? Math.floor(left / rateNow(o)) : 0;
  else for (; n < 1200; n++) { const ym = ymAdd(a, n), x = rateAt(o, ym, t); if (left < x || (!x && ym > last)) break; left -= x; }
  return { a, b: ymAdd(a, n - 1), n };
}
// Ce que coûtent les n prochains mois (un mois déjà commencé : seulement le reste)
const monthsCost = (o, start, st, n) => Math.max(0, rateSum(o, ymAdd(start, st.covered), n) - st.rest);
const coverText = x => x.n === 1 ? $t`Ce paiement couvre : ${ymLabel(x.a, true)}` : x.n ? $t`Ce paiement couvre ${x.n} mois : ${ymLabel(x.a, true)} → ${ymLabel(x.b, true)}` : $x('Paiement partiel : le mois sera complété au prochain versement');
const partLabel = x => x.n > 1 ? `${ymFr(x.a)} → ${ymFr(x.b)} (${x.n} mois)` : x.n ? ymFr(x.a, true) : 'versement partiel';
const cotisNext = (m, amt, date) => nextMonths(S.settings, duesStart(m), cotisStatus(m), amt, date);
function cotisParts(m, amt, date) { const x = cotisNext(m, amt, date); return { label: x.n ? `Cotisation ${partLabel(x)}` : 'Cotisation (versement partiel)', months: x.n }; }
// État d'un mois donné pour la grille annuelle : 'na' | 'paid' | 'partial' | 'late' | 'todo'
function cellState(o, startYm, endYm, ym, st, annual) {
  if (ym < startYm || (endYm && ym > endYm) || !rateAt(o, ym)) return 'na';
  const idx = ymDiff(startYm, ym);
  if (idx < st.covered) return 'paid';
  if (idx === st.covered && st.rest > 0) return 'partial';
  const dueNow = annual ? ym.slice(0, 4) <= today().slice(0, 4) : ym <= ymOf(today());
  return dueNow ? 'late' : 'todo';
}
function monthState(m, ym, st) {
  if (m.exempt || !m.joined || !isMember(m)) return 'na';
  const e = memberEnd(m), end = e ? ymOf(e) : '';
  if (ym >= ymOf(m.joined) && ym <= paidBefore(m) && !(end && ym > end)) return 'paid';
  return cellState(S.settings, duesStart(m), end, ym, st, m.plan === 'annuel');
}

/* ---------- Activités mensuelles obligatoires (participation réclamée chaque mois) ---------- */
const rById = id => (S.recurring || []).find(r => r.id === id);
const recConcerned = (r, m) => isMember(m) && !!m.joined && !m.exemptCollectes && (r.scope !== 'select' || (r.members || []).includes(m.id));
const recMembers = r => S.members.filter(m => recConcerned(r, m));
const recStart = (r, m) => ymOf(m.joined) > r.start ? ymOf(m.joined) : r.start;
function recEnd(r, m) { let e = r.end || ''; const me = memberEnd(m); if (me && (!e || ymOf(me) < e)) e = ymOf(me); return e; }
function recMonthsDue(r, m, date) {
  if (!recConcerned(r, m) || m.joined > date) return 0;
  const start = recStart(r, m), e = recEnd(r, m), end = e && e < ymOf(date) ? e : ymOf(date);
  return Math.max(0, ymDiff(start, end) + 1);
}
const recStatus = (r, m, date = today()) => duesState(r, recStart(r, m), recMonthsDue(r, m, date), txOf('member', m.id).filter(t => t.type === 'in' && t.recur === r.id && t.date <= date));
const recNext = (r, m, amt, date) => nextMonths(r, recStart(r, m), recStatus(r, m), amt, date);
function recParts(r, m, amt, date) { const x = recNext(r, m, amt, date); return { label: `${r.title} — ${partLabel(x)}`, months: x.n }; }
const recCell = (r, m, ym, st) => cellState(r, recStart(r, m), recEnd(r, m), ym, st, false);

/* ---------- Collectes (contributions aux activités) ---------- */
const collecteHas = (c, m) => c.scope === 'select' ? (c.members || []).includes(m.id) : memberActive(m, c.date) && !m.exemptCollectes;
const collecteMembers = c => S.members.filter(m => collecteHas(c, m));
const contribPaid = (c, mid, date = '9999-12-31') => txOf('member', mid).reduce((s, t) => s + (t.type === 'in' && t.collecte === c.id && t.date <= date ? t.amount : 0), 0);
function collecteStatus(c) {
  const ms = collecteMembers(c), exp = ms.length * c.amount;
  const got = txOf('collecte', c.id).reduce((s, t) => s + (t.type === 'in' ? t.amount : 0), 0);
  const payers = ms.filter(m => contribPaid(c, m.id) >= c.amount).length;
  return { members: ms, expected: exp, received: got, payers, rate: exp ? Math.min(1, got / exp) : 0 };
}

/* ---------- Obligations : tout ce qu'un membre doit ---------- */
function obligations(m, date = today()) {
  const memo = idx().ob, key = m.id + '|' + date + '|' + LANG; if (memo.has(key)) return memo.get(key);
  const cs = cotisStatus(m, date), items = [];
  if (cs.arrears > 0) items.push({ kind: 'Cotisation', label: $t`Cotisations en retard (${cs.monthsLate} mois)`, amount: cs.arrears });
  for (const r of S.recurring || []) {
    if (!recConcerned(r, m)) continue;
    const rs = recStatus(r, m, date);
    if (rs.arrears > 0) items.push({ kind: 'Mensuelle', id: r.id, label: $t`${r.title} (${rs.monthsLate} mois)`, amount: rs.arrears });
  }
  for (const c of S.collectes) {
    if (c.closed || c.date > date) continue; // clôturée : plus de paiement attendu
    if (!collecteHas(c, m)) continue;
    const rest = c.amount - contribPaid(c, m.id, date);
    if (rest > 0) items.push({ kind: 'Activité', id: c.id, label: c.title, amount: rest, due: c.date });
  }
  const r = { cotis: cs, items, total: items.reduce((s, i) => s + i.amount, 0) };
  memo.set(key, r); return r;
}

/* ---------- Aides de solidarité : barème et règles ---------- */
const aidesOf = (mid, year) => txOf('member', mid).filter(t => t.type === 'out' && t.cat === 'Aide de solidarité' && (!year || t.date.startsWith(year)));
function eligibility(m, amount, date = today()) {
  const r = S.settings.rules, notes = [], ob = obligations(m, date);
  const seniority = ymDiff(ymOf(m.joined), ymOf(date));
  if (r.requireUpToDate && ob.total > 0) notes.push($t`Pas à jour : ${ar(ob.total)} restant dû`);
  if (r.minMonths && seniority < r.minMonths) notes.push($t`Ancienneté ${Math.max(0, seniority)} mois (minimum ${r.minMonths})`);
  const y = date.slice(0, 4), promised = S.debts.filter(d => d.kind === 'aide' && d.member === m.id && d.date.startsWith(y)).reduce((s, d) => s + debtRest(d), 0);
  const already = aidesOf(m.id, y).reduce((s, t) => s + t.amount, 0) + promised;
  if (r.yearCap && already + amount > r.yearCap) notes.push($t`Plafond annuel dépassé : déjà ${ar(already)} reçus ou promis sur ${ar(r.yearCap)}`);
  return { ok: notes.length === 0, notes, already };
}

/* ---------- Arbre familial : liens, dates de vie ---------- */
// rank : ordre des naissances donné sans les dates (page publique)
const byBirth = (a, b) => a.rank !== undefined ? a.rank - b.rank : (a.birth || '9999').localeCompare(b.birth || '9999') || callName(a).localeCompare(callName(b));
const parentsOf = p => [p.father, p.mother].map(mById).filter(Boolean);
const childrenOf = p => S.members.filter(x => x.father === p.id || x.mother === p.id).sort(byBirth);
const spousesOf = p => (p.spouses || []).map(mById).filter(Boolean);
const siblingsOf = p => S.members.filter(x => x.id !== p.id && ((p.father && x.father === p.father) || (p.mother && x.mother === p.mother))).sort(byBirth);
const deceased = p => !!(p.deceased || p.death);
function ancestorsOf(id) { const out = new Set(), st = [id]; while (st.length) { const p = mById(st.pop()); if (!p) continue; for (const q of [p.father, p.mother]) if (q && !out.has(q)) { out.add(q); st.push(q); } } return out; }
function descendantsOf(id) { const out = new Set(), st = [id]; while (st.length) { const cur = st.pop(); for (const c of S.members) if ((c.father === cur || c.mother === cur) && !out.has(c.id)) { out.add(c.id); st.push(c.id); } } return out; }
// Dates de vie : « 1932 », « 03/1932 » ou « 12/03/1932 » (souvent on ne connaît que l'année)
function parseLife(s) {
  s = (s || '').trim(); if (!s) return ''; let k;
  if ((k = /^(\d{4})$/.exec(s))) return k[1];
  if ((k = /^(\d{1,2})[\/.-](\d{4})$/.exec(s))) return `${k[2]}-${pad(k[1])}`;
  if ((k = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s))) return `${k[3]}-${pad(k[2])}-${pad(k[1])}`;
  if (/^\d{4}-\d{2}(-\d{2})?$/.test(s)) return s;
  return null;
}
const lifeInput = s => !s ? '' : s.length === 4 ? s : s.length === 7 ? `${s.slice(5)}/${s.slice(0, 4)}` : fdate(s);
const fmtLife = s => !s ? '' : s.length === 4 ? s : s.length === 7 ? dloc(toDate(s + '-01'), { month: 'long', year: 'numeric' }) : fdateL(s);
function lifeSpan(p) {
  const f = p.gender === 'F', b = p.birth ? p.birth.slice(0, 4) : '', d = p.death ? p.death.slice(0, 4) : '';
  if (deceased(p)) return b || d ? `${b || '?'} – ${d || '?'}` : (f ? 'décédée' : 'décédé');
  return b ? $t`${f ? 'née' : 'né'} en ${b}` : '';
}

/* ---------- Téléphone & partage ---------- */
function waNumber(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 10 && d.startsWith('0')) d = '261' + d.slice(1);
  if (d.length === 9) d = '261' + d;
  return d;
}
async function shareText(text, title, phone, exact) {
  // Démonstration : le message le dit, et il ne s'ouvre jamais directement sur le numéro d'une personne
  if (S.settings.demo && !exact) { text = $t`EXEMPLE — données fictives\n${text}`; phone = ''; }
  if (exact !== 2) text = text.split('\n').map($x).join('\n'); title = $x(title); // 2 : texte écrit par une personne, envoyé tel quel
  const n = waNumber(phone);
  if (n) { window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, '_blank'); return; }
  if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  toast('Texte copié : collez-le dans WhatsApp ou Messenger');
}
