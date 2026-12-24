/* ===== Comptes utilisateurs, code PIN, droits, journal « qui a fait quoi et quand », passation, accès sans code ===== */
'use strict';
// SHA-256 en JavaScript pur : marche hors connexion, sur téléphone comme sur ordinateur
const sha256 = (() => {
  const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  const r = (x, k) => (x >>> k) | (x << (32 - k));
  return str => {
    const msg = new TextEncoder().encode(str), l = msg.length, n = ((l + 9 + 63) >> 6) << 6, buf = new Uint8Array(n);
    buf.set(msg); buf[l] = 0x80;
    const dv = new DataView(buf.buffer); dv.setUint32(n - 8, Math.floor(l / 0x20000000)); dv.setUint32(n - 4, (l * 8) >>> 0);
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), W = new Uint32Array(64);
    for (let o = 0; o < n; o += 64) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
      for (let i = 16; i < 64; i++) W[i] = (W[i - 16] + (r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3)) + W[i - 7] + (r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10))) | 0;
      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
    }
    return Array.from(H, x => x.toString(16).padStart(8, '0')).join('');
  };
})();

/* ---------- Comptes et droits ---------- */
const UROLES = {
  admin: { l: 'Administrateur', d: 'Tout faire : argent, membres, activités, paramètres, comptes, page publique et passation', p: ['money', 'people', 'activities', 'admin'] },
  tresorier: { l: 'Trésorier', d: 'Encaisser, payer, déplacer l\'argent entre caisses, gérer les membres et les activités', p: ['money', 'people', 'activities'] },
  secretaire: { l: 'Secrétaire', d: 'Gérer les membres, l\'arbre familial, les activités et l\'agenda, sans toucher à l\'argent', p: ['people', 'activities'] },
  lecture: { l: 'Lecture seule', d: 'Tout consulter, imprimer et partager les rapports, sans rien modifier', p: [] }
};
const PERM_L = { money: 'gérer l\'argent ou les sauvegardes', people: 'modifier les membres et l\'arbre', activities: 'modifier les activités, l\'agenda et les actualités', echo: 'réagir ou commenter', join: 'réunir les données de deux appareils', admin: 'changer les paramètres, les comptes ou le stockage' };
const SKEY = 'asso-famille-session', WKEY = 'asso-famille-attente';
let SESSION = (() => { try { return JSON.parse(sessionStorage.getItem(SKEY)) || {}; } catch { return {}; } })();
function setSession(o) { SESSION = o; if (o.id || o.visitor) sessionStorage.setItem(SKEY, JSON.stringify(o)); else sessionStorage.removeItem(SKEY); }
const users = () => (S.users ||= []);
const activeUsers = () => users().filter(u => u.active !== false);
const hasUsers = () => activeUsers().length > 0;
const curUser = () => activeUsers().find(u => u.id === SESSION.id) || null;
// Visiteur : consulte le rapport complet sur cet appareil, sans code, si l'administrateur l'a ouvert (page publique : public.js)
const isVisitor = () => hasUsers() && !curUser() && !!SESSION.visitor && pubOn().includes(HERE);
const isLocked = () => hasUsers() && !curUser() && !isVisitor();
const roleOf = u => (UROLES[u && u.role] || UROLES.lecture).l;
function can(p) { if (!hasUsers()) return !atDoor(); const u = curUser(); const P = u && (UROLES[u.role] || UROLES.lecture).p; return !!u && (p === 'echo' || p === 'join' && P.length > 0 || P.includes(p)); } // echo : réagir et commenter, permis à tout compte ; join : échanger des fichiers entre appareils, permis à qui saisit
function denied(p) { if (isLocked() || atDoor()) return render(); toast(isVisitor() ? 'Consultation seule : connectez-vous pour modifier' : $t`Votre compte (${roleOf(curUser())}) ne permet pas de ${PERM_L[p]}`); }
const pinHash = (pin, salt) => { let h = salt + '|' + pin; for (let i = 0; i < 1000; i++) h = sha256(h + salt); return h; };
function setPin(u, pin) { u.salt = uid() + uid(); u.pin = pinHash(pin, u.salt); u.len = pin.length; }
const pinError = (p1, p2) => !/^\d{4,6}$/.test(p1 || '') ? 'Le code doit avoir 4 à 6 chiffres' : p1 !== p2 ? 'Les deux codes ne sont pas identiques'
  : /^(\d)\1+$/.test(p1) || '01234567890'.includes(p1) || '9876543210'.includes(p1) ? 'Code trop facile à deviner (évitez 1111 ou 1234)' : '';
const dv = id => (($(`#${id} button.on`) || {}).dataset || {}).v;

/* ---------- Journal des actions (traçabilité) ---------- */
const LOG_MAX = 5000, AUD = { tx: 'Opération', debts: 'Dette', members: 'Personne', collectes: 'Collecte', recurring: 'Activité mensuelle', events: 'Rendez-vous', counts: 'Comptage', posts: 'Publication', echos: 'Commentaire', goals: 'Projet', puts: 'Argent mis de côté' };
const logSig = (prev, e) => sha256(prev + JSON.stringify([e.at, e.u, e.un, e.a, e.o, e.ref, e.t, e.d])).slice(0, 20);
function logAdd(a, o, ref, t, d) {
  const u = curUser(), L = (S.log ||= []);
  const e = { at: new Date().toISOString(), u: u ? u.id : '', un: u ? u.name : isVisitor() ? 'Visiteur (sans code)' : '', a, o: o || '', ref: ref || '', t: t || '', d: d || '' };
  e.h = logSig(L.length ? L[L.length - 1].h : (S.logBase || ''), e); L.push(e);
  if (L.length > LOG_MAX) { const cut = L.length - LOG_MAX; S.logBase = L[cut - 1].h; L.splice(0, cut); }
  return e;
}
// Contrôle : chaque ligne est scellée avec la précédente ; une ligne modifiée ou retirée hors de l'application casse la chaîne
function logCheck() { let prev = S.logBase || ''; for (const e of S.log || []) { if (logSig(prev, e) !== e.h) return e; prev = e.h; } return null; }
const logKey = e => e.at + '|' + e.a + '|' + e.t;
// Après une synchronisation : on rajoute les lignes faites sur cet appareil qui manquent dans l'autre version
function logMerge(entries) {
  const have = new Set((S.log || []).map(logKey));
  for (const x of entries.filter(e => !have.has(logKey(e))).sort((a, b) => a.at.localeCompare(b.at))) { const L = (S.log ||= []), e = Object.assign({}, x); e.h = logSig(L.length ? L[L.length - 1].h : (S.logBase || ''), e); L.push(e); }
}
const yn = b => b ? 'oui' : 'non';
const evShort = x => { const l = String(x).split('\n').join(', '); return l.length > 160 ? l.slice(0, 157) + '…' : l; };
const FL = {
  amount: ['Montant', ar], date: ['Date', fdate], label: ['Libellé'], account: ['Caisse', accName], to: ['Vers', accName], cat: ['Nature'], payee: ['Payé à'], mode: ['Mode'], note: ['Note'], ref: ['N° de pièce'],
  name: ['Nom'], nick: ['Surnom'], photo: ['Photo', () => 'ajoutée'], no: ['Numéro de membre'], phone: ['Téléphone'], role: ['Rôle'], joined: ['Inscription', fdate], left: ['Sortie', fdate], birth: ['Naissance'], death: ['Décès'], plan: ['Formule'], foyer: ['Foyer'], gender: ['Sexe'],
  exempt: ['Exonéré de cotisation', yn], paidTo: ['Déjà payé avant l\'application, jusqu\'à', x => ymLabel(x, true)], exemptCollectes: ['Exonéré des activités', yn], deceased: ['Décédé', yn], title: ['Titre'], start: ['Début'], end: ['Fin'], place: ['Lieu'], time: ['Heure'], only: ['Personnes attendues', x => x === 'bureau' ? 'Le bureau seulement' : 'Tous les membres'], todo: ['Ordre du jour', evShort], dec: ['Décisions', evShort], here: ['Présents', x => String(x.length)], exc: ['Excusés', x => String(x.length)], closed: ['Clôturée', yn], scope: ['Personnes concernées'],
  fullName: ['Nom complet'], siege: ['Siège'], bank: ['Banque'], accountNo: ['N° de compte'], fee: ['Cotisation mensuelle', ar], rates: ['Anciens montants', x => ratesText({ rates: x })], president: ['Président'], tresorier: ['Trésorier'], rules: ['Règles des aides', () => '…'], aides: ['Barème des aides', () => '…'], lockMin: ['Verrouillage automatique (minutes)'], demo: ['Démonstration', yn], prive: ['Caché aux visiteurs', yn],
  text: ['Texte', evShort], see: ['Qui peut voir', x => (SEES[x] || [x])[0]], tone: ['Nature de la nouvelle', x => TONES[x] || x], speaker: ['Orateur'], occ: ['Occasion'], url: ['Lien'], ph: ['Photos', x => String(x.length)], vid: ['Vidéo', () => 'ajoutée'], q: ['Réponses possibles', x => evShort(x.join(', '))], until: ['Réponses jusqu\'au', fdate], pin: ['En haut de la page', yn], noc: ['Commentaires fermés', yn], anon: ['Choix cachés', yn],
  kind: ['Nature', x => DEBT[x] ? DEBT[x].l : (POSTS[x] || [x])[0]], who: ['Personne extérieure'], from: ['Reçu de'], due: ['Date prévue', fdate], signers: ['Mandataires du compte', signText], signMin: ['Signatures demandées'], fix: ['Explication de l\'écart', x => x && x.note || ''],
  done: ['Réalisé le', fdate], word: ['Mot du bureau', evShort], votes: ['Votes', L => evShort((L || []).map(x => `${x.q} : ${voteRes(x)[1]}`).join(', '))], pics: ['Photos du reçu', x => String(x.length)], sig: ['Signature', x => x.n], shut: ['Comptes clos jusqu\'au', x => fdate(x.to)],
  payMv: ['Numéro MVola où payer'], payOm: ['Numéro Orange Money où payer'], payAm: ['Numéro Airtel Money où payer'], payName: ['Nom des comptes Mobile Money'],
  pubMg: ['Présentation en malgache', () => '…'], pubFr: ['Présentation en français', () => '…'], pubWho: ['Personne à contacter'], pubTel: ['Téléphone montré aux visiteurs'], pubLink: ['Lien montré aux visiteurs'], pubNames: ['Noms montrés dans l\'arbre', x => (PUB_NAMES.find(p => p[0] === x) || PUB_NAMES[0])[1]]
};
function audChanges(k, a, b) {
  const out = new Set();
  for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (JSON.stringify(a[f]) === JSON.stringify(b[f]) || (a[f] ?? '') === '' && (b[f] ?? '') === '') continue; // rien écrit avant, rien écrit après
    if (['father', 'mother', 'spouses'].includes(f)) { out.add('liens familiaux'); continue; }
    const L = f === 'member' ? (k === 'members' ? ['Membre de l\'association', x => x === false ? 'non' : 'oui'] : ['Personne', x => callName(mById(x))]) : FL[f];
    if (!L) { if (['collecte', 'recur', 'goal'].includes(f)) out.add('activité liée'); continue; }
    const fmt = x => x === undefined || x === null || x === '' ? '—' : L[1] ? L[1](x) : String(x), x = fmt(a[f]), y = fmt(b[f]);
    out.add(x === y ? `${L[0]} modifié` : `${L[0]} : ${x} → ${y}`);
  }
  return [...out].join(' ; ');
}
const audDesc = (k, x) => k === 'tx' ? `${docTitle(x)} ${x.ref || ''} — ${x.label} — ${ar(x.amount)} (${x.type === 'tr' ? accName(x.account) + ' → ' + accName(x.to) : (x.type === 'in' ? 'entre dans ' : 'sort de ') + accName(x.account)})`
  : k === 'debts' ? `${DEBT[x.kind].l} — ${x.who || offName(mById(x.member))} — ${x.label}${x.amount ? ` — ${ar(x.amount)}` : ''}`
  : k === 'posts' ? `${postKind(x)} « ${postName(x)} »`
  : k === 'echos' ? `Commentaire de ${x.n} sur « ${postName(postById(x.post) || {})} » : ${evShort(x.t)}`
  : k === 'goals' ? `Projet « ${x.title} » — ${ar(x.amount)}`
  : k === 'puts' ? `${x.a > 0 ? 'Mis de côté' : 'Repris'} : ${ar(Math.abs(x.a))} — ${(gById(x.goal) || {}).title || 'projet supprimé'}`
  : k === 'counts' ? `Comptage : ${accName(x.acc)} — compté ${ar(x.got)}, attendu ${ar(x.exp)}`
  : k === 'members' ? `${x.member === false ? 'Personne de la famille' : 'Membre'} : ${offName(x)}`
  : k === 'collectes' ? `Collecte « ${x.title} » (${ar(x.amount)} par membre)`
  : k === 'recurring' ? `Activité mensuelle « ${x.title} » (${ar(x.amount)} par mois)` : `Rendez-vous « ${x.title} »${x.date ? ' du ' + fdate(x.date) : ''}`;
const settingsKey = () => { const s = Object.assign({}, S.settings); ['_at', 'lastBackup', 'gdrive', 'demoVersion', 'reprise', 'stepsOff', 'publicPages', 'storage', 'pubOnline', 'pubLive', 'pubFile', 'fam', 'famKids', 'buAt'].forEach(k => delete s[k]); return JSON.stringify(s); };
let SNAP = null, AUDIT_ON = true, ADDED = 'Ajout'; // ADDED : « Suppression annulée » quand une fiche revient (withUndo)
const rawSave = save, persistLog = () => { rawSave(); if (typeof syncSoon === 'function') syncSoon(); };
function snapOf() { const o = { settings: settingsKey() }; for (const k in AUD) o[k] = new Map((S[k] || []).map(x => [x.id, JSON.stringify(x)])); return o; }
// À chaque enregistrement : on compare avec la version précédente et on note ce qui a été ajouté, modifié ou supprimé, par qui
// Heure du dernier changement de chaque fiche : sert à réunir les changements de plusieurs appareils
const stampRec = (k, id, photo) => { if (k === 'echos') return; const r = (S[k] || []).find(x => x.id === id); if (r) { r._at = new Date().toISOString(); photo.set(id, JSON.stringify(r)); } };
// Réactions et choix : enregistrés, mais sans ligne au journal. Commentaires partis ou revenus avec leur publication : la ligne de la publication suffit
const echoLoud = (js, posts) => { const e = JSON.parse(js); return e.k === 'c' && posts.has(e.post); };
function auditDiff() {
  let now = snapOf(), n = 0; if (shutFix(now)) now = snapOf(); // comptes clos : ce qui est avant la date de clôture revient comme avant (preuve.js)
  for (const k in AUD) {
    const a = SNAP[k], b = now[k];
    for (const [id, js] of b) {
      if (!a.has(id)) { if (k !== 'echos' || echoLoud(js, SNAP.posts)) logAdd(ADDED, k, id, audDesc(k, JSON.parse(js))); stampRec(k, id, b); n++; }
      else if (a.get(id) !== js) { const d = k === 'echos' ? '' : audChanges(k, JSON.parse(a.get(id)), JSON.parse(js)); if (d) logAdd('Modification', k, id, audDesc(k, JSON.parse(js)), d); stampRec(k, id, b); n++; }
    }
    for (const [id, js] of a) if (!b.has(id)) { if (k !== 'echos' || echoLoud(js, now.posts)) logAdd('Suppression', k, id, audDesc(k, JSON.parse(js))); n++; }
  }
  if (SNAP.settings !== now.settings) { logAdd('Modification', 'settings', '', 'Paramètres et statuts de l\'association', audChanges('settings', JSON.parse(SNAP.settings), JSON.parse(now.settings))); S.settings._at = new Date().toISOString(); n++; }
  return n > 0 && now;
}
// Un changement de données (et non une simple connexion) : utile pour savoir quoi envoyer sur Google Drive
function touchData() { const m = (S.meta ||= {}); m.rev = (m.rev || 0) + 1; m.changed = new Date().toISOString(); }
window.save = function () {
  const changed = SNAP && AUDIT_ON && inFr(auditDiff), s = S; if (changed) touchData();
  rawSave(); if (!changed || S !== s) SNAP = snapOf(); else SNAP = changed; // une seule photo des données par enregistrement
  if (changed && typeof syncSoon === 'function') syncSoon();
};
const snapNow = () => { SNAP = snapOf(); }; // données relues telles quelles : point de départ du journal
function auditPause(fn) { AUDIT_ON = false; try { fn(); } finally { AUDIT_ON = true; SNAP = snapOf(); } }

/* ---------- Écran de connexion (code PIN) ---------- */
const lkInit = () => ({ step: 'who', uid: '', pin: '', err: '' });
let LK = lkInit();
const waitInfo = () => { try { return JSON.parse(localStorage.getItem(WKEY)) || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } };
function hideLock() { const el = $('#lock'); if (el) el.hidden = true; document.body.classList.remove('locked'); }
function showLock() {
  const el = $('#lock'); if (!el) return;
  el.hidden = false; document.body.classList.add('locked');
  const us = activeUsers().slice().sort((a, b) => a.name.localeCompare(b.name));
  if (us.length === 1) LK.uid = us[0].id;
  const u = us.find(x => x.id === LK.uid);
  const who = x => $t`<span class="av">${esc(initials(x.name))}</span><span><b>${esc(x.name)}</b><small>${roleOf(x)}</small></span>`;
  el.innerHTML = $t`<div class="lock-box">${langChoice()}
    <div class="lock-brand"><div class="logo">${esc(orgInitials())}</div><b>${esc(S.settings.name)}</b>${S.settings.fullName ? $t`<span class="lock-full">${esc(S.settings.fullName)}</span>` : ''}<span>Application protégée : identifiez-vous</span></div>
    ${LK.step === 'reset' ? resetHtml() : !u ? $t`<div class="lock-l">Qui êtes-vous ?</div><div class="lock-users">${us.map(x => $t`<button onclick="LK.uid='${x.id}';LK.pin='';LK.err='';showLock()">${who(x)}</button>`).join('')}</div>`
    : $t`<button class="lock-who" ${us.length > 1 ? `onclick="LK=lkInit();showLock()"` : ''}>${who(u)}${us.length > 1 ? $t`<em>changer</em>` : ''}</button>
      <div class="lock-l">Code PIN</div><div class="dots">${Array.from({ length: u.len || 4 }, (_, i) => $t`<i class="${i < LK.pin.length ? 'on' : ''}"></i>`).join('')}</div>
      <div class="lock-err" role="alert">${esc(LK.err)}</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => $t`<button onclick="pinKey('${n}')">${n}</button>`).join('')}<button class="fn" onclick="pinKey('C')" aria-label="Effacer">⌫</button><button onclick="pinKey('0')">0</button><button class="fn ok" onclick="pinKey('OK')">OK</button></div>
      <button class="link lock-forgot" onclick="LK.step='reset';LK.err='';showLock()">Code oublié ?</button>`}
    ${LK.step !== 'reset' ? $t`<div class="lock-pub"><div class="pubs"><button onclick="pubHome()">${ic('globe')} Voir la page publique</button></div></div>` : ''}
  </div>`;
}
function pinKey(k) {
  const u = activeUsers().find(x => x.id === LK.uid); if (!u) return;
  if (k === 'C') LK.pin = LK.pin.slice(0, -1); else if (k === 'OK') return LK.pin.length >= 4 ? pinTry(u) : showLock(); else if (LK.pin.length < 6) LK.pin += k;
  LK.err = '';
  if (LK.pin.length === (u.len || 4)) return pinTry(u);
  showLock();
}
function pinTry(u) {
  const w = waitInfo();
  if (Date.now() < w.until) { LK.pin = ''; LK.err = $t`Trop d'essais : patientez ${Math.ceil((w.until - Date.now()) / 1000)} secondes`; return showLock(); }
  if (pinHash(LK.pin, u.salt) === u.pin) {
    localStorage.removeItem(WKEY); LK = lkInit(); setSession({ id: u.id, at: Date.now() }); setEntry('membres'); lastAct = Date.now();
    u.lastLogin = new Date().toISOString(); logAdd('Connexion', 'session', u.id, `${u.name} (${roleOf(u)})`); persistLog();
    render(); if (typeof syncLogin === 'function') syncLogin();
    return;
  }
  const n = w.n + 1, until = n >= 5 ? Date.now() + Math.min(16, 2 ** (n - 5)) * 30000 : 0;
  localStorage.setItem(WKEY, JSON.stringify({ n, until }));
  logAdd('Échec de connexion', 'session', u.id, `Code PIN erroné pour ${u.name}`); persistLog();
  LK.pin = ''; LK.err = until ? $t`Trop d'essais : patientez ${Math.round((until - Date.now()) / 1000)} secondes` : $t`Code incorrect : encore ${5 - n} essai(s) avant une pause`;
  showLock();
}
document.addEventListener('keydown', e => {
  const el = $('#lock'); if (!el || el.hidden || LK.step === 'reset' || !LK.uid) return;
  if (/^\d$/.test(e.key)) pinKey(e.key); else if (e.key === 'Backspace') pinKey('C'); else if (e.key === 'Enter') pinKey('OK'); else return;
  e.preventDefault();
});
function resetHtml() {
  return $t`<div class="lock-l">Code oublié</div><p class="lock-p">Un administrateur peut donner un nouveau code à n'importe quel compte (page « Comptes & journal »). Si c'est l'administrateur qui a oublié son code, utilisez le <b>code de secours</b> noté sur papier à la création du compte.</p>
  <div class="field"><label for="rk_u">Compte administrateur</label><select class="select" id="rk_u">${activeUsers().filter(u => u.role === 'admin').map(u => opt(u.id, u.name)).join('')}</select></div>
  <div class="field"><label for="rk_c">Code de secours</label><input class="input" id="rk_c" autocomplete="off" placeholder="XXXX-XXXX-XXXX" style="text-transform:uppercase"></div>
  <div class="f2"><div class="field"><label for="rk_p1">Nouveau code PIN</label><input class="input" id="rk_p1" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div><div class="field"><label for="rk_p2">Confirmer</label><input class="input" id="rk_p2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div></div>
  <div class="lock-err" role="alert">${esc(LK.err)}</div>
  <div class="lock-actions"><button class="btn glass" onclick="LK=lkInit();showLock()">Retour</button><button class="btn gold" onclick="doRecover()">Changer le code</button></div>`;
}
const normCode = c => (c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function newRecovery() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', rnd = crypto.getRandomValues(new Uint8Array(12)), raw = Array.from(rnd, x => A[x % A.length]).join('');
  const salt = uid(); S.recovery = { salt, hash: sha256(salt + raw), at: new Date().toISOString() };
  return raw.match(/.{4}/g).join('-');
}
function doRecover() {
  const u = users().find(x => x.id === v('rk_u')), R = S.recovery, w = waitInfo();
  if (Date.now() < w.until) { LK.err = $t`Trop d'essais : patientez ${Math.ceil((w.until - Date.now()) / 1000)} secondes`; return showLock(); }
  if (!u || !R || sha256(R.salt + normCode(v('rk_c'))) !== R.hash) {
    const n = w.n + 1; localStorage.setItem(WKEY, JSON.stringify({ n, until: n >= 5 ? Date.now() + 60000 : 0 }));
    logAdd('Échec de connexion', 'session', u ? u.id : '', 'Code de secours erroné'); persistLog(); LK.err = 'Code de secours incorrect'; return showLock();
  }
  const e = pinError(v('rk_p1'), v('rk_p2')); if (e) { LK.err = e; return showLock(); }
  setPin(u, v('rk_p1')); u.mustChange = false; touchData(); localStorage.removeItem(WKEY);
  setSession({ id: u.id, at: Date.now() }); lastAct = Date.now(); LK = lkInit();
  logAdd('Code PIN réinitialisé', 'users', u.id, `${u.name} : nouveau code choisi avec le code de secours`);
  const code = newRecovery(); logAdd('Code de secours renouvelé', 'users', '', 'L\'ancien code de secours ne marche plus'); persistLog();
  render(); showRecovery(code, 'Votre code PIN est changé. L\'ancien code de secours vient d\'être utilisé : voici le nouveau.');
}
const recoveryDoc = code => $t`<div class="doc receipt" style="margin:0 auto">${docHead('Code de secours', 'Document confidentiel')}<p>Ce code permet de choisir un nouveau code PIN pour un compte administrateur qui a oublié le sien. À garder sur papier, en lieu sûr, hors du téléphone.</p><div class="codebox">${esc(code)}</div><p class="small">Créé le ${fdateL(today())}. Un code de secours ne sert qu'une fois : après usage, l'application en donne un nouveau.</p></div>`;
function showRecovery(code, intro) {
  sheet('Code de secours', $t`${intro ? $t`<div class="alert ok" style="margin-top:0">${intro}</div>` : ''}<p>Notez ce code <b>sur papier</b> et gardez-le en lieu sûr. Il permet de changer le code PIN d'un administrateur qui l'a oublié. Il ne sera plus affiché.</p><div class="codebox">${esc(code)}</div>`,
    $t`<button class="btn sec" onclick="printHtml(recoveryDoc('${code}'))">${ic('print')} Imprimer</button><button class="btn pri" onclick="closeModal()">C'est noté</button>`);
}
function regenRecovery() {
  if (!can('admin')) return denied('admin');
  if (!confirm($x('Créer un nouveau code de secours ? L\'ancien ne marchera plus.'))) return;
  const code = newRecovery(); logAdd('Code de secours renouvelé', 'users', '', 'L\'ancien code de secours ne marche plus'); touchData(); persistLog(); render(); showRecovery(code);
}

/* ---------- Gestion des comptes ---------- */
function openUser(id) {
  const first = !hasUsers();
  if (!can('admin')) return denied('admin');
  const u = id ? users().find(x => x.id === id) : null, names = $t`<datalist id="u_pp">${members().map(m => $t`<option value="${esc(m.name)}">`).join('')}</datalist>`;
  sheet(u ? 'Modifier le compte' : first ? 'Créer mon compte administrateur' : 'Ajouter un compte', $t`
    ${first ? $t`<div class="alert ok" style="margin-top:0">Ce premier compte a tous les droits. Ensuite, l'application demandera un code PIN à chaque ouverture, et chaque action sera enregistrée avec le nom de son auteur.</div>` : ''}
    <div class="field"><label for="u_n">Nom de la personne *</label><input class="input" id="u_n" list="u_pp" value="${esc(u ? u.name : first ? (S.settings.tresorier || S.settings.president || '') : '')}" autocomplete="off">${names}</div>
    ${first ? '' : $t`<div class="field"><label>Ce que la personne peut faire</label><div class="roles" id="u_r">${Object.entries(UROLES).map(([k, r]) => $t`<button type="button" class="${(u ? u.role : 'tresorier') === k ? 'on' : ''}" data-v="${k}" onclick="pickChip(this)"><b>${r.l}</b><span>${r.d}</span></button>`).join('')}</div></div>`}
    ${u ? $t`<label class="check"><input type="checkbox" id="u_a" ${u.active !== false ? 'checked' : ''}> Compte actif (décochez pour bloquer l'accès, l'historique est gardé)</label>`
    : $t`<div class="f2"><div class="field"><label for="u_p1">Code PIN (4 à 6 chiffres) *</label><input class="input" id="u_p1" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div><div class="field"><label for="u_p2">Confirmer le code *</label><input class="input" id="u_p2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div></div>
      ${first ? '' : $t`<label class="check"><input type="checkbox" id="u_mc" checked> La personne choisira son propre code à sa première connexion</label>`}`}`,
    $t`<button class="btn sec" onclick="closeModal()">${first ? 'Plus tard' : 'Annuler'}</button><button class="btn pri" onclick="saveUser('${u ? u.id : ''}')">${u ? 'Enregistrer' : 'Créer le compte'}</button>`);
}
function saveUser(id) {
  const name = v('u_n').trim(), first = !hasUsers(); if (!can('admin')) return denied('admin');
  if (!name) return toast('Indiquez le nom de la personne');
  if (id) {
    const u = users().find(x => x.id === id), role = dv('u_r') || u.role, active = $('#u_a').checked;
    const lastAdmin = u.role === 'admin' && u.active !== false && activeUsers().filter(x => x.role === 'admin').length === 1;
    if (lastAdmin && (role !== 'admin' || !active)) return toast('Il faut garder au moins un administrateur actif');
    const before = `${u.name} · ${roleOf(u)} · ${u.active !== false ? 'actif' : 'bloqué'}`;
    Object.assign(u, { name, role, active });
    logAdd('Compte modifié', 'users', u.id, `${before} → ${u.name} · ${roleOf(u)} · ${active ? 'actif' : 'bloqué'}`); touchData();
  } else {
    const e = pinError(v('u_p1'), v('u_p2')); if (e) return toast(e);
    const u = { id: uid(), name, role: first ? 'admin' : dv('u_r') || 'tresorier', active: true, created: new Date().toISOString(), mustChange: !first && !!($('#u_mc') || {}).checked };
    setPin(u, v('u_p1')); users().push(u);
    if (first) { setSession({ id: u.id, at: Date.now() }); lastAct = Date.now(); u.lastLogin = u.created; }
    logAdd('Compte créé', 'users', u.id, `${u.name} · ${roleOf(u)}`); touchData();
    if (first) { const code = newRecovery(); persistLog(); closeModal(); render(); return showRecovery(code, 'Votre compte administrateur est créé. L\'application demandera désormais votre code PIN.'); }
  }
  persistLog(); closeModal(); render(); toast(id ? 'Compte modifié' : 'Compte créé');
}
const pinFields = (a, b) => $t`<div class="f2"><div class="field"><label for="${a}">Nouveau code (4 à 6 chiffres)</label><input class="input" id="${a}" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div><div class="field"><label for="${b}">Confirmer</label><input class="input" id="${b}" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div></div>`;
function openPinChange(force) {
  if (!curUser()) return;
  sheet(force ? 'Choisissez votre code PIN' : 'Changer mon code PIN', `${force ? $t`<div class="alert wa" style="margin-top:0">Pour votre sécurité, choisissez maintenant votre propre code. Ne le donnez à personne.</div>` : $t`<div class="field"><label for="pc_0">Code actuel</label><input class="input" id="pc_0" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password"></div>`}${pinFields('pc_1', 'pc_2')}`,
    $t`${force ? '' : $t`<button class="btn sec" onclick="closeModal()">Annuler</button>`}<button class="btn pri" onclick="savePinChange(${force ? 1 : 0})">Enregistrer</button>`);
}
function savePinChange(force) {
  const u = curUser(); if (!u) return;
  if (!force && pinHash(v('pc_0') || '', u.salt) !== u.pin) return toast('Code actuel incorrect');
  const e = pinError(v('pc_1'), v('pc_2')); if (e) return toast(e);
  setPin(u, v('pc_1')); u.mustChange = false; touchData(); logAdd('Code PIN changé', 'users', u.id, u.name); persistLog(); closeModal(); render(); toast('Nouveau code enregistré');
}
function openPinReset(id) {
  if (!can('admin')) return denied('admin');
  const u = users().find(x => x.id === id);
  sheet($t`Nouveau code pour ${esc(u.name)}`, $t`<p class="muted" style="margin:-4px 0 12px">Donnez ce code provisoire à la personne : elle choisira son propre code à sa prochaine connexion.</p>${pinFields('pr_1', 'pr_2')}`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="savePinReset('${id}')">Enregistrer</button>`);
}
function savePinReset(id) {
  if (!can('admin')) return denied('admin');
  const u = users().find(x => x.id === id), e = pinError(v('pr_1'), v('pr_2')); if (e) return toast(e);
  setPin(u, v('pr_1')); u.mustChange = true; touchData(); logAdd('Code PIN réinitialisé', 'users', u.id, `${u.name} : code provisoire donné par l'administrateur`); persistLog(); closeModal(); render(); toast('Code provisoire enregistré');
}
function openMe() {
  const u = curUser(); if (!u) return go('comptes');
  sheet('Mon compte', $t`<div style="display:flex;align-items:center;gap:12px;margin-bottom:16px"><span class="av">${esc(initials(u.name))}</span><div><b>${esc(u.name)}</b><div class="small muted">${roleOf(u)} · connecté depuis ${dt(new Date(SESSION.at || Date.now()).toISOString())}</div></div></div>
    <div class="grid" style="gap:8px"><button class="btn sec block" onclick="lockNow()">${ic('lock')} Verrouiller maintenant</button><button class="btn sec block" onclick="openPinChange()">${ic('key')} Changer mon code PIN</button><button class="btn sec block" onclick="window.jf={q:'',u:'${u.id}',a:'',lim:80};go('comptes')">${ic('list')} Voir mes actions</button></div>`, '');
}
function lockNow(auto) {
  const u = curUser();
  if (u) { logAdd(auto ? 'Verrouillage automatique' : 'Verrouillage', 'session', u.id, u.name); persistLog(); }
  setSession({}); LK = lkInit(); closeModal(); render();
}

/* ---------- Rapport complet consulté sans code, sur cet appareil ---------- */
function startVisit(id) { setSession({ visitor: true, at: Date.now() }); lastAct = Date.now(); LK = lkInit(); logAdd('Consultation sans code', 'session', id, pubLabel(id)); persistLog(); go(id); }
function endVisit() { setSession({}); setEntry('membres'); LK = lkInit(); go('dashboard'); }
function publicPersonCard(id) {
  const p = mById(id); if (!p) return;
  sheet(esc(callName(p)), $t`<div style="margin:-4px 0 12px">${who(p, [p.nick ? p.name : '', lifeSpan(p), $x(p.foyer)].filter(Boolean).join(' · '))}</div>
    ${deceased(p) ? $t`<div class="actions-row" style="margin-bottom:6px"><span class="pill ne">${p.gender === 'F' ? 'Décédée' : 'Décédé'}${p.death ? ' · ' + esc(fmtLife(p.death)) : ''}</span></div>` : ''}
    ${p.birth ? $t`<p class="small muted">${p.gender === 'F' ? 'Née' : 'Né'} : ${esc(fmtLife(p.birth))}</p>` : ''}${familyLinks(p)}`, '', true);
}
const _openPersonCard = openPersonCard, _openMemberCard = openMemberCard;
window.openPersonCard = id => isVisitor() ? publicPersonCard(id) : _openPersonCard(id);
window.openMemberCard = id => isVisitor() ? publicPersonCard(id) : _openMemberCard(id);
// Rapport de transparence en consultation (sans les autres rapports ni l'export Excel)
Pages.transparence = () => {
  RP.type = 'transparence'; if (RP.preset === 'perso') RP.preset = 'annee';
  const r = buildReport();
  return head('Rapport de transparence', 'D\'où vient l\'argent de la famille, où il va, où il se trouve et qui a payé') + $t`
  <div class="filters"><select class="select" onchange="RP.preset=this.value;render()">${PRESETS.filter(p => p[0] !== 'perso').map(([k, l]) => opt(k, l, RP.preset === k)).join('')}</select><span class="muted small">${r.p.label}</span>
    <div class="actions-row" style="margin-left:auto"><button class="btn sec" onclick="shareReport()">${ic('msg')} WhatsApp</button><button class="btn pri" onclick="printHtml(reportDoc(lastReport))">${ic('print')} Imprimer / PDF</button></div></div>
  <div class="paper">${reportDoc(r)}</div>`;
};

/* ---------- Passation : passer la main à une autre personne ---------- */
function openHandover() {
  if (!can('admin')) return denied('admin');
  const me = curUser(), others = activeUsers().filter(u => u.id !== me.id);
  sheet('Passer la main', $t`<p class="muted" style="margin:-4px 0 12px">La personne qui reprend la gestion a son propre compte et son propre code. Tout ce qui a été fait avant reste au journal, avec le nom de son auteur.</p>
    <div class="field"><label for="h_to">Qui prend la gestion ?</label><select class="select" id="h_to" onchange="$('#h_new').hidden=this.value!=='new'">${opt('new', '+ Une nouvelle personne (créer son compte)')}${others.map(u => opt(u.id, $t`${u.name} (${roleOf(u)})`)).join('')}</select></div>
    <div id="h_new"><div class="field"><label for="h_n">Nom de la personne</label><input class="input" id="h_n" list="h_pp" autocomplete="off"><datalist id="h_pp">${members().map(m => $t`<option value="${esc(m.name)}">`).join('')}</datalist></div>
      <div class="f2"><div class="field"><label for="h_p1">Code PIN provisoire</label><input class="input" id="h_p1" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div><div class="field"><label for="h_p2">Confirmer</label><input class="input" id="h_p2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"></div></div>
      <div class="small muted" style="margin:-4px 0 12px">À sa première connexion, la personne choisira son propre code.</div></div>
    <div class="field"><label>Son rôle</label><div class="chips" id="h_r"><button type="button" class="on" data-v="admin" onclick="pickChip(this)">Administrateur</button><button type="button" data-v="tresorier" onclick="pickChip(this)">Trésorier</button></div></div>
    <div class="field"><label>Et vous, ${esc(me.name)} ?</label><div class="chips" id="h_me"><button type="button" class="on" data-v="keep" onclick="pickChip(this)">Je garde mon accès</button><button type="button" data-v="lecture" onclick="pickChip(this)">Je passe en lecture seule</button><button type="button" data-v="off" onclick="pickChip(this)">Je n'ai plus accès</button></div></div>
    <div class="alert wa">Avant de signer, comptez ensemble les espèces et vérifiez les soldes Mobile Money et banque : le procès-verbal indique ce que l'application attend dans chaque caisse. Un comptage fait aujourd'hui avec « Compter l'argent » y est écrit tout seul.</div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="doHandover()">Passer la main</button>`, true);
}
function doHandover() {
  if (!can('admin')) return denied('admin');
  const me = curUser(), sel = v('h_to'), role = dv('h_r') || 'admin', mine = dv('h_me') || 'keep';
  if (role !== 'admin' && mine !== 'keep' && !activeUsers().some(u => u.role === 'admin' && u.id !== me.id && u.id !== sel)) return toast('Il faut un administrateur : donnez ce rôle à la personne ou gardez votre accès');
  let t;
  if (sel === 'new') {
    const name = v('h_n').trim(); if (!name) return toast('Indiquez le nom de la personne');
    const e = pinError(v('h_p1'), v('h_p2')); if (e) return toast(e);
    t = { id: uid(), name, role, active: true, created: new Date().toISOString(), mustChange: true }; setPin(t, v('h_p1')); users().push(t);
    logAdd('Compte créé', 'users', t.id, `${t.name} · ${roleOf(t)} (passation)`);
  } else { t = users().find(u => u.id === sel); Object.assign(t, { role, active: true }); }
  const act = members().filter(m => memberActive(m, today())), last = k => (S.tx.filter(x => x.type === k).map(x => x.ref || '').sort().pop()) || '—';
  const h = { id: uid(), at: new Date().toISOString(), fromName: me.name, toName: t.name, role, mine, bal: accounts().map(a => { const c = countsOf(a.id)[0]; return [a.name, balanceAt(undefined, a.id), ...(c && c.date === today() ? [c.got] : [])]; }), total: balanceAt(),
    members: act.length, dues: act.reduce((s, m) => s + obligations(m).total, 0), owed: owedTotal(), lent: lentTotal(), ops: S.tx.length, refs: ['in', 'out', 'tr'].map(last) };
  (S.handovers ||= []).push(h); touchData();
  if (mine === 'lecture') me.role = 'lecture'; else if (mine === 'off') me.active = false;
  logAdd('Passation', 'users', h.id, `${me.name} → ${t.name} (${UROLES[role].l})`, `Soldes remis : ${h.bal.map(([n, b]) => `${n} ${ar(b)}`).join(', ')} · total ${ar(h.total)}`);
  persistLog(); showHandover(h.id, true);
}
function handoverHtml(h) {
  const s = S.settings, d = new Date(h.at);
  return $t`<div class="doc">${docHead('Procès-verbal de passation', $t`Le ${dloc(d, { day: 'numeric', month: 'long', year: 'numeric' })} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`)}
  <p>La gestion de l'association <b>${esc(s.name)}</b>${s.fullName ? ` (${esc(s.fullName)})` : ''} est transmise par <b>${esc(h.fromName)}</b> à <b>${esc(h.toName)}</b>, qui devient ${esc($x(UROLES[h.role].l).toLowerCase())}.</p>
  <h4>Argent remis</h4>${htbl(['Caisse', 'Selon l\'application·', 'Compté / vérifié·'], h.bal.map(([n, b, got]) => [esc(n), ar(b), got === undefined ? '' : ar(got)]), ['Total', ar(h.total), ''])}
  <h4>Situation à la date de la passation</h4>${htbl(['', 'Valeur·'], [['Membres actifs', h.members], ['Reste à encaisser auprès des membres', ar(h.dues)], ...(h.owed ? [['L\'association doit (emprunts, aides promises…)', ar(h.owed)]] : []), ...(h.lent ? [['Argent prêté, à récupérer', ar(h.lent)]] : []), ['Opérations enregistrées', h.ops], ['Dernier reçu', h.refs[0]], ['Dernier bon de sortie', h.refs[1]], ['Dernière pièce de mouvement', h.refs[2]]])}
  <p style="margin-top:12px">Sont aussi remis : carnets de reçus, chéquier, relevés bancaires, justificatifs des sorties, téléphone ou compte Mobile Money (code à changer par la personne qui reprend).</p>
  <p>Observations : ………………………………………………………………………………………………</p>
  <div class="sign" style="grid-template-columns:repeat(3,1fr);gap:18px"><div>La personne sortante<br><b>${esc(h.fromName)}</b></div><div>La personne entrante<br><b>${esc(h.toName)}</b></div><div>Le Président<br><b>${esc(s.president)}</b></div></div>
  <div class="foot">${esc(s.name)} · procès-verbal généré le ${fdate(today())}</div></div>`;
}
const handoverText = h => $t`*${S.settings.name} — Passation*\n${dt(h.at)}\n${h.fromName} → ${h.toName} (${UROLES[h.role].l})\n\nArgent remis :\n${h.bal.map(([n, b]) => $t`• ${n} : ${ar(b)}`).join('\n')}\nTotal : *${ar(h.total)}*\nReste à encaisser auprès des membres : ${ar(h.dues)}` + (h.owed ? $t`\nL'association doit : ${ar(h.owed)}` : '') + (h.lent ? $t`\nArgent prêté, à récupérer : ${ar(h.lent)}` : '');
function showHandover(id, fresh) {
  const h = (S.handovers || []).find(x => x.id === id); if (!h) return;
  sheet('Procès-verbal de passation', $t`${fresh ? $t`<div class="alert ok" style="margin-top:0">La main est passée. Imprimez ce procès-verbal et faites-le signer par les deux personnes.</div>` : ''}<div class="paper" style="padding:22px">${handoverHtml(h)}</div>`,
    $t`<button class="btn sec" onclick="shareText(handoverText(S.handovers.find(x=>x.id==='${id}')),'Passation','')">${ic('msg')} WhatsApp</button><button class="btn sec" onclick="printHtml(handoverHtml(S.handovers.find(x=>x.id==='${id}')))">${ic('print')} Imprimer / PDF</button><button class="btn pri" onclick="closeModal();render()">Terminer</button>`, true);
}

/* ---------- Page « Comptes & journal » ---------- */
const actCls = a => /^Ajout|^Compte créé|ouvert$|mise en ligne$/.test(a) ? 'ok' : /^Modification|^Code|modifié$/.test(a) ? 'wa' : /^Suppression|^Échec|fermé$|coupée$/.test(a) ? 'ko' : /^Connexion|^Verrouillage|^Consultation/.test(a) ? 'ne' : 'go';
function logRows(list) { return [H(['Date et heure', 'Qui', 'Action', 'Quoi', 'Détail', 'Sceau']), ...list.map(e => [dt(e.at), e.un || 'Sans compte', e.a, $log(e.t), $log(e.d), e.h])]; }
function exportLog() { download(`${slug($x('Journal des actions'))}-${today()}.xlsx`, XL.blob([{ name: 'Journal des actions', cols: [17, 22, 22, 70, 50, 22], rows: [...xhead('Journal des actions'), ...logRows((S.log || []).slice().sort((a, b) => b.at.localeCompare(a.at)))] }])); logAdd('Export', 'log', '', 'Journal des actions exporté en Excel'); persistLog(); toast('Journal téléchargé'); }
Pages.comptes = () => {
  const me = curUser(), adm = can('admin'), us = users().slice().sort((a, b) => (b.active !== false) - (a.active !== false) || a.name.localeCompare(b.name));
  const F = window.jf ||= { q: '', u: '', a: '', lim: 80 };
  let L = (S.log || []).slice().sort((a, b) => b.at.localeCompare(a.at));
  if (F.u) L = L.filter(e => F.u === '-' ? !e.u : e.u === F.u);
  if (F.a) L = L.filter(e => e.a === F.a);
  if (F.q.trim()) { const q = flat(F.q.trim()); L = L.filter(e => findText(e, e => `${e.un} ${e.a} ${e.t} ${e.d} ${$x(e.a)} ${$log(e.t)} ${$log(e.d)}`).includes(q)); }
  const bad = logCheck(), acts = [...new Set((S.log || []).map(e => e.a))].sort(), hv = (S.handovers || []).slice().reverse(), first = (S.log || [])[0];
  const userRow = u => $t`<tr><td class="main-cell" data-l=""><div style="display:flex;align-items:center;gap:10px"><span class="av">${esc(initials(u.name))}</span><div><b>${esc(u.name)}</b>${me && u.id === me.id ? $t` <span class="pill xs go">vous</span>` : ''}<div class="small muted">${roleOf(u)}</div></div></div></td>
    <td data-l="Dernière connexion" class="small">${u.lastLogin ? dt(u.lastLogin) : '—'}</td><td data-l="État">${u.active === false ? $t`<span class="pill ne">Bloqué</span>` : u.mustChange ? $t`<span class="pill wa">Code à choisir</span>` : $t`<span class="pill ok">Actif</span>`}</td>
    <td class="n" data-l=""><div class="row-act">${adm ? $t`<button class="icon-btn" title="Donner un nouveau code" onclick="openPinReset('${u.id}')">${ic('key')}</button><button class="icon-btn" title="Modifier" onclick="openUser('${u.id}')">${ic('edit')}</button>` : ''}<button class="icon-btn" title="Voir ses actions" onclick="window.jf.u='${u.id}';window.jf.lim=80;render()">${ic('list')}</button></div></td></tr>`;
  return head('Comptes & journal', 'Qui peut faire quoi, et qui a fait quoi et quand') +
  (!hasUsers() ? $t`<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>${ic('shield')} Sécurisez l'application</h3></div>
      <p class="muted">Aujourd'hui, toute personne qui ouvre l'application sur cet appareil peut tout modifier. Avec des comptes :</p>
      <ul class="small" style="margin:8px 0 14px 18px;line-height:1.7"><li>l'application demande un code PIN à chaque ouverture et se verrouille seule après quelques minutes sans activité ;</li><li>chacun a son rôle : administrateur, trésorier, secrétaire ou lecture seule ;</li><li>chaque ajout, modification ou suppression est noté au journal avec le nom de son auteur ;</li><li>vous pouvez passer la main à une autre personne avec un procès-verbal de passation.</li></ul>
      <button class="btn pri" onclick="openUser()">${ic('shield')} Créer mon compte administrateur</button></div>`
  : $t`<div class="card flat-m" style="margin-bottom:16px"><div class="card-h"><h3>Comptes</h3></div>
      <div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Personne</th><th>Dernière connexion</th><th>État</th><th></th></tr></thead><tbody>${us.map(userRow).join('')}</tbody></table></div>
      <div class="actions-row" style="margin-top:12px">${adm ? $t`<button class="btn pri" onclick="openUser()">${ic('plus')} Ajouter un compte</button><button class="btn sec" onclick="openHandover()">${ic('swap')} Passer la main</button>` : ''}${me ? $t`<button class="btn ghost" onclick="openPinChange()">${ic('key')} Changer mon code</button>` : ''}</div>
      ${adm ? $t`<div class="small muted" style="margin-top:12px;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center"><span>Code de secours ${S.recovery ? $t`créé le ${dt(S.recovery.at)}` : 'non créé'} · <button class="link" onclick="regenRecovery()">en créer un nouveau</button></span>
        <label style="display:flex;align-items:center;gap:6px">Verrouillage automatique après <select class="select" style="width:auto;padding:4px 8px" onchange="S.settings.lockMin=+this.value;save();toast('Enregistré')">${[3, 5, 10, 15, 30].map(n => opt(n, $t`${n} min`, (S.settings.lockMin || 10) === n)).join('')}</select> sans activité</label></div>` : ''}</div>`) +
  $t`<div class="grid g4" style="margin-bottom:16px">${Object.values(UROLES).map(r => $t`<div class="card tile"><div class="l">${r.l}</div><div class="d" style="margin-top:4px">${r.d}</div></div>`).join('')}</div>
  <div class="card" style="margin-bottom:16px"><div class="card-h" style="margin:0"><div><h3>${ic('globe')} Page publique</h3><div class="sub">Ce qu'un visiteur peut voir sans code se règle sur une seule page. ${pubOn().length ? $t`Ouvert en ce moment : ${pubOn().map(id => $x(pubLabel(id))).join(', ')}.` : 'En ce moment, rien n\'est ouvert.'}</div></div><button class="btn sec sm" onclick="go('publique')">Régler</button></div></div>
  ${hv.length ? $t`<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Passations</h3></div>${hv.map(h => $t`<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line-2)"><div style="min-width:0"><b>${esc(h.fromName)} → ${esc(h.toName)}</b><div class="small muted">${dt(h.at)} · ${UROLES[h.role].l} · ${ar(h.total)} remis</div></div><button class="btn ghost sm" style="margin-left:auto" onclick="showHandover('${h.id}')">${ic('file')} Procès-verbal</button></div>`).join('')}</div>` : ''}
  <div class="card flat-m"><div class="card-h"><div><h3>Journal des actions</h3><div class="sub">${(S.log || []).length} action(s)${first ? $t` depuis le ${dt(first.at)}` : ''} · ${bad ? $t`<span class="bad">⚠ Une partie du journal a été modifiée en dehors de l'application</span>` : $t`<span class="good">journal intact</span>`}</div></div><button class="btn ghost sm" onclick="exportLog()">${ic('xls')} Excel</button></div>
    <div class="filters"><input class="input grow" id="jq" type="search" placeholder="Rechercher : nom, n° de pièce, montant…" value="${esc(F.q)}" oninput="seek(this,v=>{window.jf.q=v;window.jf.lim=80})">
      <select class="select" onchange="window.jf.u=this.value;window.jf.lim=80;render()">${opt('', 'Toutes les personnes')}${opt('-', 'Sans compte / visiteur', F.u === '-')}${users().map(u => opt(u.id, u.name, F.u === u.id)).join('')}</select>
      <select class="select" onchange="window.jf.a=this.value;window.jf.lim=80;render()">${opt('', 'Toutes les actions')}${acts.map(a => opt(a, a, F.a === a)).join('')}</select></div>
    ${L.length ? $t`<div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Quoi</th><th>Quand</th><th>Qui</th><th>Action</th></tr></thead><tbody>${L.slice(0, F.lim).map(e => $t`<tr><td class="main-cell" data-l=""><div>${esc($log(e.t))}${e.d ? $t`<div class="small muted">${esc($log(e.d))}</div>` : ''}</div></td><td data-l="Quand" class="nowrap small">${dt(e.at)}</td><td data-l="Qui">${e.un ? esc(e.un) : $t`<span class="muted">Sans compte</span>`}</td><td data-l="Action"><span class="pill xs ${actCls(e.a)}">${esc(e.a)}</span></td></tr>`).join('')}</tbody></table></div>
      ${L.length > F.lim ? $t`<button class="btn sec block" style="margin-top:12px" onclick="window.jf.lim+=200;render()">Afficher plus (${L.length - F.lim} restantes)</button>` : ''}` : $t`<div class="empty">Aucune action pour ces critères</div>`}
  </div>`;
};
PAGES.splice(PAGES.findIndex(p => p[0] === 'agenda') + 1, 0, ['comptes', 'Comptes & journal', 'shield']);

/* ---------- Démarrage avec les vraies données : journal neuf, puis création du compte administrateur ---------- */
const _doSetup = doSetup;
window.doSetup = function () {
  const before = S; AUDIT_ON = false;
  try { _doSetup(); } finally { AUDIT_ON = true; }
  if (S === before) { SNAP = snapOf(); return; }
  S.users = []; S.log = []; S.meta = { rev: 1, changed: new Date().toISOString(), uid: uid() }; setSession({});
  logAdd('Création', 'settings', '', `Démarrage de « ${S.settings.name} » avec ses propres données`); rawSave(); SNAP = snapOf();
  setTimeout(() => $('#modal').classList.contains('open') || openUser(), 500);
};
// Exports de rapports : on note qui a partagé quoi
for (const [n, how] of [['excelReport', 'exporté en Excel'], ['shareReport', 'partagé (WhatsApp)']]) {
  const f = window[n];
  window[n] = function (...a) { const r = f.apply(this, a); if (lastReport) { logAdd('Export', 'report', RP.type, `Rapport « ${lastReport.title} » ${how}`, String(inFr(() => Rep[RP.type](period()).sub) || '').replace(/<[^>]+>/g, '')); persistLog(); } return r; };
}

/* ---------- Droits : chaque action vérifie le rôle de la personne connectée ---------- */
const GUARDS = {
  money: ['openGoal', 'saveGoal', 'delGoal', 'openPut', 'savePut', 'goalPay', 'openGoalEnd', 'saveGoalEnd', 'goalAgain', 'openNew', 'openPay', 'savePay', 'delTxs', 'openCount', 'saveCount', 'fixCount', 'delCount', 'openGroup', 'saveGroup', 'groupDone', 'openPaidTo', 'savePaidTo', 'openCotis', 'saveCotis', 'openContrib', 'saveContrib', 'openAide', 'saveAide', 'openTx', 'saveTx', 'delTx', 'openLoan', 'openLend', 'saveLoan', 'openPayDebt', 'openRepay', 'saveRepay', 'openDebtEdit', 'saveDebtEdit', 'delDebt', 'openClose', 'closeDebt', 'reopenDebt', 'openDebtTx', 'saveDebtTx', 'openShort', 'payDone', 'shortBack', 'shortFrom', 'shortMove', 'shortLoan', 'shortAdv', 'shortLater', 'shortSave', 'openSigners', 'saveSigners', 'shareDebt', 'openRecurPay', 'saveRecurPay', 'remind', 'seePage', 'sharePage', 'pageCopy', 'openTour', 'tourSend', 'openInbox', 'ibPaste', 'ibRead', 'ibIs', 'ibDecl', 'ibPay', 'ibAide', 'ibTx', 'declGo', 'openBulletin', 'buSee', 'buSend', 'buCopy', 'buSkip', 'pfAdd', 'pfDel', 'openPhotoFor', 'pfPick', 'openSign', 'saveSign', 'sigDel', 'gdSave'],
  join: ['openFile', 'importBackup', 'askRestore', 'askJoin', 'doJoin', 'joinSame', 'exportBackup', 'shareBackup'],
  people: ['openFace', 'faceLoad', 'saveFace', 'delFace', 'numberAll', 'openPerson', 'savePerson', 'delPerson', 'openMany', 'manyContacts', 'saveMany'],
  activities: ['goalAsk', 'agDate', 'openWord', 'saveWord', 'openVotes', 'openVote', 'saveVote', 'delVote', 'openBallot', 'saveBallot', 'openRecurring', 'saveRecurring', 'delRecurring', 'openCollecte', 'saveCollecte', 'delCollecte', 'openEvent', 'saveEvent', 'delEvent', 'openRoll', 'saveRoll', 'openDec', 'saveDec', 'openFine', 'evNext', 'openPost', 'savePost', 'delPost', 'postFiles', 'postVideo', 'openReplies', 'repPaste', 'repRead', 'repTake', 'repAll', 'repDone', 'repPut', 'repDrop', 'repIs'],
  echo: ['react', 'vote', 'saveComment', 'delEcho', 'askMe', 'saveMe'],
  admin: ['openBoard', 'saveBoard', 'agShut', 'savePub', 'famNew', 'setFamKids', 'famShare', 'pubCloseAll', 'setPubNames', 'pubAsk', 'pubGo', 'pubCut', 'saveSettings', 'addAideRow', 'openSetup', 'doSetup', 'askReplace', 'doRestore', 'undoRestore', 'gdRestore', 'gdPick', 'saveGdId', 'setStorage', 'gdSwitchAccount', 'stepsHide', 'openClosing', 'saveClosing', 'openReopen', 'saveReopen']
};
for (const [p, fns] of Object.entries(GUARDS)) for (const n of fns) {
  const f = window[n]; if (typeof f !== 'function') continue;
  window[n] = function (...a) { if (!can(p)) return denied(p); return f.apply(this, a); };
}
// On cache les boutons qu'une personne ne peut pas utiliser (et, sans code, tout ce qui modifie ou envoie des messages)
const GUARD_OF = {}; for (const [p, fns] of Object.entries(GUARDS)) for (const n of fns) GUARD_OF[n] = p;
const VISIT_OFF = ['openPostShare', 'postSend', 'shareText', 'remind', 'shareReceipt', 'openMe', 'go', 'openDebt', 'debtPaper', 'dtab'];
function pruneActions(root) {
  if (!root) return;
  // d'abord, on remet ce qui avait été caché pour une autre personne (changement de compte sans recharger la page)
  root.querySelectorAll('[data-pruned]').forEach(el => { if (el.dataset.pruned === 'h') el.style.display = el.dataset.disp || ''; else { el.setAttribute('onclick', el.dataset.oc || ''); el.style.cursor = ''; } delete el.dataset.pruned; });
  if (!hasUsers()) return;
  const vis = isVisitor();
  root.querySelectorAll('[onclick],[onchange]').forEach(el => {
    if (el.closest('#lock, #tabnav, #sidenav, #user-box, #mtop-user')) return;
    const names = ((el.getAttribute('onclick') || '') + ' ' + (el.getAttribute('onchange') || '')).match(/[A-Za-z_$][\w$]*(?=\s*\()/g) || [];
    if (names.every(n => (!GUARD_OF[n] || can(GUARD_OF[n])) && !(vis && VISIT_OFF.includes(n)))) return;
    if (/^(BUTTON|A|INPUT|SELECT|LABEL)$/.test(el.tagName)) { el.dataset.disp = el.style.display; el.style.display = 'none'; el.dataset.pruned = 'h'; }
    else { el.dataset.oc = el.getAttribute('onclick') || ''; el.removeAttribute('onclick'); el.style.cursor = 'default'; el.dataset.pruned = 'c'; }
  });
}

/* ---------- Affichage : écran de connexion, menus selon le compte, verrouillage automatique ---------- */
const _render = render, _renderNav = renderNav;
window.render = function () {
  if (isVisitor() && page !== HERE) setSession({}); // il quitte le rapport : la consultation est finie
  document.body.classList.toggle('visitor', isVisitor());
  if (pubGate()) { hideLock(); showPub(); return linkGo(); }
  hidePub();
  if (isLocked()) { $('#main').innerHTML = ''; closeModal(); renderNav(); showLock(); return; }
  hideLock();
  _render(); pruneActions(document.body);
  const u = curUser(); if (u && u.mustChange && !$('#modal').classList.contains('open')) openPinChange(true);
  linkGo(); // lien ouvert depuis un message (actu.js)
};
const _sheet = sheet;
window.sheet = function (...a) { const r = _sheet.apply(this, a); pruneActions($('#sheet')); return r; };
window.renderNav = function () {
  _renderNav();
  const u = curUser(), vis = isVisitor(), box = $('#user-box'), mt = $('#mtop-user');
  if (vis) {
    const nav = $t`<button class="nav" onclick="pubHome()">${ic('home')}<span>Page d'accueil</span></button><button class="nav on">${ic('file')}<span>Rapport</span></button>`;
    $('#sidenav').innerHTML = $t`<div class="nav-sec">Consultation sans code</div>${nav}`; $('#tabnav').innerHTML = nav + $t`<button class="nav" onclick="endVisit()">${ic('lock')}<span>Connexion</span></button>`;
  }
  if (box) box.innerHTML = u ? $t`<button class="ubox" onclick="openMe()" title="Mon compte"><span class="av">${esc(initials(u.name))}</span><span><b>${esc(u.name)}</b><small>${roleOf(u)}</small></span>${ic('lock')}</button>`
    : vis ? $t`<button class="ubox" onclick="endVisit()"><span class="av">${ic('user')}</span><span><b>Consultation sans code</b><small>Se connecter</small></span>${ic('lock')}</button>`
    : hasUsers() ? '' : $t`<button class="ubox warn" onclick="go('comptes')">${ic('shield')}<span><b>Application non protégée</b><small>Créer un compte avec code PIN</small></span></button>`;
  if (mt) mt.innerHTML = $t`<button class="icon-btn" onclick="${u ? 'openMe()' : vis ? 'endVisit()' : "go('comptes')"}" aria-label="${u ? 'Mon compte' : 'Connexion'}">${ic(u ? 'user' : vis ? 'lock' : 'shield')}</button>`;
  document.body.classList.toggle('no-money', !can('money'));
};
let lastAct = Date.now();
['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => document.addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true, capture: true }));
const idleTooLong = () => Date.now() - lastAct > (S.settings.lockMin || 10) * 60000;
setInterval(() => { if ((curUser() || isVisitor()) && idleTooLong()) lockNow(true); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && (curUser() || isVisitor()) && idleTooLong()) lockNow(true); });
