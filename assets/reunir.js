/* ===== Deux appareils sans Google : leurs saisies sont réunies à partir d'un fichier (WhatsApp, Bluetooth, câble) =====
   Chaque fichier envoyé porte le nom de sa version, et l'appareil garde cette version. Au retour, on compare avec la dernière version
   que les deux appareils avaient en commun : on sait ce que chacun a changé, champ par champ. Sans version commune, le journal des actions
   dit ce qui a été supprimé et quelle modification est la plus récente. Le résultat est le même sur chaque appareil. */
'use strict';
const VER_MAX = 40, BASE_MAX = 20;
const seenBoth = (a, b) => [...new Set([...((a || {}).seen || []), ...((b || {}).seen || [])])].filter(x => /^[a-z0-9]{8,16}$/.test(x)).sort().slice(-VER_MAX); // l'heure est au début du nom : l'ordre est celui du temps

/* ---------- Versions gardées (avec les photos, hors de la mémoire des données) ---------- */
async function verKeep(d) {
  const w = (d.meta || {}).ver; if (!w || w.rev !== d.meta.rev || !/^[a-z0-9]{8,16}$/.test(w.id)) return;
  try {
    await mPut({ id: 'base:' + w.id, js: toText(Object.assign({}, d, { log: undefined, medias: undefined })) });
    const L = (await mKeys()).filter(x => String(x).startsWith('base:')).sort(); for (const x of L.slice(0, Math.max(0, L.length - BASE_MAX))) await mDel(x);
  } catch { /* pas de place : la réunion se fera d'après le journal */ }
}
async function verMark() { // juste avant de fabriquer un fichier
  dsId(); const m = S.meta, rev = dataRev(); m.rev = rev;
  if (!m.ver || m.ver.rev !== rev) { m.ver = { id: (Date.now().toString(36) + uid()).slice(0, 13), rev }; m.seen = seenBoth(m, { seen: [m.ver.id] }); rawSave(); }
  await verKeep(S);
}
// La dernière version connue des deux appareils et gardée ici. S'ils se sont envoyé leurs fichiers en même temps, il y en a deux, faites chacune de son côté :
// on les réunit d'abord entre elles. Sinon, ce que l'un supprime ensuite reviendrait par l'autre
async function verBase(a, b, deep = 0) { // a, b : ce que chacun connaît (meta)
  const has = new Set((b || {}).seen || []), V = [];
  for (const x of seenBoth(a).filter(x => has.has(x)).reverse()) {
    if (V.some(v => ((v.meta || {}).seen || []).includes(x))) continue; // déjà comprise dans une version plus récente
    const m = await mGet('base:' + x).catch(() => null); if (m) try { const d = fromText(m.js); if (okData(d)) V.push(d); } catch { /* abîmée : on prend la précédente */ }
    if (V.length && deep > 5) break;
  }
  let r = V.pop() || null; while (V.length) { const v = V.pop(), w = await verBase(r.meta, v.meta, deep + 1); r = inFr(() => mergeData(w || {}, r, v, !w)).data; }
  return r;
}

/* ---------- Comparer ---------- */
// Mêmes données de départ : même origine, ou au moins une fiche en commun (le numéro interne d'une fiche est tiré au hasard)
function sameRoot(d) {
  if (d.settings.demo || S.settings.demo) return false; const u = (d.meta || {}).uid; if (u && u === (S.meta || {}).uid) return true;
  const have = new Set([...S.members, ...S.tx].map(x => x.id)); return [...d.members, ...d.tx].some(x => have.has(x.id));
}
// Ce que le journal d'une version sait de chaque fiche : l'heure de ses changements, la dernière saisie faite par une personne (hand), et si elle a été supprimée
function logFacts(d) {
  const M = new Map();
  for (const e of d.log || []) if (AUD[e.o] || e.o === 'users') { const key = e.o + '|' + e.ref; let x = M.get(key); if (!x) M.set(key, x = { at: [], last: '', hand: '', gone: false }); x.at.push(Date.parse(e.at));
    if (e.a === 'Synchronisation') continue; // décidé par l'application, pas par une personne
    if (e.at >= x.last) { x.last = e.at; x.gone = e.a === 'Suppression'; } if (e.a !== 'Suppression' && e.at > x.hand) x.hand = e.at; }
  return M;
}
const joinPlan = (d, base) => inFr(() => mergeData(base || {}, S, d, !base, { mine: logFacts(S), theirs: logFacts(d) }));
const JOIN_L = { tx: 'Opérations', debts: 'Dettes et prêts', members: 'Personnes', collectes: 'Collectes', recurring: 'Activités mensuelles', events: 'Rendez-vous', counts: 'Comptages', posts: 'Actualités', echos: 'Commentaires et réactions', goals: 'Projets', puts: 'Argent mis de côté', users: 'Comptes', handovers: 'Passations' };
const plainJs = x => JSON.stringify(x, (k, v) => QUIET.includes(k) ? undefined : v);
function joinCount(a, b) { // de la version a à la version b : en plus, changées, supprimées
  const o = {}; let n = 0;
  for (const k of MERGE_KEYS) {
    const A = new Map((a[k] || []).map(x => [x.id, x])), B = new Map((b[k] || []).map(x => [x.id, x])), r = { plus: 0, chg: 0, less: 0 };
    for (const [id, y] of B) { const x = A.get(id); if (!x) r.plus++; else if (x !== y && JSON.stringify(x) !== JSON.stringify(y) && plainJs(x) !== plainJs(y)) r.chg++; }
    for (const id of A.keys()) if (!B.has(id)) r.less++;
    if (r.plus + r.chg + r.less) { o[k] = r; n += r.plus + r.chg + r.less; }
  }
  const s = x => { const y = Object.assign({}, x); QUIET.forEach(k => delete y[k]); return JSON.stringify(Object.entries(y).filter(([, v]) => v !== undefined && v !== '').sort((p, q) => cmp(p[0], q[0]))); };
  o.set = s(a.settings) !== s(b.settings); if (o.set) n++; o.n = n; return o;
}
const joinRows = c => Object.entries(JOIN_L).filter(([k]) => c[k]).map(([k, l]) => { const r = c[k]; return $t`<div class="ds"><span>${l}</span><b>${[r.plus ? `+ ${r.plus}` : '', r.chg ? $t`${r.chg} changée(s)` : '', r.less ? $t`${r.less} supprimée(s)` : ''].filter(Boolean).join(' · ')}</b></div>`; }).join('') + (c.set ? $t`<div class="ds"><span>Paramètres</span><b>changés</b></div>` : '');
const twinRefs = d => { const n = {}; d.tx.forEach(t => { if (t.ref) n[t.ref] = (n[t.ref] || 0) + 1; }); return Object.values(n).reduce((s, x) => s + x - 1, 0); };
// Un compte en plus, ou des droits changés : à voir avant d'accepter
const joinUsers = (a, b) => (b.users || []).map(u => { const w = (a.users || []).find(x => x.id === u.id); return !w ? $t`Compte en plus : ${esc(u.name)} (${roleOf(u)})` : w.role !== u.role ? $t`Droits changés : ${esc(u.name)} (${roleOf(w)} → ${roleOf(u)})` : ''; }).filter(Boolean);

/* ---------- Fichier reçu : réunir (même association), ou remplacer ---------- */
function openFile() { $('#imp').click(); }
function askRestore(d, from) {
  const medias = Array.isArray(d.medias) ? d.medias : []; delete d.medias; openPacks(d); window._restore = { d, from, medias }; // les photos ne restent jamais dans les données
  return sameRoot(d) ? askJoin() : askReplace();
}
const fileCard = (d, from, medias) => $t`<div class="card" style="padding:12px;margin-bottom:10px"><div class="small muted">Sauvegarde (${esc(from)})</div><b>${esc(d.settings.name)}</b><div class="small">${backupInfo(d)}${medias.length ? $t` · ${medias.length} photo(s)` : ''}</div></div>`;
async function askJoin() {
  const R = window._restore; if (!R) return; const { d, from, medias } = R, base = R.base = await verBase(d.meta, S.meta); if (window._restore !== R) return;
  const r = joinPlan(d, base), me = joinCount(S, r.data); R.plan = { r, s: S, rev: dataRev() };
  const they = joinCount(d, r.data), tw = twinRefs(r.data) - twinRefs(S), us = joinUsers(S, r.data), adm = can('admin');
  const old = $t`<button class="btn sec" onclick="askReplace()">${me.n ? 'Remplacer…' : 'Revenir à cette version…'}</button>`;
  if (!me.n) return sheet('Rien de nouveau dans ce fichier', $t`${fileCard(d, from, medias)}<div class="alert ok" style="margin-top:0">Cet appareil a déjà tout ce qui est dans ce fichier.</div>${they.n ? $t`<p><b>L'autre appareil n'a pas encore vos dernières saisies</b> (${they.n} fiche(s)) : envoyez-lui votre fichier, il choisira « Réunir ».</p>` : 'Les deux appareils ont les mêmes données.'}`,
    $t`${adm ? old : ''}<button class="btn ${they.n ? 'sec' : 'pri'}" onclick="joinSame()">Fermer</button>${they.n ? joinSend() : ''}`);
  sheet('Réunir les deux appareils', $t`<p class="muted" style="margin:-4px 0 12px">Ce fichier vient de la même association. Vos saisies et celles du fichier sont gardées toutes les deux.</p>${fileCard(d, from, medias)}
    <h4 style="margin:14px 0 4px">Ce que le fichier change ici</h4><div class="dt-l">${joinRows(me)}</div>
    ${us.length ? $t`<div class="alert wa">${us.join('<br>')}</div>` : ''}${r.notes.length ? $t`<div class="alert wa">${r.notes.length} fiche(s) changée(s) sur les deux appareils : la modification la plus récente est gardée, et le journal dit ce qui a été écarté.</div>` : ''}${tw > 0 ? $t`<div class="alert wa">${tw} numéro(s) de pièce donné(s) sur les deux appareils : la pièce la plus récente prendra le numéro suivant.</div>` : ''}
    ${they.n ? $t`<p class="small muted">L'autre appareil n'a pas encore ${they.n} fiche(s) d'ici : vous pourrez lui renvoyer le résultat juste après.</p>` : ''}`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button>${adm ? old : ''}<button class="btn pri" onclick="doJoin()">${ic('sync')} Réunir</button>`);
}
const joinSend = () => $t`<button class="btn pri" onclick="${navigator.canShare ? 'shareBackup' : 'exportBackup'}()">${ic(navigator.canShare ? 'share' : 'save')} ${navigator.canShare ? 'Envoyer mon fichier' : 'Télécharger mon fichier'}</button>`;
// Rien à changer ici, mais on retient que les deux appareils se connaissent
function joinSame() { const { d } = window._restore || {}; if (d) { S.meta = Object.assign({}, S.meta, { seen: seenBoth(S.meta, d.meta) }); rawSave(); verKeep(d); } window._restore = null; closeModal(); }
// Même numéro de pièce donné sur les deux appareils : la plus ancienne le garde. Le choix ne dépend pas de l'appareil qui réunit
function fixTwins() {
  const made = new Map(), by = new Map(); for (const e of S.log || []) if (e.o === 'tx' && e.a === 'Ajout' && !(made.get(e.ref) <= e.at)) made.set(e.ref, e.at);
  for (const t of S.tx) if (t.ref) by.set(t.ref, [...(by.get(t.ref) || []), t]);
  const at = t => (made.get(t.id) || '') + '|' + t.id, order = (a, b) => cmp(at(a), at(b)), L = [...by.values()].filter(x => x.length > 1).flatMap(x => x.sort(order).slice(1)).sort(order);
  for (const t of L) { t.refWas = t.ref; t.ref = nextRef(t.type, t.date); t._at = new Date().toISOString(); } return L;
}
function doJoin() {
  const { d, from, medias, base, plan } = window._restore || {}; if (!d || !safeCopy()) return; verKeep(d); // telle que reçue, avant tout changement de numéro
  const was = S, mineLog = S.log || [], rev = Math.max(dataRev(), (d.meta || {}).rev || 0) + 1, me0 = dsId(), them = (d.meta || {}).uid, r = plan && plan.s === S && plan.rev === dataRev() ? plan.r : joinPlan(d, base), n = joinCount(was, r.data); let renum = [];
  auditPause(() => {
    S = r.data; tidy(); logMerge(mineLog); renum = fixTwins();
    S.meta = Object.assign({}, S.meta, { uid: ST.mode === 'drive' ? me0 : [me0, them].filter(Boolean).sort()[0], rev, changed: new Date().toISOString(), seen: seenBoth(was.meta, d.meta), ver: undefined });
    inFr(() => { joinNotes(r.notes, renum); logAdd('Synchronisation', 'storage', '', 'Deux appareils réunis à partir d\'un fichier', `${from}${d.savedBy ? ' · ' + d.savedBy : ''}${d.savedAt ? ' · enregistré le ' + dt(d.savedAt) : ''}`); });
    save(); load();
  });
  ST.join = { at: new Date().toISOString(), by: String(d.savedBy || '').slice(0, 40) }; stSave(); syncSoon(); window._restore = null; closeModal(); render(); if (medias && medias.length) mUnpack(medias);
  if (isLocked()) return; const chk = r.notes.length + renum.length, dr = shutDrift(), left = joinCount(d, S).n;
  sheet('C\'est réuni', $t`<div class="alert ok" style="margin-top:0">Cet appareil a maintenant les saisies des deux.</div><div class="dt-l">${joinRows(n)}</div>
    ${chk ? $t`<h4 style="margin:14px 0 4px">À vérifier</h4>${[...r.notes.map(x => [x.desc, x.why]), ...renum.map(t => [`${t.refWas} → ${t.ref} · ${t.label}`, 'Ce numéro avait aussi été donné sur l\'autre appareil.'])].slice(0, 6).map(([a, b]) => $t`<div class="mv"><div><b>${esc($log(a))}</b><span class="small muted">${esc($log(b))}</span></div></div>`).join('')}${chk > 6 ? $t`<p class="small muted">Les autres points sont dans le journal des actions.</p>` : ''}` : ''}
    ${dr ? $t`<div class="alert ko">Les comptes clos ont changé depuis : ${esc(dr)}. Voyez le journal des actions.</div>` : ''}
    ${left ? $t`<div class="alert wa"><b>Dernière étape :</b> renvoyez votre fichier à l'autre appareil. Là-bas, ouvrez-le et touchez « Réunir » : les deux auront les mêmes données.</div>` : ''}`,
    $t`<button class="btn sec" onclick="closeModal()">Terminer</button>${left ? joinSend() : ''}`);
}
