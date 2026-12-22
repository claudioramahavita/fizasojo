/* ===== FIZASOJO — socle : utilitaires, données, règles de gestion ===== */
'use strict';
const KEY = 'asso-famille-v2';
const DEMO_VERSION = 6;

/* ---------- Utilitaires ---------- */
const uid = () => Math.random().toString(36).slice(2, 10);
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NF = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const num = n => NF.format(Math.round(n || 0));
const ar = n => num(n) + '\u00a0Ar';
const arS = n => (n > 0 ? '+' : n < 0 ? '−' : '') + ar(Math.abs(n));
const compact = n => Math.abs(n) >= 1e6 ? (n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + '\u00a0M' : Math.abs(n) >= 1e3 ? Math.round(n / 1e3) + '\u00a0k' : num(n);
const parseAmt = v => parseInt(String(v).replace(/\D/g, ''), 10) || 0;
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const fdate = s => s ? toDate(s).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
const fdateL = s => s ? dloc(toDate(s), { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const ymOf = s => s.slice(0, 7);
const ymAdd = (ym, k) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + k, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const ymDiff = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
const ymLabel = (ym, long) => dloc(toDate(ym + '-01'), { month: long ? 'long' : 'short', year: 'numeric' });
const ymFr = (ym, long) => toDate(ym + '-01').toLocaleDateString('fr-FR', { month: long ? 'long' : 'short', year: 'numeric' }); // pour les libellés enregistrés, toujours en français
const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(new Date(y, m, 0).getDate())}`; };
const initials = n => n.trim().split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
const orgInitials = () => initials(S.settings.fullName || S.settings.name); // lettres du logo : « FZ » pour Fikambanan'i Zafin'i…
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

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
  in: ['Cotisation', 'Activité mensuelle', 'Contribution activité', 'Don', 'Intérêts bancaires', 'Autre recette'],
  out: ['Aide de solidarité', 'Participation de l\'association', 'Dépense d\'activité', 'Frais bancaires', 'Frais de retrait / transfert', 'Frais de déplacement', 'Frais de parking', 'Achats & fournitures', 'Transport', 'Autre dépense']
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
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch { S = null; }
  // Nouvelle version de la démo : on la régénère (les vraies données ne sont jamais touchées)
  if (!S || !S.members || (S.settings && S.settings.demo && (S.settings.demoVersion || 0) < DEMO_VERSION)) S = seedDemo();
  S.settings = Object.assign(defaultSettings(), S.settings);
  S.collectes ||= []; S.events ||= []; S.recurring ||= [];
  save();
}
function save() { langReset(); localStorage.setItem(KEY, JSON.stringify(S)); }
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
const mById = id => S.members.find(m => m.id === id);
// Noms : le surnom (nom d'usage dans la famille) dans les listes, le nom officiel sur les documents
const callName = m => m ? $x(m.nick || m.name) : '—';
const optName = m => m.nick ? $t`${m.nick} (${m.name})` : $x(m.name);
const offName = m => m ? (m.nick ? $t`${m.name} (« ${m.nick} »)` : $x(m.name)) : '—';
const memberText = m => [m.name, m.nick, m.foyer, m.role].filter(Boolean).flatMap(x => [x, $x(x)]).concat(m.phone || '').join(' ').toLowerCase();
const cById = id => S.collectes.find(c => c.id === id);

function nextRef(type, date) {
  const p = { in: 'R', out: 'D', tr: 'V' }[type], y = date.slice(0, 4), re = new RegExp(`^${p}-${y}-(\\d+)$`);
  const max = S.tx.reduce((mx, t) => { const k = re.exec(t.ref || ''); return k ? Math.max(mx, +k[1]) : mx; }, 0);
  return `${p}-${y}-${String(max + 1).padStart(4, '0')}`;
}
function addTx(t) { t.id = uid(); t.ref = nextRef(t.type, t.date); S.tx.push(t); save(); return t; }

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

/* ---------- Cotisations : dû, versé, retard ---------- */
// Une personne de la famille n'est « membre » (avec obligations) que si member !== false (prépare l'arbre familial)
const isMember = m => m.member !== false;
const members = () => S.members.filter(isMember);
// Fin d'adhésion : sortie ou décès (une date incomplète compte dès son début)
const fullDate = s => !s ? '' : s.length === 4 ? s + '-01-01' : s.length === 7 ? s + '-01' : s;
const memberEnd = m => { const a = fullDate(m.left), b = fullDate(m.death); return a && b ? (a < b ? a : b) : a || b; };
const memberActive = (m, date) => isMember(m) && !!m.joined && m.joined <= date && (!memberEnd(m) || memberEnd(m) >= date);
// Nombre de mois de cotisation exigibles à une date
function monthsDue(m, date) {
  if (!isMember(m) || m.exempt || !m.joined || m.joined > date) return 0;
  const start = ymOf(m.joined), e = memberEnd(m), stopped = e && e < date;
  let end = ymOf(stopped ? e : date);
  if (m.plan === 'annuel' && !stopped) end = `${end.slice(0, 4)}-12`;
  return Math.max(0, ymDiff(start, end) + 1);
}
const cotisPaid = (m, date = '9999-12-31') => S.tx.reduce((s, t) => s + (t.type === 'in' && t.cat === 'Cotisation' && t.member === m.id && t.date <= date ? t.amount : 0), 0);
function cotisStatus(m, date = today()) {
  const fee = S.settings.fee || 0, due = monthsDue(m, date) * fee, paid = cotisPaid(m, date), diff = paid - due;
  const covered = fee ? Math.floor(paid / fee) : 0;
  const paidUntil = covered ? ymAdd(ymOf(m.joined), covered - 1) : null;
  return { due, paid, arrears: Math.max(0, -diff), advance: Math.max(0, diff), monthsLate: fee ? Math.ceil(Math.max(0, -diff) / fee) : 0, covered, paidUntil };
}
// État d'un mois donné pour la grille annuelle : 'na' | 'paid' | 'partial' | 'late' | 'todo'
function cellState(startYm, endYm, ym, st, unit, annual) {
  if (ym < startYm || (endYm && ym > endYm)) return 'na';
  const idx = ymDiff(startYm, ym);
  if (idx < st.covered) return 'paid';
  if (idx === st.covered && st.paid % unit > 0) return 'partial';
  const dueNow = annual ? ym.slice(0, 4) <= today().slice(0, 4) : ym <= ymOf(today());
  return dueNow ? 'late' : 'todo';
}
function monthState(m, ym, st) {
  if (m.exempt || !m.joined || !isMember(m)) return 'na';
  const e = memberEnd(m);
  return cellState(ymOf(m.joined), e ? ymOf(e) : '', ym, st, S.settings.fee || 1, m.plan === 'annuel');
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
const recPaid = (r, mid, date = '9999-12-31') => S.tx.reduce((s, t) => s + (t.type === 'in' && t.recur === r.id && t.member === mid && t.date <= date ? t.amount : 0), 0);
function recStatus(r, m, date = today()) {
  const due = recMonthsDue(r, m, date) * r.amount, paid = recPaid(r, m.id, date), diff = paid - due, covered = r.amount ? Math.floor(paid / r.amount) : 0;
  return { due, paid, arrears: Math.max(0, -diff), advance: Math.max(0, diff), monthsLate: r.amount ? Math.ceil(Math.max(0, -diff) / r.amount) : 0, covered, paidUntil: covered ? ymAdd(recStart(r, m), covered - 1) : null };
}
const recCell = (r, m, ym, st) => cellState(recStart(r, m), recEnd(r, m), ym, st, r.amount || 1, false);

/* ---------- Collectes (contributions aux activités) ---------- */
const collecteMembers = c => S.members.filter(m => c.scope === 'select' ? (c.members || []).includes(m.id) : memberActive(m, c.date) && !m.exemptCollectes);
const contribPaid = (c, mid, date = '9999-12-31') => S.tx.reduce((s, t) => s + (t.type === 'in' && t.collecte === c.id && t.member === mid && t.date <= date ? t.amount : 0), 0);
function collecteStatus(c) {
  const ms = collecteMembers(c), exp = ms.length * c.amount;
  const got = S.tx.reduce((s, t) => s + (t.type === 'in' && t.collecte === c.id ? t.amount : 0), 0);
  const payers = ms.filter(m => contribPaid(c, m.id) >= c.amount).length;
  return { members: ms, expected: exp, received: got, payers, rate: exp ? Math.min(1, got / exp) : 0 };
}

/* ---------- Obligations : tout ce qu'un membre doit ---------- */
function obligations(m, date = today()) {
  const cs = cotisStatus(m, date), items = [];
  if (cs.arrears > 0) items.push({ kind: 'Cotisation', label: $t`Cotisations en retard (${cs.monthsLate} mois)`, amount: cs.arrears });
  for (const r of S.recurring || []) {
    if (!recConcerned(r, m)) continue;
    const rs = recStatus(r, m, date);
    if (rs.arrears > 0) items.push({ kind: 'Mensuelle', id: r.id, label: $t`${r.title} (${rs.monthsLate} mois)`, amount: rs.arrears });
  }
  for (const c of S.collectes) {
    if (c.date > date && !c.open) continue;
    if (!collecteMembers(c).some(x => x.id === m.id)) continue;
    const rest = c.amount - contribPaid(c, m.id, date);
    if (rest > 0) items.push({ kind: 'Activité', id: c.id, label: c.title, amount: rest, due: c.date });
  }
  return { cotis: cs, items, total: items.reduce((s, i) => s + i.amount, 0) };
}

/* ---------- Aides de solidarité : barème et règles ---------- */
const aidesOf = (mid, year) => S.tx.filter(t => t.type === 'out' && t.cat === 'Aide de solidarité' && t.member === mid && (!year || t.date.startsWith(year)));
function eligibility(m, amount, date = today()) {
  const r = S.settings.rules, notes = [], ob = obligations(m, date);
  const seniority = ymDiff(ymOf(m.joined), ymOf(date));
  if (r.requireUpToDate && ob.total > 0) notes.push($t`Pas à jour : ${ar(ob.total)} restant dû`);
  if (r.minMonths && seniority < r.minMonths) notes.push($t`Ancienneté ${Math.max(0, seniority)} mois (minimum ${r.minMonths})`);
  const already = aidesOf(m.id, date.slice(0, 4)).reduce((s, t) => s + t.amount, 0);
  if (r.yearCap && already + amount > r.yearCap) notes.push($t`Plafond annuel dépassé : déjà ${ar(already)} reçus sur ${ar(r.yearCap)}`);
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
  text = text.split('\n').map($x).join('\n'); title = $x(title);
  const n = waNumber(phone);
  if (n) { window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, '_blank'); return; }
  if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  toast('Texte copié : collez-le dans WhatsApp ou Messenger');
}
