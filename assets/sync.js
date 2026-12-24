/* ===== Stockage : sur cet appareil (hors ligne) ou Google Drive (copie centrale) ; transfert et sauvegarde par fichier ===== */
'use strict';
Object.assign(IC, {
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  cloud: '<path d="M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 8.5 4.5 4.5 0 0 1 17.5 18z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  sync: '<path d="M20 12a8 8 0 0 1-14.3 4.9"/><path d="M4 12a8 8 0 0 1 14.3-4.9"/><path d="M18.5 3v4.2h-4.2"/><path d="M5.5 21v-4.2h4.2"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'
});
PAGES.splice(PAGES.findIndex(p => p[0] === 'parametres'), 0, ['sauvegarde', 'Stockage & sauvegarde', 'cloud']);

const SAFE_KEY = 'asso-famille-avant-restauration', ST_KEY = 'asso-famille-stockage', GK = 'asso-famille-google';
// Réglage propre à cet appareil (jamais copié ailleurs) : où sont les données, fichier central, dernière synchronisation
const ST = Object.assign({ mode: 'local', fileId: '', fileName: '', sum: '', baseRev: 0, logH: '', last: '', email: '', conflict: false, err: '', device: '' },
  (() => { try { return JSON.parse(localStorage.getItem(ST_KEY)) || {}; } catch { return {}; } })());
if (!ST.device) ST.device = uid();
const stSave = () => localStorage.setItem(ST_KEY, JSON.stringify(ST));
const gd = () => { const g = (S.settings.gdrive ||= { clientId: '', folderId: '' }); g.clientId ||= SITE.googleClientId; return g; };
const dt = iso => iso ? new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}h${pad(d.getMinutes())}`; };
const slug = s => (s || 'famille').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\W+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
const backupName = (ext = 'json') => `${isMg() ? 'kopia' : 'sauvegarde'}-${slug(S.settings.name)}-${stamp()}.${ext}`;
const devName = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 'téléphone' : 'ordinateur';
const backupJson = () => JSON.stringify(Object.assign({}, S, { savedAt: new Date().toISOString(), savedBy: (curUser() || {}).name || '' }));
function backupInfo(d) {
  const last = (d.tx || []).reduce((m, t) => t.date > m ? t.date : m, '');
  return $t`${(d.members || []).length} personnes · ${(d.tx || []).length} opérations${last ? $t` · dernière opération datée du ${fdate(last)}` : ''}${d.savedAt ? $t` · enregistré le ${dt(d.savedAt)}` : ''}${d.savedBy ? $t` par ${esc(d.savedBy)}` : ''}`;
}
function markBackup(how, ref) { S.settings.lastBackup = today(); logAdd('Sauvegarde', 'backup', ref || '', how); save(); renderNav(); }

/* ---------- Fichier : télécharger, envoyer depuis le téléphone, restaurer (change d'appareil, d'ordinateur ou de serveur) ---------- */
async function exportBackup() { download(backupName(), await backupFile('application/json')); markBackup('Fichier de sauvegarde téléchargé sur cet appareil'); toast('Sauvegarde téléchargée : gardez ce fichier en lieu sûr'); }
async function shareBackup() {
  // Les téléphones n'acceptent pas toujours l'envoi d'un .json : on essaie, sinon on envoie le même contenu en .txt
  if (backPh && phRefs().length > 5) toast('Préparation de la sauvegarde…');
  const b = await backupFile('application/json'), files = [new File([b], backupName(), { type: 'application/json' }), new File([b], backupName('txt'), { type: 'text/plain' })];
  const f = navigator.canShare ? files.find(x => { try { return navigator.canShare({ files: [x] }); } catch { return false; } }) : null;
  if (!f) { toast('Envoi direct impossible sur cet appareil : le fichier est téléchargé à la place'); return exportBackup(); }
  BACK = f; return sendBackup();
}
let BACK = null; // fichier prêt à partir
async function sendBackup() {
  try { await navigator.share({ files: [BACK], title: $t`Sauvegarde ${S.settings.name}`, text: $t`Sauvegarde de ${S.settings.name} : à ouvrir dans l'application, page « Stockage & sauvegarde », avec « Ouvrir un fichier reçu »` }); BACK = null; closeModal(); markBackup('Fichier de sauvegarde envoyé depuis cet appareil'); toast('Fichier envoyé'); }
  catch (e) {
    if (e.name === 'NotAllowedError') return sheet('Votre sauvegarde est prête', $t`<p>Elle est complète, avec les photos (${mega(BACK.size)}). Touchez « Envoyer » pour choisir où l'envoyer.</p>`, $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="sendBackup()">${ic('share')} Envoyer</button>`); // préparation trop longue : le téléphone demande un nouveau toucher
    if (e.name !== 'AbortError') toast('Envoi impossible : utilisez « Télécharger »');
  }
}
function importBackup(inp) {
  const f = inp.files[0]; inp.value = ''; if (!f) return;
  f.text().then(t => { let d; try { d = JSON.parse(t); if (!d.members || !d.tx || !d.settings) throw 0; } catch { return toast('Ce fichier n\'est pas une sauvegarde valide'); } askRestore(d, `fichier « ${f.name} »`); });
}
function askReplace() { // askRestore (reunir.js) : même association, on propose d'abord de réunir
  const { d, from, medias } = window._restore || {}; if (!d) return;
  sheet('Restaurer une sauvegarde', $t`${realData(S) && !sameRoot(d) ? $t`<div class="alert wa" style="margin-top:0">Ces données n'ont pas la même origine que celles de cet appareil : elles ne peuvent pas être réunies.</div>` : ''}<div class="alert wa" style="margin-top:0">Les données de cet appareil vont être <b>remplacées</b> par celles de la sauvegarde${ST.mode === 'drive' ? ', puis envoyées sur Google Drive comme nouvelle copie centrale' : ''}. Une copie des données actuelles est gardée sur cet appareil : vous pourrez revenir en arrière.</div>
    <div class="card" style="padding:12px;margin-bottom:10px"><div class="small muted">Sauvegarde (${esc(from)})</div><b>${esc(d.settings.name)}</b><div class="small">${backupInfo(d)}${medias.length ? $t` · ${medias.length} photo(s)` : ''}</div>${(d.users || []).some(u => u.active !== false) ? $t`<div class="small" style="margin-top:4px">Protégée par des comptes : il faudra entrer un code PIN de cette sauvegarde.</div>` : ''}</div>
    <div class="card" style="padding:12px"><div class="small muted">Données actuelles de cet appareil</div><b>${esc(S.settings.name)}</b><div class="small">${backupInfo(S)}</div></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="doRestore()">Remplacer par la sauvegarde</button>`);
}
// Copie des données actuelles avant de les remplacer. Sans cette copie, on ne remplace rien
function safeCopy(who = (curUser() || {}).name || '') {
  try { localStorage.setItem(SAFE_KEY, toText(Object.assign({}, S, { savedAt: new Date().toISOString(), savedBy: who }))); return true; }
  catch { toast('Mémoire pleine : impossible de garder une copie des données actuelles. Téléchargez d\'abord une sauvegarde.'); return false; }
}
function doRestore() {
  const { d, from, medias } = window._restore || {}; if (!d) return;
  const who = (curUser() || {}).name || '';
  if (!safeCopy(who)) return;
  auditPause(() => { pubKeep(S.settings, d.settings); S = d; delete S.savedAt; delete S.savedBy; save(); load(); });
  logAdd('Restauration', 'backup', '', `Données remplacées par la sauvegarde (${from})`, (who ? 'Restauré par ' + who + ' · ' : '') + inFr(() => backupInfo(d)).replace(/<[^>]+>/g, ''));
  if (ST.mode === 'drive') { ST.baseRev = -1; stSave(); }
  if (page === 'bienvenue') { setEntry('membres'); page = 'dashboard'; location.hash = page; } // reprise faite depuis la page d'accueil : on entre dans l'application
  persistLog(); verKeep(S); window._restore = null; closeModal(); render(); toast('Données restaurées'); if (medias && medias.length) mUnpack(medias);
}
function undoRestore() {
  let d; try { d = fromText(localStorage.getItem(SAFE_KEY)); } catch { d = null; }
  if (!d || !d.members) return toast('Aucune copie de sécurité sur cet appareil');
  window._restore = { d, from: 'copie gardée avant le dernier remplacement', medias: [] }; askReplace();
}

/* ---------- Google Drive : connexion ---------- */
const GD = { token: '', exp: 0, client: null, cid: '', cb: null, ecb: null }, GD_API = 'https://www.googleapis.com/drive/v3', GD_UP = 'https://www.googleapis.com/upload/drive/v3/files';
try { const t = JSON.parse(sessionStorage.getItem(GK)); if (t && t.exp > Date.now()) Object.assign(GD, { token: t.token, exp: t.exp }); } catch { /* rien */ }
const FF = 'id,name,version,md5Checksum,modifiedTime,trashed,appProperties';
const gdOriginOk = () => location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
const tokenOk = () => !!GD.token && Date.now() < GD.exp - 60000;
function gdLoad() {
  return new Promise((ok, ko) => {
    if (window.google && google.accounts && google.accounts.oauth2) return ok();
    if (!navigator.onLine) return ko(new Error('Pas de connexion internet'));
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    const no = () => { clearTimeout(to); s.remove(); ko(new Error(NET_KO)); }, to = setTimeout(no, 30000);
    s.onload = () => { clearTimeout(to); ok(); }; s.onerror = no; document.head.appendChild(s);
  });
}
// Ouvre la fenêtre Google (uniquement après un geste de l'utilisateur : un bouton) ; le jeton dure une heure
function gdToken(prompt) {
  if (!prompt && tokenOk()) return Promise.resolve(GD.token);
  const t0 = Date.now(), cid = gd().clientId; if (!cid) return Promise.reject(new Error('Collez d\'abord l\'identifiant Google (page Stockage & sauvegarde)'));
  if (!gdOriginOk()) return Promise.reject(new Error('Google Drive demande une adresse en https : ouvrez l\'application à son adresse en ligne'));
  return gdLoad().then(() => new Promise((ok, ko) => {
    // Le navigateur n'ouvre une fenêtre que juste après un toucher : si Google a mis longtemps à charger (réseau lent), il faut toucher encore une fois
    if (Date.now() - t0 > 1000 && navigator.userActivation && !navigator.userActivation.isActive) return ko(new Error('Google est prêt : touchez encore une fois'));
    if (!GD.client || GD.cid !== cid) {
      GD.client = google.accounts.oauth2.initTokenClient({ client_id: cid, scope: 'https://www.googleapis.com/auth/drive.file', callback: r => GD.cb(r), error_callback: e => GD.ecb(e) });
      GD.cid = cid;
    }
    // La première fois, choisir le compte et taper son mot de passe prend du temps ; une réponse qui arrive après la limite sert quand même
    let late = false; const to = setTimeout(() => { late = true; ko(new Error('Connexion à Google trop longue : réessayez')); }, ST.email ? 120000 : 300000);
    GD.cb = r => {
      clearTimeout(to); if (late && prompt) return; if (r.error) return ko(new Error(gdWhy(r.error) || $t`Google : ${r.error_description || r.error}`));
      GD.token = r.access_token; GD.exp = Date.now() + (r.expires_in || 3600) * 1000; sessionStorage.setItem(GK, JSON.stringify({ token: GD.token, exp: GD.exp })); ok(GD.token); if (late) syncNow(false);
    };
    GD.ecb = e => { clearTimeout(to); ko(new Error(e && e.type === 'popup_closed' ? ST.email ? 'Connexion à Google annulée' : 'Connexion à Google annulée. Si Google a montré une erreur, son explication est plus bas sur la page Stockage & sauvegarde' : 'La fenêtre de Google n\'a pas pu s\'ouvrir : touchez encore une fois, ou autorisez les fenêtres pop-up pour cette adresse')); };
    const o = { prompt: prompt || '' }; if (ST.email && prompt !== 'select_account') Object.assign(o, { hint: ST.email, login_hint: ST.email });
    GD.client.requestAccessToken(o);
  }));
}
// Les refus de Google les plus courants à la première connexion, dits simplement
const GD_WHY = [
  [/has not been used|is disabled|accessNotConfigured/i, 'Google Drive API n\'est pas encore activée dans votre projet Google (étape 5 du guide) : activez-la, attendez quelques minutes, puis réessayez'],
  [/storage quota/i, 'Votre Google Drive est plein : libérez de la place, puis réessayez'],
  [/access_denied/i, 'Accès refusé : recommencez, et acceptez l\'accès dans la fenêtre de Google']
];
const gdWhy = m => (GD_WHY.find(([re]) => re.test(m)) || [])[1];
function gdForget() { try { if (GD.token && window.google && google.accounts) google.accounts.oauth2.revoke(GD.token, () => {}); } catch { /* rien */ } Object.assign(GD, { token: '', exp: 0 }); sessionStorage.removeItem(GK); }
// Sur un téléphone, le réseau peut être affiché sans passer : on n'attend pas plus de 3 minutes, et on l'explique simplement
const NET_KO = 'Réseau trop faible : vos changements restent sur cet appareil et partiront plus tard';
async function gdFetch(url, opt = {}, retry = true) {
  const tk = await gdToken(), ac = new AbortController(), to = setTimeout(() => ac.abort(), 180000);
  let r, txt;
  try { r = await fetch(url, Object.assign({}, opt, { signal: ac.signal, headers: Object.assign({ Authorization: 'Bearer ' + tk }, opt.headers || {}) })); txt = await r.text(); }
  catch { throw new Error(NET_KO); } finally { clearTimeout(to); }
  if (r.status === 401 && retry) { Object.assign(GD, { token: '', exp: 0 }); sessionStorage.removeItem(GK); return gdFetch(url, opt, false); }
  if (!r.ok) { let m = ''; try { m = JSON.parse(txt).error.message; } catch { /* rien */ } throw new Error(gdWhy(m) || `Google Drive a refusé la demande (erreur ${r.status}${m ? ' : ' + m : ''})`); }
  return { json: async () => JSON.parse(txt) };
}
async function gdWho() { try { const a = await (await gdFetch(`${GD_API}/about?fields=user(emailAddress)`)).json(); ST.email = (a.user || {}).emailAddress || ''; stSave(); } catch { /* facultatif */ } }
async function gdFolder() {
  const g = gd();
  if (g.folderId) { try { const f = await (await gdFetch(`${GD_API}/files/${g.folderId}?fields=id,trashed`)).json(); if (!f.trashed) return g.folderId; } catch { /* dossier supprimé ou autre compte : on le cherche */ } }
  const q = new URLSearchParams({ q: "mimeType='application/vnd.google-apps.folder' and appProperties has { key='famille' and value='dossier' } and trashed=false", fields: 'files(id)', spaces: 'drive' });
  const found = (await (await gdFetch(`${GD_API}/files?${q}`)).json()).files || [];
  g.folderId = found.length ? found[0].id : (await (await gdFetch(`${GD_API}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: `${S.settings.name} — application`, mimeType: 'application/vnd.google-apps.folder', appProperties: { famille: 'dossier' } }) })).json()).id;
  return g.folderId;
}
async function gdUpload(id, json, meta) {
  const body = new FormData();
  body.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
  body.append('file', json instanceof Blob ? json : new Blob([json], { type: 'application/json' }));
  return (await gdFetch(`${GD_UP}${id ? '/' + id : ''}?uploadType=multipart&fields=${FF}`, { method: id ? 'PATCH' : 'POST', body })).json();
}

/* ---------- Google Drive : copie centrale et synchronisation ---------- */
const SYNC = { busy: false, timer: 0 };
const sumOf = f => f.md5Checksum || f.version || f.modifiedTime || '';
const lastLogH = () => { const L = S.log || []; return L.length ? L[L.length - 1].h : ''; };
const dataRev = () => (S.meta || {}).rev || 0;
const localDirty = () => dataRev() !== ST.baseRev;
const dsId = () => ((S.meta ||= {}).uid ||= uid());
const realData = d => !d.settings.demo && ((d.tx || []).length > 0 || (d.members || []).length > 0);
const sameData = (a, b) => ['tx', 'debts', 'members', 'collectes', 'recurring', 'events', 'counts', 'posts', 'echos', 'goals', 'puts'].every(k => JSON.stringify(a[k] || []) === JSON.stringify(b[k] || []));
const appProps = () => ({ famille: 'donnees', ds: dsId(), rev: String(dataRev()), par: ((curUser() || {}).name || '').slice(0, 40), appareil: devName() });
const modalOpen = () => $('#modal').classList.contains('open');
async function gdDataFile() {
  if (ST.fileId) {
    try { const f = await (await gdFetch(`${GD_API}/files/${ST.fileId}?fields=${FF}`)).json(); if (!f.trashed) return f; }
    catch (e) { if (!/erreur 404/.test(e.message)) throw e; }
  }
  const q = new URLSearchParams({ q: "appProperties has { key='famille' and value='donnees' } and trashed=false", orderBy: 'modifiedTime desc', fields: `files(${FF})`, spaces: 'drive', pageSize: '10' });
  return ((await (await gdFetch(`${GD_API}/files?${q}`)).json()).files || [])[0] || null;
}
async function gdDownload(f) {
  const d = await (await gdFetch(`${GD_API}/files/${f.id}?alt=media`)).json();
  if (!d || !d.members || !d.tx || !d.settings) throw new Error('La copie centrale sur Google Drive n\'est pas lisible');
  return openPacks(d);
}
function stDone(f) { if (f.id !== ST.fileId) ST.ph = []; /* autre copie centrale : ses photos sont à renvoyer */ Object.assign(ST, { fileId: f.id, fileName: f.name || ST.fileName, sum: sumOf(f), baseRev: dataRev(), logH: lastLogH(), last: new Date().toISOString(), conflict: false, err: '' }); stSave(); baseSet(); }
async function gdPush(f) {
  const meta = { appProperties: appProps() };
  if (!f) Object.assign(meta, { name: `donnees-${slug(S.settings.name)}.json`, parents: [await gdFolder()], mimeType: 'application/json', description: `Données de l'application « ${S.settings.name} ». Ne pas modifier à la main.` });
  const r = await gdUpload(f && f.id, JSON.stringify(Object.assign({}, S, { savedAt: new Date().toISOString(), savedBy: (curUser() || {}).name || '' })), meta);
  rawSave(); stDone(r); return r;
}
// La copie centrale remplace les données de cet appareil ; les lignes du journal faites ici sont gardées
function adopt(d, all) { // all : rien n'est écarté ici, les versions déjà envoyées par fichier restent connues
  const mine = S.log || [], g0 = Object.assign({}, gd()), m0 = S.meta;
  auditPause(() => { S = d; if (all && S.meta) S.meta.seen = seenBoth(m0, S.meta); delete S.savedAt; delete S.savedBy; const g = gd(); g.clientId ||= g0.clientId; g.folderId ||= g0.folderId; logMerge(mine); save(); load(); });
}
async function gdPull(f, d) {
  d = d || await gdDownload(f);
  const remoteH = (d.log || []).length ? d.log[d.log.length - 1].h : '';
  adopt(d, true); stDone(f);
  if (lastLogH() !== remoteH) await gdPush(f); // on renvoie le journal complété des actions faites ici
}

// Plusieurs appareils ont travaillé chacun de leur côté (même sans connexion) : on réunit leurs changements fiche par fiche.
// Base = la dernière version que cet appareil et Google Drive avaient en commun.
const BASE_KEY = 'asso-famille-base', MERGE_KEYS = ['tx', 'debts', 'members', 'collectes', 'recurring', 'events', 'counts', 'posts', 'echos', 'goals', 'puts', 'users', 'handovers'], PINF = ['salt', 'pin', 'len'];
const QUIET = ['_at', 'lastLogin', 'lastBackup', 'gdrive', 'demoVersion', 'storage', 'publicPages', 'pubOnline', 'pubLive', 'pubFile', 'fam', 'famKids']; // champs techniques : jamais signalés
function baseSet() { try { localStorage.setItem(BASE_KEY, toText(Object.assign({}, S, { log: undefined, savedAt: undefined, savedBy: undefined }))); } catch { localStorage.removeItem(BASE_KEY); } }
function baseGet() { try { return fromText(localStorage.getItem(BASE_KEY)); } catch { return null; } }
const mjs = x => x === undefined ? '' : !x || typeof x !== 'object' ? JSON.stringify(x) : JSON.stringify(Object.keys(x).filter(k => k !== 'lastLogin' && x[k] !== undefined).sort().map(k => [k, x[k]])); // l'ordre des champs ne compte pas : il change selon l'appareil qui a réuni
const byHand = x => mjs(Object.assign({}, x, { ref: undefined, refWas: undefined, _at: undefined })); // sans le numéro de pièce, que l'application change seule quand deux appareils ont donné le même
const fieldName = f => f === '#pin' ? 'code PIN' : ['father', 'mother', 'spouses'].includes(f) ? 'liens familiaux' : f === 'member' ? 'membre' : FL[f] ? FL[f][0] : f;
const fieldVal = (f, x) => x === undefined || x === null || x === '' ? '—' : FL[f] && FL[f][1] ? FL[f][1](x) : typeof x === 'object' ? '…' : String(x);
const descOf = (k, x) => k === 'users' ? `compte de ${x.name}` : k === 'handovers' ? `passation à ${x.toName}` : audDesc(k, x);
// Même fiche modifiée des deux côtés : chaque champ modifié est gardé ; si le même champ a changé des deux côtés, la modification la plus récente l'emporte
// Votes d'une assemblée comptés sur deux appareils : réunis question par question, dans le même ordre des deux côtés
function mergeVotes(b, m, t, newer) {
  const at = (L, id) => (L || []).find(x => x.id === id), J = JSON.stringify, rank = id => { const i = (b || []).findIndex(x => x.id === id); return i < 0 ? 1e6 : i; };
  return [...new Set([...(m || []), ...(t || [])].map(x => x.id))].sort((x, y) => rank(x) - rank(y) || cmp(x, y)).map(id => { const B = at(b, id), M = at(m, id), T = at(t, id); if (!M || !T) return B && J(B) === J(M || T) ? null : M || T; return J(M) === J(B) ? T : J(T) === J(B) ? M : at(newer, id) || T; }).filter(Boolean);
}
function mergeRec(b, m, t) {
  const am = m._at || m.at || '', at = t._at || t.at || '', newer = am === at ? (JSON.stringify(m) > JSON.stringify(t) ? m : t) : am > at ? m : t, o = {}, clash = new Set(), keys = new Set([...Object.keys(t), ...Object.keys(m), ...Object.keys(b || {})]);
  const val = (r, f) => f !== '#pin' && !b && (r || {})[f] === '' ? undefined : JSON.stringify(f === '#pin' ? PINF.map(x => (r || {})[x]) : (r || {})[f]); // sans version commune, un champ rempli d'un seul côté est gardé
  const fields = [...keys].filter(f => !PINF.includes(f)); if (PINF.some(f => keys.has(f))) fields.push('#pin');
  for (const f of fields) {
    const jb = val(b, f), jm = val(m, f), jt = val(t, f), src = jm === jt || jm === jb ? t : jt === jb ? m : newer;
    if (f === 'votes' && jm !== jt && jm !== jb && jt !== jb) { o.votes = mergeVotes((b || {}).votes, m.votes, t.votes, newer.votes); continue; }
    if (jm !== jt && jm !== jb && jt !== jb && !QUIET.includes(f)) clash.add(f === '#pin' || !FL[f] ? fieldName(f) : `${fieldName(f)} : « ${fieldVal(f, src[f])} » gardé, « ${fieldVal(f, (src === m ? t : m)[f])} » écarté`);
    if (f === '#pin') PINF.forEach(x => { if (src[x] !== undefined) o[x] = src[x]; }); else if (src[f] !== undefined) o[f] = src[f];
  }
  return { o, clash: [...clash] };
}
// union = pas de version commune connue (deux appareils jamais synchronisés) : tout ce qui existe d'un côté ou de l'autre est gardé
// facts = ce que disent les deux journaux (reunir.js) : une fiche supprimée ne revient pas, même si la version commune est trop ancienne pour la connaître, et on sait si une modification suit l'autre
const GONE_KEPT = 'Supprimée sur un appareil mais modifiée sur un autre : elle est gardée. Supprimez-la à nouveau si besoin.';
function mergeData(base, mine, theirs, union, facts) {
  const data = Object.assign({}, theirs), notes = [], stats = { mine: 0, theirs: 0, both: 0 }, mineNew = new Set();
  delete data.savedAt; delete data.savedBy; data.meta = Object.assign({}, theirs.meta, { seen: seenBoth(mine.meta, theirs.meta) }); data.log = (theirs.log || []).slice();
  for (const k of MERGE_KEYS) {
    const say = k !== 'echos', map = d => new Map((d[k] || []).map(x => [x.id, x])), // une réaction changée deux fois n'encombre pas le journal
      Bm = map(base), Mm = map(mine), Tm = map(theirs), res = [];
    for (const id of new Set([...Tm.keys(), ...Mm.keys(), ...Bm.keys()])) {
      const b = Bm.get(id), m = Mm.get(id), t = Tm.get(id); if (m && t && JSON.stringify(m) === JSON.stringify(t)) { res.push(t); continue; } // pareille des deux côtés : presque toutes
      const jb = mjs(b), jm = mjs(m), jt = mjs(t);
      let pick; const fm = facts && (facts.mine.get(k + '|' + id) || {}), ft = facts && (facts.theirs.get(k + '|' + id) || {}), am = m && (m._at || m.at || (fm || {}).last) || '', at = t && (t._at || t.at || (ft || {}).last) || '';
      if (facts && !b && !m !== !t) { // d'un seul côté, et inconnue de la version commune : nouvelle, ou supprimée par l'autre ?
        const [f, o, x] = m ? [ft, fm, m] : [fm, ft, t];
        if (f.gone && !(o.at || []).includes(Date.parse(f.last))) { // l'autre ne l'a jamais su ; s'il l'a su, il l'a gardée exprès
          if (o.hand ? f.at.includes(Date.parse(o.hand)) : f.last > (x._at || x.at || '')) { stats[m ? 'theirs' : 'mine']++; continue; } // supprimée en connaissant la dernière saisie
          if (say) notes.push({ k, id, desc: descOf(k, x), why: GONE_KEPT });
        }
      }
      const knew = (f, w) => !w || (f.at || []).some(x => Math.abs(x - Date.parse(w)) < 2000); // la version la plus récente a-t-elle été faite en connaissant l'autre ?
      if (union && facts && m && t && jm !== jt && am !== at && knew(am > at ? fm : ft, am > at ? at : am)) { pick = am > at ? m : t; stats[am > at ? 'mine' : 'theirs']++; }
      else if (jm === jt || jm === jb) { pick = t; if (jm !== jt) stats.theirs++; }
      else if (jt === jb) { pick = m; stats.mine++; if (m && !b && k === 'tx') mineNew.add(id); }
      else if (b && (!m || !t) && byHand(m || t) === byHand(b)) stats[m ? 'theirs' : 'mine']++; // supprimée d'un côté, seulement renumérotée de l'autre : elle reste supprimée
      else if (!m || !t) { pick = m || t; stats.both++; if (say) notes.push({ k, id, desc: descOf(k, pick), why: GONE_KEPT }); }
      else { const r = mergeRec(b, m, t); pick = r.o; stats.both++; if (r.clash.length && (!union || facts) && say) notes.push({ k, id, desc: descOf(k, pick), why: `Modifiée sur deux appareils : la modification la plus récente est gardée. ${r.clash.join(' · ')}` }); }
      if (pick && m && t && (m.lastLogin || t.lastLogin)) { const ll = [m.lastLogin, t.lastLogin].filter(Boolean).sort().pop(); if (pick.lastLogin !== ll) pick = Object.assign({}, pick, { lastLogin: ll }); }
      if (pick) res.push(pick);
    }
    data[k] = res;
  }
  const live = new Set(data.posts.map(p => p.id)); data.echos = data.echos.filter(e => live.has(e.post)); // publication supprimée : ses réponses aussi
  // Un versement noté sur un appareil pour une dette supprimée sur l'autre : la fiche de la dette est gardée
  const kept = new Set(data.debts.map(d => d.id));
  for (const t of data.tx) if (t.debt && !kept.has(t.debt)) {
    const d = [mine, theirs, base].map(x => (x.debts || []).find(y => y.id === t.debt)).find(Boolean); if (!d) continue;
    kept.add(d.id); data.debts.push(d); notes.push({ k: 'debts', id: d.id, desc: descOf('debts', d), why: 'Supprimée sur un appareil, mais une opération y est liée sur un autre : elle est gardée. Supprimez-la à nouveau si besoin.' });
  }
  const st = mergeRec(base.settings || {}, mine.settings || {}, theirs.settings || {}); data.settings = st.o; pubMerge(base.settings || {}, mine.settings || {}, theirs.settings || {}, data.settings);
  if (mjs(mine.settings) !== mjs(base.settings) && mjs(mine.settings) !== mjs(theirs.settings)) stats.mine++;
  if (st.clash.length && !union) notes.push({ k: 'settings', id: '', desc: 'Paramètres de l\'association', why: `Modifiés sur deux appareils : la modification la plus récente est gardée. ${st.clash.join(' · ')}` });
  if (mjs(mine.recovery) !== mjs(theirs.recovery) && mjs(theirs.recovery) === mjs(base.recovery)) data.recovery = mine.recovery;
  return { data, notes, stats, mineNew };
}
// Deux appareils hors connexion ont pu donner le même numéro de pièce : celui fait ici prend le numéro suivant, l'ancien reste écrit sur la pièce
function fixRefs(mineNew) {
  const out = [], count = {};
  S.tx.forEach(t => { if (t.ref) count[t.ref] = (count[t.ref] || 0) + 1; });
  for (const t of S.tx) if (mineNew.has(t.id) && count[t.ref] > 1) { count[t.ref]--; t.refWas = t.ref; t.ref = nextRef(t.type, t.date); count[t.ref] = 1; out.push(t); }
  return out;
}
/* ---------- Deux fenêtres ouvertes sur le même appareil (application installée et Chrome, deux onglets…) ---------- */
function joinNotes(notes, renum) {
  notes.forEach(n => logAdd('Synchronisation', n.k, n.id, n.k === 'settings' ? n.desc : `Fiche « ${n.desc} »`, n.why));
  renum.forEach(t => logAdd('Synchronisation', 'tx', t.id, `N° de pièce changé : ${t.refWas} → ${t.ref} · ${t.label}`, 'Ce numéro avait aussi été donné sur un autre appareil pendant que les deux travaillaient sans connexion. L\'ancien numéro reste écrit sur la pièce.'));
}
// Au moment d'enregistrer, une autre fenêtre a enregistré depuis notre dernière lecture : les deux saisies sont réunies
function joinWindows() {
  const js = localStorage.getItem(KEY), old = fromOldApp(js); let other, base;
  // Fenêtre d'avant la version 14 : elle ne connaît pas nos dernières saisies, leur absence n'est pas une suppression
  try { other = fromText(js); base = old ? { settings: other.settings, recovery: other.recovery } : fromText(lastJs); } catch { return; }
  if (!okData(other) || !old && !okData(base)) return;
  if (!!other.settings.demo !== !!S.settings.demo) { if (S.settings.demo) { S = other; tidy(); SNAP = snapOf(); } return; } // l'exemple ne se mélange jamais aux vraies données
  const mineLog = S.log || [], rev = Math.max(dataRev(), (other.meta || {}).rev || 0) + 1, r = inFr(() => mergeData(base, S, other, old));
  S = r.data; tidy(); idxReset(); logMerge(mineLog); joinNotes(r.notes, fixRefs(r.mineNew));
  if (old) { logAdd('Synchronisation', 'storage', '', 'Deux fenêtres réunies sur cet appareil', 'L\'une était restée ouverte dans l\'ancienne version de l\'application. Une fiche supprimée entre-temps a pu revenir : vérifiez.'); oldWindows(); }
  S.meta = Object.assign(S.meta || {}, { rev, changed: new Date().toISOString() }); SNAP = snapOf();
}
// Reprend ce que l'autre fenêtre a enregistré ; ici, rien n'est en attente : chaque changement est enregistré aussitôt
function catchUp() {
  if (!otherSaved()) return false;
  if (fromOldApp(localStorage.getItem(KEY))) { save(); return true; } // réunies par joinWindows
  try { S = readStore(); } catch { return false; }
  tidy(); langReset(); idxReset(); SNAP = snapOf(); return true;
}
let drawLater = false; // une fenêtre de saisie est ouverte : l'écran derrière sera remis à jour à sa fermeture
function otherWindow() {
  try { Object.assign(ST, JSON.parse(localStorage.getItem(ST_KEY)) || {}); } catch { /* réglage illisible : on garde le nôtre */ }
  if (catchUp()) { if (modalOpen()) drawLater = true; else render(); }
}
window.addEventListener('storage', e => { if (e.key === KEY || e.key === ST_KEY) otherWindow(); });
window.addEventListener('pageshow', e => { if (e.persisted) otherWindow(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) otherWindow(); });

async function gdMerge(f, d, base, union) {
  const mineRev = dataRev(), mineLog = S.log || [], r = inFr(() => mergeData(base, S, d, union)), a = f.appProperties || {}, { mine, theirs, both } = r.stats;
  let renum = [];
  auditPause(() => {
    S = r.data; logMerge(mineLog); renum = fixRefs(r.mineNew);
    Object.assign(S.meta, { rev: Math.max(mineRev, (d.meta || {}).rev || 0) + 1, changed: new Date().toISOString() });
    save(); load();
  });
  joinNotes(r.notes, renum);
  const real = union || both || (mine && theirs), from = a.par ? ` · dernier envoi sur le Drive : ${a.par}${a.appareil ? ' (' + a.appareil + ')' : ''}` : '';
  if (union) logAdd('Synchronisation', 'storage', f.id, 'Deux versions réunies (cet appareil et Google Drive)', `${mine} fiche(s) seulement ici, ${theirs} seulement sur Google Drive, ${both} différente(s) des deux côtés (la plus récente est gardée). La version d'avant est gardée en copie sur cet appareil.${from}`);
  else if (real) logAdd('Synchronisation', 'storage', f.id, 'Changements de cet appareil et de Google Drive réunis', `${mine + both} changement(s) d'ici, ${theirs + both} venant de Google Drive${from}`);
  rawSave(); await gdPush(f);
  if (!theirs && !both && !union) return '';
  const n = renum.length + r.notes.length;
  return (real ? $t`Changements réunis avec Google Drive : ${mine + both} d'ici, ${theirs + both} d'un autre appareil` : $t`Données mises à jour depuis Google Drive${a.par ? $t` (changées par ${a.par})` : ''}`) + (n ? $t` · ${n} point(s) à vérifier dans le journal` : '');
}
async function syncNow(manual) {
  if (ST.mode !== 'drive' || SYNC.busy) return;
  if (hasUsers() && !curUser()) return;
  if (!navigator.onLine) { if (manual) toast('Hors connexion : les changements restent sur cet appareil et partiront au retour de la connexion'); return chipRefresh(); }
  if (!manual && (!tokenOk() || ST.conflict)) return chipRefresh();
  SYNC.busy = true; ST.err = ''; chipRefresh();
  let msg = '', pulled = false;
  try {
    if (!tokenOk()) await gdToken();
    if (!ST.email) await gdWho();
    const f = await gdDataFile(), ds = f && (f.appProperties || {}).ds;
    if (!f) {
      if (S.settings.demo && !confirm($x('Les données de cet appareil sont celles de la démonstration. Les mettre quand même sur Google Drive comme copie centrale ?'))) { msg = 'Rien n\'a été envoyé : démarrez d\'abord avec vos vraies données'; }
      else {
        await gdPush(null);
        logAdd('Stockage', 'storage', ST.fileId, 'Copie centrale créée sur Google Drive', `${ST.fileName}${ST.email ? ' · ' + ST.email : ''}`); rawSave(); await gdPush({ id: ST.fileId });
        msg = 'Vos données sont sur Google Drive : c\'est maintenant la copie centrale';
      }
    } else if (f.id !== ST.fileId || !ST.sum || (ds && ds !== dsId())) {
      // Première fois sur cet appareil, ou données d'une autre origine : on ne remplace rien sans demander
      const d = await gdDownload(f);
      if (S.settings.demo || !realData(S) || sameData(S, d)) { await gdPull(f, d); pulled = true; msg = 'Données reprises depuis Google Drive'; }
      else { SYNC.busy = false; return conflictFound(f, d, true, manual); }
    } else {
      const theirs = sumOf(f) !== ST.sum, mine = localDirty();
      if (!theirs && !mine && lastLogH() === ST.logH) msg = manual ? 'Déjà à jour' : '';
      else if (!theirs) { await gdPush(f); msg = manual ? 'Changements envoyés sur Google Drive' : ''; }
      else if (!mine) {
        if (!manual && modalOpen()) return; // une fenêtre est ouverte : on attend la prochaine fois
        await gdPull(f); pulled = true; const a = f.appProperties || {};
        msg = $t`Données mises à jour depuis Google Drive${a.par ? $t` (changées par ${a.par}${a.appareil ? $t` sur un ${a.appareil}` : ''})` : ''}`;
      } else {
        // Les deux côtés ont changé : on réunit les changements (sans base commune, on demande quelle version garder)
        if (!manual && modalOpen()) return;
        const d = await gdDownload(f), base = baseGet();
        if (!base || (base.meta || {}).uid !== (d.meta || {}).uid) { SYNC.busy = false; return conflictFound(f, d, false, manual); }
        msg = (await gdMerge(f, d, base)) || (manual ? 'Changements envoyés sur Google Drive' : ''); pulled = true;
      }
    }
    if (!ST.conflict) await pubSync(); // la page publique suit les données et la décision de l'administrateur
  } catch (e) { ST.err = e.message || 'Échec de la synchronisation'; stSave(); if (manual) toast(ST.err); }
  finally { SYNC.busy = false; chipRefresh(); }
  if (pulled || ['sauvegarde', 'publique'].includes(page)) render();
  if (msg) (manual ? toast : toastNext)(msg); if (!ST.err && !ST.conflict) mSync(); // les photos partent après les données
}
function conflictFound(f, d, first, manual) {
  window._conf = { f, d, first }; ST.conflict = true; stSave(); chipRefresh();
  if (!manual && modalOpen()) return toast('Deux versions différentes des données : touchez l\'indicateur Google Drive pour choisir');
  askConflict();
}
function askConflict() {
  const c = window._conf; if (!c) return syncNow(true);
  const a = c.f.appProperties || {}, same = !!(c.d.meta || {}).uid && (c.d.meta || {}).uid === dsId();
  sheet('Deux versions différentes', $t`<div class="alert wa" style="margin-top:0">${c.first ? 'Google Drive contient déjà des données, et cet appareil aussi.' : 'Des changements ont été faits sur cet appareil, et la copie centrale sur Google Drive a aussi changé entre-temps (sur un autre appareil).'} ${same ? 'Elles viennent des mêmes données de départ : vous pouvez les réunir.' : 'Choisissez la version à garder.'} Rien n'est perdu : la version écartée est gardée en copie.</div>
    <div class="card" style="padding:12px;margin-bottom:10px"><div class="small muted">Copie centrale sur Google Drive · modifiée le ${dt(c.f.modifiedTime)}${a.par ? $t` par ${esc(a.par)}` : ''}${a.appareil ? ' (' + esc(a.appareil) + ')' : ''}</div><b>${esc(c.d.settings.name)}</b><div class="small">${backupInfo(c.d)}</div></div>
    <div class="card" style="padding:12px"><div class="small muted">Cet appareil (${devName()})${ST.last ? $t` · dernière synchronisation le ${dt(ST.last)}` : ''}</div><b>${esc(S.settings.name)}</b><div class="small">${backupInfo(S)}</div></div>
    ${same ? $t`<button type="button" class="store on" style="margin-top:12px;width:100%" onclick="resolveConflict('both')"><span class="store-i">${ic('sync')}</span><span class="store-t"><b>Réunir les deux versions <span class="pill ok xs">Conseillé</span></b><small>Tout ce qui a été saisi des deux côtés est gardé. Si une même fiche a été modifiée des deux côtés, la modification la plus récente est gardée. Une fiche supprimée d'un seul côté peut revenir : vérifiez ensuite.</small></span></button>` : ''}`,
    $t`<button class="btn sec" onclick="closeModal()">Décider plus tard</button><button class="btn sec" onclick="resolveConflict('drive')">Prendre la version du Drive</button><button class="btn ${same ? 'sec' : 'pri'}" onclick="resolveConflict('mine')">Garder celle de cet appareil</button>`);
}
async function resolveConflict(which) {
  const c = window._conf; if (!c || (hasUsers() && !curUser())) return;
  if (!navigator.onLine) return toast('Pas de connexion internet');
  closeModal(); SYNC.busy = true; chipRefresh();
  try {
    if (which === 'mine') {
      const k = await gdUpload('', JSON.stringify(c.d), { name: `copie-avant-remplacement-${stamp()}.json`, parents: [await gdFolder()], mimeType: 'application/json', appProperties: { famille: 'copie' } });
      logMerge(c.d.log || []);
      logAdd('Synchronisation', 'storage', c.f.id, 'Deux versions : celle de cet appareil est gardée', `L'autre version est gardée sur Google Drive : ${k.name}`);
      const t = c.d.settings, s = S.settings; if (t.pubFile) Object.assign(s, { pubFile: t.pubFile, pubLive: !!t.pubLive, pubOnline: !!s.pubOnline && t.pubOnline !== false }); // une page coupée ailleurs reste coupée
      const fam = famNewest(s.fam, t.fam); if (fam) s.fam = fam;
      await gdPush(c.f); toast('Version de cet appareil gardée et envoyée sur Google Drive');
    } else if (which === 'both') {
      if (!safeCopy()) return;
      toast(await gdMerge(c.f, c.d, {}, true));
    } else {
      if (!safeCopy()) return;
      adopt(c.d); stDone(c.f);
      logAdd('Synchronisation', 'storage', c.f.id, 'Deux versions : celle de Google Drive est reprise', 'La version de cet appareil est gardée en copie (Stockage & sauvegarde → Annuler le dernier remplacement)');
      await gdPush(c.f); toast('Version du Drive reprise ; celle de cet appareil est gardée en copie');
    }
    window._conf = null;
  } catch (e) { ST.err = e.message; stSave(); toast(e.message); }
  finally { SYNC.busy = false; chipRefresh(); render(); }
}
function syncSoon() { if (ST.mode !== 'drive') return; chipRefresh(); clearTimeout(SYNC.timer); SYNC.timer = setTimeout(() => syncNow(false), 2500); }
function syncAuto() { if (ST.mode !== 'drive') return; chipRefresh(); if (navigator.onLine) { gdLoad().catch(() => {}); syncNow(false); } }
// Juste après le code PIN (un geste de l'utilisateur) : si internet est là, on se reconnecte à Google et on synchronise
function syncLogin() {
  if (ST.mode !== 'drive' || !navigator.onLine) return chipRefresh();
  if (tokenOk()) return syncNow(false);
  if (!gd().clientId || !gdOriginOk()) return chipRefresh();
  gdToken().then(() => syncNow(false), () => chipRefresh()); // fenêtre Google refermée : on reste sur l'appareil, l'indicateur invite à synchroniser
}
function syncClick() {
  if (ST.conflict && window._conf) return askConflict();
  if (!navigator.onLine) return toast('Hors connexion : les changements restent sur cet appareil et partiront au retour de la connexion');
  syncNow(true);
}

/* ---------- Changer de stockage ---------- */
function setStorage(mode) {
  if (mode === ST.mode) return mode === 'drive' ? syncNow(true) : undefined;
  if (mode === 'drive') {
    if (!gdOriginOk()) return toast('Google Drive demande une adresse en https : ouvrez l\'application à son adresse en ligne');
    if (!gd().clientId) { toast('Collez d\'abord l\'identifiant Google (plus bas sur cette page)'); const el = $('#gd_setup'); if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } return; }
    if (!navigator.onLine) return toast('Il faut une connexion internet pour relier Google Drive');
    Object.assign(ST, { mode: 'drive', conflict: false, err: '' }); stSave(); // on garde le lien avec la copie centrale : les changements faits entre-temps seront réunis
    logAdd('Stockage', 'storage', '', `Ce ${devName()} utilise Google Drive comme copie centrale`); persistLog();
    render(); syncNow(true);
  } else {
    if (!confirm($x('Garder les données sur cet appareil seulement ? Elles restent ici, et la dernière copie reste sur votre Google Drive. Cet appareil ne se synchronisera plus.') + (S.settings.pubLive ? '\n\n' + $x('La page publique restera en ligne : coupez-la d\'abord si vous ne voulez plus la montrer.') : ''))) return;
    Object.assign(ST, { mode: 'local', conflict: false, err: '' }); stSave(); window._conf = null;
    logAdd('Stockage', 'storage', '', `Ce ${devName()} garde les données sur l'appareil seulement (Google Drive arrêté)`); persistLog();
    render(); toast('Stockage : cet appareil seulement');
  }
}
async function gdSwitchAccount() {
  if (!navigator.onLine) return toast('Pas de connexion internet');
  if (!confirm($x('Utiliser un autre compte Google ? Cet appareil cherchera la copie centrale dans ce compte, ou l\'y créera. Si l\'identifiant Google a été créé pour un seul compte, les autres seront refusés.') + (S.settings.pubLive ? '\n\n' + $x('La page publique du compte actuel sera d\'abord coupée.') : ''))) return;
  if (S.settings.pubLive) { S.settings.pubOnline = false; try { await gdToken(); await pubSync(); } catch (e) { render(); return toast(e.message); } S.settings.pubFile = ''; }
  gdForget();
  try { await gdToken('select_account'); } catch (e) { return toast(e.message); }
  Object.assign(ST, { email: '', fileId: '', fileName: '', sum: '', conflict: false, err: '', ph: [] }); stSave(); gd().folderId = '';
  logAdd('Stockage', 'storage', '', 'Compte Google changé pour la copie centrale'); persistLog();
  syncNow(true);
}
function saveGdId() {
  const id = (v('gd_id') || '').trim();
  if (id && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) return toast('L\'identifiant doit se terminer par .apps.googleusercontent.com');
  if (id !== gd().clientId) { gdForget(); GD.client = null; }
  gd().clientId = id;
  logAdd('Stockage', 'settings', '', id ? 'Identifiant Google enregistré' : 'Identifiant Google retiré'); save(); render(); toast('Enregistré');
}
function copyGdId() { navigator.clipboard.writeText(gd().clientId).then(() => toast('Identifiant copié'), () => toast('Copie impossible : sélectionnez l\'identifiant à la main')); }
function shareGdId() { shareText($t`Identifiant Google de l'application ${S.settings.name}, à coller dans « Stockage & sauvegarde » :\n${gd().clientId}`, 'Identifiant Google', '', true); }

/* ---------- Copies datées sur Google Drive ---------- */
async function gdSave() {
  if (!navigator.onLine) return toast('Pas de connexion internet : réessayez quand la connexion revient');
  toast('Envoi d\'une copie datée vers Google Drive…');
  try {
    const f = await gdUpload('', backupJson(), { name: backupName(), parents: [await gdFolder()], mimeType: 'application/json', appProperties: { famille: 'copie' } });
    markBackup(`Copie datée envoyée sur Google Drive : ${f.name}`, f.id); render(); toast('Copie datée enregistrée sur Google Drive');
  } catch (e) { toast(e.message || 'Échec de l\'envoi'); }
}
async function gdRestore() {
  if (!navigator.onLine) return toast('Pas de connexion internet');
  try {
    toast('Recherche des copies…');
    const q = new URLSearchParams({ q: `'${await gdFolder()}' in parents and trashed=false and mimeType='application/json'`, orderBy: 'createdTime desc', pageSize: '40', fields: 'files(id,name,createdTime,appProperties)' });
    const files = ((await (await gdFetch(`${GD_API}/files?${q}`)).json()).files || []).filter(f => !['donnees', 'public'].includes((f.appProperties || {}).famille));
    sheet('Récupérer une copie datée', files.length ? $t`<p class="muted" style="margin:-4px 0 12px">Choisissez la copie à récupérer (la plus récente en haut).</p><div class="grid" style="gap:6px">${files.map(f => $t`<button class="btn sec block" style="justify-content:space-between;text-align:left" data-n="${esc(f.name)}" onclick="gdPick('${f.id}',this.dataset.n)"><span style="overflow:hidden;text-overflow:ellipsis">${esc(f.name)}</span><span class="small muted nowrap">${dt(f.createdTime)}</span></button>`).join('')}</div>` : $t`<div class="empty">Aucune copie datée dans le dossier de l'application.</div>`, '');
  } catch (e) { toast(e.message); }
}
async function gdPick(id, name) {
  try { const d = await (await gdFetch(`${GD_API}/files/${id}?alt=media`)).json(); if (!d.members || !d.tx || !d.settings) throw new Error('Ce fichier n\'est pas une sauvegarde valide'); window._restore = { d: openPacks(d), from: `Google Drive : ${name}`, medias: [] }; askReplace(); }
  catch (e) { toast(e.message); }
}

/* ---------- Indicateur (menu, barre du haut) ---------- */
const SST = { local: ['ne', 'Sur cet appareil'], busy: ['go', 'Synchronisation…'], conflict: ['ko', 'Deux versions à régler'], new: ['wa', 'Google Drive à connecter'], offline: ['ne', 'Hors connexion · à jour'],
  'offline-pending': ['wa', 'Hors connexion · à envoyer'], error: ['ko', 'Synchronisation impossible'], weak: ['wa', 'Réseau trop faible pour l\'instant'], pending: ['wa', 'Changements à envoyer'], recheck: ['ne', 'Connecté · à mettre à jour'], ok: ['ok', 'Google Drive à jour'] };
function syncState() {
  if (ST.mode !== 'drive') return 'local';
  if (SYNC.busy) return 'busy';
  if (ST.conflict) return 'conflict';
  if (!ST.sum) return navigator.onLine ? 'new' : 'offline-pending';
  if (!navigator.onLine) return localDirty() ? 'offline-pending' : 'offline';
  if (ST.err) return ST.err === NET_KO ? 'weak' : 'error';
  if (localDirty()) return 'pending';
  return tokenOk() ? 'ok' : 'recheck'; // la connexion Google a expiré : on ne sait pas si d'autres appareils ont changé les données
}
function chipRefresh() {
  const s = syncState(), [c, l] = SST[s], bi = $('#backup-info'), mt = $('#mtop-sync'), sb = $('#side-btns'), da = $('#dash-alerts');
  if (da) { const h = dashAlerts(); if (da.innerHTML !== h) { da.innerHTML = h; if (typeof pruneActions === 'function') pruneActions(da); } }
  if (bi) bi.innerHTML = ST.mode === 'drive' ? $t`<button class="sync-chip ${c}" onclick="syncClick()"><i></i><span><b>${l}</b><small>${ST.last ? $t`Dernière synchro : ${dt(ST.last)}` : 'Jamais synchronisé'}</small></span></button>`
    : S.settings.lastBackup ? $t`Données sur cet appareil · dernière sauvegarde : <b>${fdate(S.settings.lastBackup)}</b>` : $t`Données sur cet appareil · <b style="color:#f3b8b8">aucune sauvegarde</b>`;
  if (mt) mt.innerHTML = ST.mode === 'drive' ? $t`<button class="icon-btn sync-ic ${c} ${s === 'busy' ? 'spin' : ''}" onclick="syncClick()" aria-label="${l}" title="${l}">${ic(s === 'busy' ? 'sync' : 'cloud')}<i></i></button>` : '';
  if (sb) sb.innerHTML = (ST.mode === 'drive' ? $t`<button class="btn glass sm" onclick="syncClick()">Synchroniser</button>` : $t`<button class="btn glass sm" onclick="exportBackup()">Sauvegarder</button>`) + $t`<button class="btn glass sm" onclick="go('sauvegarde')">Stockage</button>`;
  if (typeof pruneActions === 'function') pruneActions(sb);
}
const _navS = renderNav;
window.renderNav = function () { _navS(); chipRefresh(); };

/* ---------- Page « Stockage & sauvegarde » ---------- */
function driveStatus() {
  const [c, l] = SST[syncState()], on = navigator.onLine;
  return $t`<div class="drive-st">
    <div class="ds"><span>Compte Google</span><b>${esc(ST.email || 'pas encore connecté')}</b></div>
    <div class="ds"><span>Copie centrale</span><b>${esc(ST.fileName || '—')}</b></div>
    <div class="ds"><span>Dernière synchronisation</span><b>${ST.last ? dt(ST.last) : 'jamais'}</b></div>
    <div class="ds"><span>État</span><span class="pill ${c}">${l}</span></div>
    ${ST.err ? $t`<div class="alert ko">${esc(ST.err)}</div>` : ''}
    <div class="actions-row" style="margin-top:12px"><button class="btn pri" onclick="syncClick()" ${on ? '' : 'disabled'}>${ic('sync')} Synchroniser maintenant</button><button class="btn sec" onclick="gdSave()" ${on ? '' : 'disabled'}>${ic('save')} Copie datée</button><button class="btn sec" onclick="gdRestore()" ${on ? '' : 'disabled'}>Récupérer une copie</button><button class="btn ghost" onclick="gdSwitchAccount()" ${on ? '' : 'disabled'}>Changer de compte Google</button></div>
    <p class="small muted" style="margin-top:10px">${on ? '' : $t`<b>Hors connexion :</b> continuez à travailler, les changements partiront au retour de la connexion. `}Plusieurs appareils peuvent travailler en même temps, même sans connexion : à la synchronisation, leurs changements sont réunis. Si la même fiche a été changée sur deux appareils, la modification la plus récente est gardée et le journal le signale. Après le code PIN, un appareil connecté se reconnecte seul à Google ; sinon, touchez « Synchroniser ».</p></div>`;
}
// Le guide : la page de Google « pour un usage personnel » crée le projet et l'identifiant d'un coup. Un seul compte Google peut s'y relier, sans validation, et l'accord n'expire pas chaque semaine.
// Pages et noms des boutons vérifiés en décembre 2026
function gdGuide() {
  const u = new URL(pubUrl()), a = (p, t) => `<a href="https://console.cloud.google.com/${p}" target="_blank" rel="noopener"><b>${t}</b></a>`,
    row = (l, x) => $t`<div class="ds cpy"><div><small>${l}</small><b>${esc(x)}</b></div><button type="button" class="btn sec sm" onclick="pubCopy('${esc(x)}','Copié')">Copier</button></div>`;
  return $t`<ol><li>Ouvrez ${a('auth/overview/personal?clientType=web&hl=fr', 'console.cloud.google.com')} avec le compte Google de l'association : lui seul pourra garder les données. Google peut demander d'abord la validation en deux étapes.</li>
    <li>Gardez « Créer un projet » et « Application Web ». Donnez le nom « ${esc(S.settings.name)} ».</li>
    <li>Dans « Origines JavaScript autorisées », ajoutez l'origine écrite ci-dessous. Dans « URI de redirection autorisés », ajoutez l'adresse de l'application.</li>
    <li>Cochez « J'accepte le Règlement », puis « Continuer ». Copiez l'« ID client » (il se termine par .apps.googleusercontent.com) et collez-le plus bas. Le « code secret » ne sert pas ici : ne le donnez à personne.</li>
    <li>Ouvrez ${a('flows/enableapi?apiid=drive.googleapis.com&hl=fr', 'Google Drive API')}, choisissez ce projet, puis « Activer ».</li>
    <li>Ouvrez ${a('auth/clients?hl=fr', 'Clients')} et touchez « ${esc(S.settings.name)} » : si l'origine JavaScript n'y est pas, ajoutez-la, puis « Enregistrer ».</li></ol>
    <div style="margin-top:12px">${row('Origine JavaScript', u.origin)}${row('Adresse de l\'application', u.href)}</div>`;
}
const gdTrouble = () => $t`<details class="steps" style="margin-top:10px"><summary><b>Si Google montre une erreur</b></summary>
    <ol style="list-style:none;margin-left:0"><li><b>origin_mismatch</b> : l'origine JavaScript manque, est mal recopiée (étape 6) ou trop récente. Attendez de cinq minutes à quelques heures, puis réessayez.</li>
    <li><b>client_user_mismatch</b> : ce compte Google n'est pas celui qui a créé l'identifiant. Choisissez le bon compte.</li>
    <li><b>invalid_client</b> : l'identifiant est mal copié. Copiez-le à nouveau depuis « Clients ».</li></ol></details>`;
Pages.sauvegarde = () => {
  const g = gd(), on = navigator.onLine, safe = !!localStorage.getItem(SAFE_KEY), share = !!navigator.canShare, drive = ST.mode === 'drive', use = storeUse(), inApp = !!SITE.googleClientId && g.clientId === SITE.googleClientId; // identifiant commun à tous les appareils (site.js)
  if (on && g.clientId) afterHooks.push(() => gdLoad().catch(() => {}));
  const choice = (m, i, t, d, w = '') => $t`<button type="button" class="store ${ST.mode === m ? 'on' : ''}" onclick="setStorage('${m}')" aria-pressed="${ST.mode === m}"><span class="store-i">${ic(i)}</span><span class="store-t"><b>${t}${ST.mode === m ? $t` <span class="pill ok xs">Utilisé</span>` : ''}</b><small>${d}</small>${w}</span></button>`;
  return head('Stockage & sauvegarde', 'Où vivent vos données, comment les centraliser et les emporter ailleurs') + $t`
  <div class="card" style="margin-bottom:16px"><div class="card-h" style="margin-bottom:4px"><h3>Où sont vos données ?</h3><span class="pill ${on ? 'ok' : 'ne'}">${on ? 'Connexion disponible' : 'Hors connexion'}</span></div>
    <p class="small muted" style="margin-bottom:12px">Ce choix vaut pour cet appareil (${devName()}). Vous pouvez en changer à tout moment : vos données suivent.</p>
    <div class="stores">
      ${choice('local', 'save', 'Sur cet appareil (hors ligne)', 'Tout marche sans internet. Les données restent dans ce téléphone ou cet ordinateur ; pour les passer ailleurs, utilisez le fichier de sauvegarde.')}
      ${choice('drive', 'cloud', 'Google Drive (en ligne, centralisé)', 'La copie centrale est dans votre Google Drive. Chaque téléphone ou ordinateur garde sa copie pour travailler sans internet ; dès que la connexion revient, les changements de tous les appareils sont réunis.', gdOriginOk() ? '' : $t`<em class="store-w">Possible quand l'application est en ligne, à une adresse en https</em>`)}
    </div>
    ${drive ? driveStatus() : ''}
    <div class="ds" style="margin-top:10px"><span>Mémoire utilisée sur cet appareil</span><span class="pill ${use > 0.8 ? 'ko' : use > 0.6 ? 'wa' : 'ok'}">${Math.max(1, Math.min(100, Math.round(use * 100)))} %</span></div>
  </div>
  ${phoneCard()}
  <div class="grid g2">
    <div class="card"><div class="card-h"><h3>Fichier : transfert et copie de sécurité</h3><span class="small muted">Dernière : ${S.settings.lastBackup ? fdate(S.settings.lastBackup) : 'jamais'}</span></div>
      <p class="muted">Le fichier contient tout : membres, arbre familial, opérations, actualités, comptes utilisateurs et journal. Il sert à passer les données d'un appareil à l'autre, à changer d'ordinateur ou de serveur, ou simplement à les garder en lieu sûr.</p>
      ${phCheck()}<div class="actions-row" style="margin:12px 0 16px"><button class="btn pri" onclick="exportBackup()">${ic('save')} Télécharger</button>${share ? $t`<button class="btn sec" onclick="shareBackup()">${ic('msg')} Envoyer (Drive, WhatsApp, Bluetooth…)</button>` : ''}</div>
      <div class="steps"><b>Passer les données d'un appareil à l'autre (de l'ordinateur au téléphone, ou l'inverse)</b>
        <ol><li>Sur le premier appareil : « Envoyer » (ou « Télécharger », puis envoyez le fichier par WhatsApp, Bluetooth, e-mail ou câble USB).</li>
        <li>Sur l'autre appareil : « Ouvrir un fichier reçu ». S'il est vide, il reprend tout. S'il a déjà des saisies, touchez « Réunir » : celles des deux appareils sont gardées.</li>
        <li>Renvoyez ensuite le fichier réuni au premier appareil, qui touche aussi « Réunir ». Les deux ont alors les mêmes données, et chacun peut continuer à saisir de son côté.</li></ol>${ST.join ? $t`<p class="small muted">Dernière réunion avec un autre appareil : le ${dt(ST.join.at)}${ST.join.by ? ` (${esc(ST.join.by)})` : ''}.</p>` : ''}</div>
      <div class="actions-row" style="margin-top:14px"><button class="btn sec" onclick="openFile()">${ic('up')} Ouvrir un fichier reçu</button>${safe ? $t`<button class="btn ghost" onclick="undoRestore()">Annuler le dernier remplacement</button>` : ''}</div>
    </div>
    <div class="card"><div class="card-h"><h3>Identifiant Google</h3>${g.clientId ? $t`<span class="pill ok">Enregistré</span>` : $t`<span class="pill ne">À créer une fois</span>`}</div>
      ${inApp ? $t`<div class="alert ok">Il est déjà inscrit dans l'application : rien à coller sur vos autres appareils.</div>` : $t`<p class="muted">Google demande un « identifiant client » (gratuit) pour que l'application puisse écrire dans votre Drive. Il se crée une seule fois ; ensuite, il suffit de le coller sur chaque appareil.</p>`}
      ${g.clientId && !inApp ? $t`<div class="actions-row" style="margin:12px 0"><button class="btn sec" onclick="copyGdId()">${ic('copy')} Copier</button><button class="btn sec" onclick="shareGdId()">${ic('msg')} L'envoyer à un autre appareil</button></div>` : ''}
      ${gdOriginOk() ? '' : $t`<div class="alert wa">Google n'accepte que les applications ouvertes depuis une adresse en <b>https</b> : ouvrez l'application à son adresse en ligne. En attendant, utilisez le fichier.</div>`}
      ${inApp ? '' : $t`<details class="steps" id="gd_setup" ${g.clientId ? '' : 'open'}><summary><b>Créer l'identifiant Google</b> (une seule fois ; plus simple sur un ordinateur)</summary>
        ${gdGuide()}
        <div class="field" style="margin-top:10px"><label for="gd_id">Identifiant client Google</label><input class="input" id="gd_id" value="${esc(g.clientId)}" placeholder="123456789-xxxx.apps.googleusercontent.com" autocomplete="off"></div>
        <button class="btn sec" onclick="saveGdId()">Enregistrer l'identifiant</button></details>`}
      ${gdTrouble()}
    </div>
  </div>`;
};

/* ---------- Rappels sur le tableau de bord ---------- */
function dashAlerts() {
  if (S.settings.demo) return installBanner();
  const first = !!stepsCard(), inst = first ? '' : installBanner(), out = [], s = syncState(), full = storeUse(), days = S.settings.lastBackup ? Math.round((toDate(today()) - toDate(S.settings.lastBackup)) / 864e5) : -1;
  if (full > 0.8) out.push($t`<div class="banner"><span>${ic('alert')} <b>Mémoire de cet appareil presque pleine (${Math.min(100, Math.round(full * 100))} %).</b> Faites une copie de vos données et gardez-la ailleurs.</span><button class="btn gold sm" onclick="go('sauvegarde')">Voir</button></div>`);
  if (!first && !inst && !hasUsers()) out.push($t`<div class="banner"><span>${ic('shield')} <b>Application non protégée.</b> Créez votre compte avec un code PIN : chaque action sera signée de son auteur.</span><button class="btn gold sm" onclick="openUser()">Créer mon compte</button></div>`);
  if (ST.mode === 'drive') {
    if (s === 'conflict') out.push($t`<div class="banner"><span>${ic('alert')} <b>Deux versions différentes des données</b> (cet appareil et Google Drive) : choisissez celle à garder.</span><button class="btn gold sm" onclick="syncClick()">Choisir</button></div>`);
    else if (s === 'pending' || s === 'new') out.push($t`<div class="banner"><span>${ic('cloud')} <b>Connexion disponible :</b> ${s === 'new' ? 'reliez cet appareil à Google Drive.' : 'des changements ne sont pas encore sur Google Drive.'}</span><button class="btn gold sm" onclick="syncClick()">Synchroniser</button></div>`);
    else if (s === 'recheck') out.push($t`<div class="banner"><span>${ic('cloud')} <b>Connexion disponible :</b> mettez cet appareil à jour avec Google Drive pour voir les changements faits sur les autres appareils.</span><button class="btn gold sm" onclick="syncClick()">Synchroniser</button></div>`);
    else if (s === 'error') out.push($t`<div class="banner"><span>${ic('alert')} Synchronisation Google Drive impossible : ${esc(ST.err)}</span><button class="btn gold sm" onclick="syncClick()">Réessayer</button></div>`);
  } else if (!first && !inst && (days < 0 || days > 7)) out.push($t`<div class="banner"><span>${ic('save')} ${days < 0 ? 'Aucune sauvegarde pour le moment.' : $t`Dernière sauvegarde il y a ${days} jours.`} Une sauvegarde protège vos données si le téléphone est perdu ou abîmé.</span><button class="btn gold sm" onclick="go('sauvegarde')">Sauvegarder</button></div>`);
  if (!inst) out.push(newBanner()); // une association qui démarre ne le voit pas (doSetup)
  return inst + out.join('');
}
const _dashboard = Pages.dashboard;
Pages.dashboard = () => $t`<div id="dash-alerts">${dashAlerts()}</div>` + _dashboard();

/* ---------- Connexion qui revient, vérification régulière, démarrage ---------- */
window.addEventListener('online', () => {
  chipRefresh(); if (isLocked()) return;
  if (ST.mode === 'drive') { gdLoad().catch(() => {}); if (tokenOk()) syncNow(false); else if (localDirty()) toastNext('Connexion revenue : touchez « Synchroniser » pour envoyer vos changements sur Google Drive'); }
  if (['dashboard', 'sauvegarde'].includes(page) && !modalOpen()) render();
});
window.addEventListener('offline', () => { chipRefresh(); if (!isLocked() && page === 'sauvegarde' && !modalOpen()) render(); });
const syncCheck = () => { if (ST.mode === 'drive' && !document.hidden && navigator.onLine && tokenOk() && !modalOpen()) syncNow(false); };
setInterval(syncCheck, 90000);
document.addEventListener('visibilitychange', syncCheck);
window.addEventListener('load', () => setTimeout(syncAuto, 600));
