/* ===== Preuves : photo du reçu, signature au doigt, rapport de contrôle, clôture des comptes approuvés =====
   Une opération garde le numéro de ses photos (t.pics ; l'image est rangée par media.js) et le trait de la signature (t.sig), dessiné sans passer par une image.
   Clore les comptes (S.settings.shut) : avant cette date, aucune opération ne peut plus être ajoutée, changée ni supprimée. */
'use strict';
Object.assign(IC, {
  camera: '<path d="M4 8h3.2l1.6-2.5h6.4L16.8 8H20a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 8z"/><circle cx="12" cy="13" r="3.4"/>',
  pen: '<path d="M3.5 19.5c3-1.5 4.5-5 6-8s2.7-5 4.3-4.2c1.7.9-.8 4.8-2.3 7.2-.9 1.5 1 2 2.5.7s2.3-2.2 3.3-1.7c.9.5.4 2 3.2 2"/>',
  stamp: '<path d="M9.5 13.5 10 9.8A3.2 3.2 0 1 1 14 9.8l.5 3.7"/><path d="M5 13.5h14v4H5z"/><path d="M6 20.5h12"/>'
});
const PF_MAX = 4, FEE_CATS = new Set(Object.values(FEES).map(f => f.cat)), inTx = id => S.tx.find(x => x.id === id);
const isFee = t => !!t.link && t.type === 'out' && FEE_CATS.has(t.cat); // petits frais liés à un mouvement : la pièce du mouvement suffit
const wantsProof = t => t.type === 'out' && !t.opening && !isFee(t);
const proofs = t => (t.pics || []).length + (sigOk(t.sig) ? 1 : 0), noProof = t => wantsProof(t) && !proofs(t);

/* ---------- Sur la pièce : ses preuves, ou deux boutons pour en ajouter ---------- */
function proofCard(t) {
  const ed = can('money'), P = t.pics || [], n = proofs(t), want = wantsProof(t); if (isVisitor() || !n && !ed) return '';
  const cut = (fn, l) => ed && !shutOn(t.date) ? $t`<button type="button" class="pf-x" onclick="${fn}" title="${l}" aria-label="${l}">${ic('x')}</button>` : '';
  const add = !ed ? '' : $t`<div class="pf-b">${P.length < PF_MAX ? $t`<button type="button" class="btn ${n || !want ? 'sec' : 'gold'} sm" onclick="$('#pf_f').click()">${ic('camera')} ${P.length ? 'Autre photo' : want ? 'Photo du reçu' : 'Ajouter une photo'}</button><input type="file" id="pf_f" accept="image/*" multiple hidden onchange="pfAdd('${t.id}',this)">` : ''}${t.type === 'out' && !sigOk(t.sig) ? $t`<button type="button" class="btn sec sm" onclick="openSign('${t.id}')">${ic('pen')} Faire signer</button>` : ''}</div>`;
  return $t`<div class="proof ${n ? 'has' : want ? 'no' : ''}"><div class="pf-t"><b>${n ? 'Preuves' : want ? 'Gardez une preuve' : 'Justificatif'}</b><small>${n ? '' : want ? 'La photo du reçu, ou la signature de la personne payée : tout le monde pourra vérifier.' : 'Bordereau, message Mobile Money, liste signée…'}</small></div>
    ${n ? $t`<div class="pf-l">${P.map((x, i) => $t`<span><button type="button" onclick="pfView('${t.id}',${i})" aria-label="Voir la photo">${phImg(x, false, t.ref)}</button>${cut(`pfDel('${t.id}','${x.id}')`, 'Retirer la photo')}</span>`).join('')}${sigOk(t.sig) ? $t`<span class="pf-s">${sigSvg(t.sig)}<small>${esc(t.sig.n)} · ${dt(t.sig.at)}</small>${cut(`sigDel('tx','${t.id}')`, 'Retirer la signature')}</span>` : ''}</div>${sigOff(t.sig, t.amount)}` : ''}${add}</div>`;
}
// Sur la page des opérations : les sorties récentes qui n'ont pas encore de preuve
function proofLine() {
  const t = today(), d0 = `${ymAdd(ymOf(t), -2)}-01`, L = S.tx.filter(x => x.date >= d0 && x.date <= t && wantsProof(x)), n = L.filter(noProof).length; if (!n || !can('money') || (window.of || {}).type === 'sans') return '';
  return $t`<div class="card cn"><div>${ic('camera')}<div><b>Preuves des dépenses</b><small>Ces 3 derniers mois : ${L.length - n} sur ${L.length} avec une photo ou une signature.</small></div></div><div class="actions-row"><button class="btn sec sm" onclick="Object.assign(window.of,{q:'',type:'sans',acc:'',month:''});window.olim=0;render()">Voir les ${n} sans preuve</button></div></div>`;
}
const pfView = (id, i) => { const t = inTx(id); if (t && (t.pics || []).length) viewPhotos(t.pics, i, $t`${docName(t)} ${t.ref}`); };
async function pfAdd(id, inp) {
  const t = inTx(id), L = [...inp.files].filter(f => !f.type || /^image\//.test(f.type)), left = PF_MAX - ((t || {}).pics || []).length, out = []; inp.value = ''; if (!t || !L.length) return;
  if (L.length > left) toast($t`${PF_MAX} photos au plus par opération`); else toast('Préparation de la photo…');
  for (const f of L.slice(0, Math.max(0, left))) try { out.push(await phAdd(f)); } catch (e) { toast(e.message); }
  const u = inTx(id); if (!out.length || !u || !can('money')) return; // entre-temps : opération supprimée, ou écran verrouillé
  u.pics = (u.pics || []).concat(out); save(); render(); showReceipt(id); toast(out.length > 1 ? 'Photos ajoutées' : 'Photo ajoutée');
}
function pfDel(id, pid) {
  if (!confirm($x('Retirer cette photo ?'))) return;
  withUndo('Photo retirée', () => { const t = inTx(id); t.pics = (t.pics || []).filter(x => x.id !== pid); if (!t.pics.length) delete t.pics; }, () => showReceipt(id));
}
// Photo partagée depuis une autre application : preuve d'une opération récente, ou nouvelle pour la famille
let PFS = [];
function openPhotoFor(files, text) {
  PFS = files; if (!can('activities')) return pfPick();
  sheet('Que faire de cette photo ?', choiceBtn('pfPick()', 'camera', 'La garder comme preuve', 'Photo d\'un reçu, d\'une facture, d\'un bordereau de la banque') + choiceBtn(`shareMedia(PFS,${esc(JSON.stringify(text || ''))},true)`, 'news', 'La publier dans les actualités', 'Pour la famille, avec un petit texte'), $t`<button class="btn sec" onclick="closeModal()">Annuler</button>`);
}
function pfPick() {
  const L = S.tx.filter(t => !t.opening && t.type !== 'in' && !isFee(t) && (t.pics || []).length < PF_MAX).sort((a, b) => noProof(b) - noProof(a) || newest(a, b)).slice(0, 25); if (!L.length) { closeModal(); return toast('Aucune opération pour cette photo'); }
  sheet('Pour quelle opération ?', $t`<p class="muted small" style="margin:-4px 0 10px">Les sorties sans preuve sont en premier.</p>${L.map(t => $t`<button type="button" class="btn sec block pick-b" onclick="pfAdd('${t.id}',{files:PFS})">${ic(proofs(t) ? 'check' : t.type === 'tr' ? 'swap' : 'up')}<span><b>${ar(t.amount)} · ${esc(t.label)}</b><small>${esc(t.ref)} · ${fdate(t.date)}${proofs(t) ? $t` · a déjà une preuve` : ''}</small></span></button>`).join('')}`, $t`<button class="btn sec" onclick="closeModal()">Annuler</button>`);
}
// À l'impression, les photos suivent la pièce
async function printReceipt(id) {
  const t = inTx(id), P = t.pics || []; if (!P.length) return printHtml(receiptHtml(t)); toast('Préparation de l\'impression…');
  $('#print').innerHTML = $t`<div class="paper">${receiptHtml(t)}<div class="doc pf-p"><h4>Justificatifs · ${esc(t.ref)}</h4>${P.map(x => phImg(x, true, t.ref)).join('')}</div></div>`;
  await Promise.race([mFill($('#print')), new Promise(r => setTimeout(r, 8000))]); setTimeout(() => window.print(), 60);
}

/* ---------- Signature au doigt : { n : nom, at : heure, a : somme signée, d : trait, w, h } ---------- */
const SG_W = 480, SG_H = 220; let SIGNP = null;
const sigOk = s => !!s && typeof s.d === 'string' && s.d.length < 15000 && /^[Ml\d\s-]+$/.test(s.d) && +s.w > 0 && +s.h > 0;
const sigSvg = s => sigOk(s) ? `<svg class="sig" viewBox="0 0 ${+s.w} ${+s.h}" role="img" aria-label="${esc($t`Signature de ${s.n}`)}"><path d="${s.d}"/></svg>` : '';
const sigOff = (s, amt) => sigOk(s) && s.a !== amt ? $t`<div class="alert ko" style="margin:10px 0 0">Signé pour ${ar(s.a)} : la somme a été changée depuis. Faites signer à nouveau.</div>` : '';
// Case de signature d'une pièce : vide à l'impression, ou signée au doigt
function signBox(l, n, s, amt) {
  if (!sigOk(s)) return $t`<div>${l}<br><b>${esc(n || '')}</b></div>`;
  return $t`<div class="signed">${sigSvg(s)}${l}<br><b>${esc(n || s.n)}</b><small>${!n || s.n === n ? $t`signé le ${dt(s.at)}` : $t`signé par ${esc(s.n)} le ${dt(s.at)}`}${s.a === amt ? '' : $t` · pour ${ar(s.a)}`}</small></div>`;
}
const sigOf = (k, id) => k === 'debt' ? dById(id) : inTx(id), sigBack = (k, id) => k === 'debt' ? debtPaper(id) : showReceipt(id);
// Garde la forme du trait avec peu de points : une signature pèse moins d'un millier de caractères
const sgSlim = (P, e) => {
  if (P.length < 3) return P; const a = P[0], b = P[P.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy); let k = 0, m = 0;
  for (let i = 1; i < P.length - 1; i++) { const x = P[i][0] - a[0], y = P[i][1] - a[1], d = n ? Math.abs(dy * x - dx * y) / n : Math.hypot(x, y); if (d > m) { m = d; k = i; } }
  return m <= e ? [a, b] : [...sgSlim(P.slice(0, k + 1), e).slice(0, -1), ...sgSlim(P.slice(k), e)];
};
const sgPath = (L, x0 = 0, y0 = 0) => L.map(s => `M${s[0][0] - x0} ${s[0][1] - y0}l` + (s.length > 1 ? s.slice(1).map((p, i) => `${p[0] - s[i][0]} ${p[1] - s[i][1]}`).join(' ') : '0 0')).join('').replace(/ -/g, '-');
function openSign(id, k = 'tx') {
  const x = sigOf(k, id); if (!x) return; const amt = k === 'debt' ? debtTotal(x) : x.amount, d = k === 'debt' ? x : x.debt && dById(x.debt);
  SIGNP = { id, k, amt, L: [], len: 0 };
  const say = !d ? 'Je reconnais avoir reçu' : isLent(d) ? 'Je reconnais avoir emprunté à l\'association' : k !== 'debt' ? 'Je reconnais avoir reçu' : d.kind === 'emprunt' ? 'Je reconnais avoir prêté à l\'association' : 'L\'association s\'engage à me verser';
  sheet('Faire signer', $t`<p class="muted" style="margin:-4px 0 12px">Donnez le téléphone à la personne : elle lit, puis signe avec le doigt dans le cadre.</p>
    <div class="sg-t">${say} <b>${ar(amt)}</b><br><small>${arLettres(amt)} · ${esc(x.label)}</small></div>
    <div class="field"><label for="sg_n">Nom de la personne qui signe</label><input class="input" id="sg_n" value="${esc((k === 'debt' ? debtOff(x) : payeeOf(x)) || '')}"></div>
    <div class="sig-pad" id="sg_b"><svg viewBox="0 0 ${SG_W} ${SG_H}" aria-hidden="true"><path id="sg_p" d=""/></svg><span id="sg_l">Signez ici</span></div>`,
    $t`<button class="btn sec" onclick="sigBack('${k}','${id}')">Retour</button><button class="btn sec" onclick="sgClear()">Effacer</button><button class="btn pri" onclick="saveSign()">Enregistrer</button>`, 'stick');
  const b = $('#sg_b'); let cur = null;
  const at = e => { const r = b.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * SG_W), Math.round((e.clientY - r.top) / r.height * SG_H)]; };
  b.onpointerdown = e => { if (!e.isPrimary || !SIGNP) return; e.preventDefault(); if (document.activeElement) document.activeElement.blur(); try { b.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ } cur = [at(e)]; SIGNP.L.push(cur); sheetDirty = true; sgDraw(); };
  b.onpointermove = e => { if (!cur || !e.isPrimary || !SIGNP) return; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of L.length ? L : [e]) { const p = at(q), l = cur[cur.length - 1], n = Math.hypot(p[0] - l[0], p[1] - l[1]); if (n >= 3) { cur.push(p); SIGNP.len += n; } } sgDraw(); };
  b.onpointerup = b.onpointercancel = () => { cur = null; };
}
function sgDraw() { $('#sg_p').setAttribute('d', sgPath(SIGNP.L)); $('#sg_l').hidden = SIGNP.L.length > 0; }
function sgClear() { if (!SIGNP) return; SIGNP.L = []; SIGNP.len = 0; sgDraw(); }
function saveSign() {
  if (!SIGNP) return; const { id, k, amt, L, len } = SIGNP, n = (v('sg_n') || '').trim(), x = sigOf(k, id); if (!x) return closeModal(); if (!n) { $('#sg_n').focus(); return toast('Écrivez le nom de la personne qui signe'); }
  if (len < 80) return toast('Faites signer dans le cadre'); const P = L.flat(), min = i => Math.min(...P.map(p => p[i])) - 5, max = i => Math.max(...P.map(p => p[i])) + 5, x0 = min(0), y0 = min(1);
  let e = 1, d; do { d = sgPath(L.map(s => sgSlim(s, e)), x0, y0); e *= 1.5; } while (d.length > 900 && e < 8);
  x.sig = { n, at: new Date().toISOString(), a: amt, d, w: max(0) - x0, h: max(1) - y0 }; SIGNP = null; save(); render(); sigBack(k, id); toast('Signature enregistrée');
}
function sigDel(k, id) { if (!confirm($x('Retirer cette signature ?'))) return; withUndo('Signature retirée', () => { delete sigOf(k, id).sig; }, () => sigBack(k, id)); }

/* ---------- Rapport de contrôle : chaque sortie et sa preuve, ce qui a été changé après coup, les comptages ---------- */
REPORTS.splice(REPORTS.findIndex(r => r[0] === 'aides'), 0, ['controle', 'Rapport de contrôle', 'Preuves, corrections et comptages', 'shield']);
// Ajouter une preuve après coup est normal ; en retirer une est une correction à montrer, sauf si elle a été remise depuis
const proofBack = (d, t = {}) => { const m = /^Photos du reçu : (—|\d+) → (?:—|\d+)$/.exec(d); return m ? (+m[1] || 0) <= (t.pics || []).length : /^Signature : — → [^;]+$/.test(d) || /^Signature : [^;]+ → [^;]+$/.test(d) && sigOk(t.sig); };
Rep.controle = p => {
  const list = S.tx.filter(t => inPeriod(t, p) && wantsProof(t)).sort((a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref)), by = new Map(), back = new Set();
  for (const e of S.log || []) if (e.o === 'tx') { if (e.a === 'Ajout') by.set(e.ref, e.un); if (e.a === 'Suppression annulée') back.add(e.ref); }
  const rf = t => (t.note || '').trim(), st = t => proofs(t) ? 2 : rf(t) ? 1 : 0, G = k => list.filter(t => st(t) === k), none = G(0), noted = G(1), good = G(2);
  const how = t => [(t.pics || []).length ? $t`${t.pics.length} photo(s)` : '', sigOk(t.sig) ? $t`signé par ${t.sig.n}` : '', proofs(t) ? '' : $x(rf(t))].filter(Boolean).join(' · ');
  const day = e => { const d = new Date(e.at); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }, inP = d => d >= p.from && d <= p.to;
  const edits = (S.log || []).filter(e => e.o === 'tx' && inP(day(e)) && (e.a === 'Suppression' ? !back.has(e.ref) : e.a === 'Modification' && !proofBack(e.d || '', inTx(e.ref)))), del = edits.filter(e => e.a === 'Suppression').length;
  const cn = (S.counts || []).filter(c => inP(c.date)).sort((a, b) => cmp(a.date, b.date)), bad = logCheck(), c = S.settings.shut, drift = shutDrift();
  const body = kpis([[$t`Sorties (${list.length})`, ar(sum(list))], ['Avec photo ou signature', $t`${good.length} sur ${list.length}`, 'good'], ['Référence notée seulement', noted.length], ['Sans aucune preuve', `${none.length} · ${ar(sum(none))}`, none.length ? 'bad' : 'good']]) +
    $t`<h4>Sorties et preuves</h4>${htbl(['Objet', 'Montant·', 'Preuve'], list.map(t => [$t`${esc(t.label)}<br><span style="color:#777;font-size:.88em">${esc([fdate(t.date), t.ref, payeeOf(t) && !t.label.includes(payeeOf(t)) ? payeeOf(t) : '', by.get(t.id) ? $t`saisi par ${by.get(t.id)}` : ''].filter(Boolean).join(' · '))}</span>`, ar(t.amount), how(t) ? esc(how(t)) : $t`<span class="late">Aucune</span>`]), ['Total', ar(sum(list)), ''])}
    <h4>Opérations changées ou supprimées après coup (${edits.length})</h4>${htbl(['Quand', 'Qui', 'Quoi'], edits.map(e => [dt(e.at), esc(e.un || '') || $t`<span style="color:#777">Sans compte</span>`, $t`<b>${esc(e.a)}</b> · ${esc($log(e.t))}${e.d ? $t`<br><span style="color:#666">${esc($log(e.d))}</span>` : ''}`]))}
    <h4>Comptages des caisses (${cn.length})</h4>${htbl(['Date', 'Caisse', 'Compté·', 'Dans l\'application·', 'Écart·', 'Explication'], cn.map(x => [fdate(x.date), esc(accName(x.acc)), ar(x.got), ar(x.exp), gapOf(x) ? $t`<span class="late">${arS(gapOf(x))}</span>` : '0', esc($x((x.fix || {}).note || (gapOpen(x) ? 'À expliquer' : '')))]))}
    <div class="stmt">${bad ? $t`<b class="late">Une partie du journal des actions a été modifiée en dehors de l'application.</b>` : 'Le journal des actions est intact : aucune ligne n\'a été modifiée ni retirée.'} ${c ? $t`Comptes clos jusqu'au ${fdateL(c.to)}${c.note ? ` (${esc(c.note)})` : ''}.` : ''}${drift ? $t` <b class="late">Les comptes clos ont changé depuis : ${esc(drift)}.</b>` : ''}</div>`;
  const sheets = [{ name: 'Sorties', cols: [13, 11, 42, 24, 14, 34, 20], rows: [...xhead('Rapport de contrôle', p), H(['N° pièce', 'Date', 'Objet', 'Payé à', 'Montant', 'Preuve', 'Saisi par']), ...list.map(t => [t.ref, XD(t.date), t.label, payeeOf(t), XM(t.amount), how(t) || 'Aucune', by.get(t.id) || '']), [XB('Total'), '', '', '', XMB(sum(list)), '', '']] },
    { name: 'Corrections', cols: [18, 20, 16, 60, 60], rows: [...xhead('Corrections', p), H(['Quand', 'Qui', 'Action', 'Opération', 'Changement']), ...edits.map(e => [dt(e.at), e.un || '', e.a, $log(e.t), $log(e.d || '')])] }];
  const text = $t`🔎 *${S.settings.name} — Rapport de contrôle*\nPériode ${p.label}\nSorties : ${list.length} (${ar(sum(list))})\nAvec photo ou signature : ${good.length}\nSans aucune preuve : ${none.length}${none.length ? $t` (${ar(sum(none))})` : ''}\nOpérations changées : ${edits.length - del} · supprimées : ${del}\nComptages : ${cn.length}`;
  return { title: 'Rapport de contrôle', sub: $t`période ${p.label}`, body, sheets, text, sign: true };
};

/* ---------- Clore les comptes ---------- */
const shutOn = d => !!S.settings.shut && !!d && d <= S.settings.shut.to;
const shutBal = to => Object.fromEntries(accounts().map(a => [a.id, balanceAt(to, a.id)]));
// Après une réunion de deux appareils ou une restauration, les comptes clos peuvent avoir bougé : on le dit
function shutDrift() {
  const c = S.settings.shut; if (!c || !c.bal) return ''; const now = shutBal(c.to), n = S.tx.filter(t => t.date <= c.to).length;
  const L = accounts().filter(a => now[a.id] !== c.bal[a.id]).map(a => $t`${accName(a.id)} : ${ar(c.bal[a.id] || 0)} → ${ar(now[a.id])}`); return L.join(', ') || (n !== c.n ? $t`${c.n} opérations → ${n}` : '');
}
const proofLost = (o, t) => (o.pics || []).some(x => !(t.pics || []).some(y => y.id === x.id)) || !!o.sig && JSON.stringify(o.sig) !== JSON.stringify(t.sig);
const SHUT_F = ['type', 'amount', 'date', 'account', 'to', 'cat', 'member', 'direct', 'debt', 'ref', 'opening'];
// Dernier rempart, à chaque enregistrement (security.js) : ce qui est clos revient comme avant, quel que soit le chemin suivi
function shutFix(now) {
  const c = S.settings.shut; if (!c || !SNAP) return false; const a = SNAP.tx, b = now.tx, bad = new Map();
  for (const [id, js] of b) if (a.get(id) !== js) { const t = JSON.parse(js), o = a.has(id) ? JSON.parse(a.get(id)) : null; if ((t.date <= c.to || o && o.date <= c.to) && (!o || proofLost(o, t) || SHUT_F.some(f => JSON.stringify(o[f]) !== JSON.stringify(t[f])))) bad.set(id, o); }
  for (const [id, js] of a) if (!b.has(id)) { const o = JSON.parse(js); if (o.date <= c.to) bad.set(id, o); }
  if (!bad.size) return false; S.tx = S.tx.filter(t => !bad.has(t.id)).concat([...bad.values()].filter(Boolean)); setTimeout(() => toast($t`Comptes clos jusqu'au ${fdate(c.to)} : ce changement n'a pas été gardé`), 30); return true;
}
const shutSay = () => toast($t`Les comptes sont clos jusqu'au ${fdate(S.settings.shut.to)} : choisissez une date après`);
function openShut(id) {
  const t = inTx(id), c = S.settings.shut;
  sheet($t`${docName(t)} ${t.ref}`, $t`<div class="alert wa" style="margin-top:0">Cette opération est dans les comptes clos jusqu'au <b>${fdate(c.to)}</b>${c.note ? ` (${esc(c.note)})` : ''} : elle ne peut plus être changée ni supprimée.</div><p>Si vous trouvez une erreur, enregistrez une nouvelle opération à la date d'aujourd'hui, avec le n° ${esc(t.ref)} dans la note.</p>`,
    $t`<button class="btn sec" onclick="showReceipt('${id}')">Voir la pièce</button><button class="btn pri" onclick="openNew()">${ic('plus')} Nouvelle opération</button>`);
}
// Formulaires d'argent : la date choisie est vérifiée avant tout le reste
for (const [f, d] of Object.entries({ saveTx: 't_date', savePay: 'g_date', saveGroup: 'g_date', saveCotis: 'c_date', saveContrib: 'k_date', saveAide: 'a_date', saveRecurPay: 'q_date', saveLoan: 'n_date', saveRepay: 'y_date', saveDebtTx: 'z_date' })) {
  const go = window[f]; window[f] = (...a) => { if (shutOn(v(d))) { shutSay(); const e = $('#' + d); if (e) { e.scrollIntoView({ block: 'center' }); e.focus(); } return; } return go(...a); };
}
for (const [f, find] of Object.entries({ openTx: a => a[1] && [a[1]], delTx: a => [a[0]], delTxs: a => a[0], openDebtTx: a => [a[0]], delDebt: a => S.tx.filter(t => t.debt === a[0]).map(t => t.id), fixCount: a => a[1] && shutOn((S.counts.find(c => c.id === a[0]) || {}).date) && 'date' })) {
  const go = window[f]; window[f] = (...a) => { const L = S.settings.shut && find(a); if (L === 'date') return toast('Comptes clos : écrivez l\'explication, sans ajuster la caisse'); const id = (L || []).find(i => shutOn((inTx(i) || {}).date)); return id ? openShut(id) : go(...a); };
}
function shutCard() {
  const c = S.settings.shut, adm = can('admin'), drift = shutDrift();
  return $t`<div class="card shut" style="margin-bottom:16px"><div class="card-h" style="margin:0"><div><h3>${ic(c ? 'lock' : 'stamp')} ${c ? $t`Comptes clos jusqu'au ${fdateL(c.to)}` : 'Comptes ouverts'}</h3><div class="sub">${c ? $t`${c.note ? esc(c.note) + ' · ' : ''}clos le ${dt(c.at)}${c.by ? $t` par ${esc(c.by)}` : ''}. Les opérations d'avant ne peuvent plus être changées.` : 'Quand la famille a approuvé les comptes, fermez-les : les opérations d\'avant ne pourront plus être changées ni supprimées.'}</div></div>
    ${adm ? $t`<div class="actions-row">${c ? $t`<button class="btn sec sm" onclick="openReopen()">Rouvrir</button>` : ''}<button class="btn ${c ? 'sec' : 'pri'} sm" onclick="openClosing()">${c ? 'Clore plus loin' : 'Clore les comptes'}</button></div>` : ''}</div>${drift ? $t`<div class="alert ko" style="margin-bottom:0">Les comptes clos ont changé depuis : ${esc(drift)}. Voyez le journal des actions.</div>` : ''}</div>`;
}
function openClosing() {
  const t = today(), y = +t.slice(0, 4), c = S.settings.shut, last = monthEnd(ymAdd(ymOf(t), -1)), dec = `${y - 1}-12-31`, d0 = +t.slice(5, 7) <= 4 && (!c || c.to < dec) ? dec : last;
  sheet('Clore les comptes', $t`<p class="muted" style="margin:-4px 0 12px">Après la clôture, une erreur trouvée se corrige par une nouvelle opération : l'histoire de l'argent reste entière.</p>
    <div class="f2"><div class="field"><label for="cl_d">Clore jusqu'au</label><input class="input" type="date" id="cl_d" value="${d0}" max="${dayBefore(t)}" oninput="clDraw()"></div><div class="field"><label for="cl_n">Approuvés lors de (facultatif)</label><input class="input" id="cl_n" placeholder="Ex : assemblée du 3 janvier 2027"></div></div><div id="cl_p"></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveClosing()">${ic('lock')} Clore les comptes</button>`); clDraw();
}
function clDraw() {
  const d = v('cl_d'), L = d ? S.tx.filter(t => t.date <= d) : [], np = L.filter(noProof), op = (S.counts || []).filter(c => c.date <= d && gapOpen(c));
  $('#cl_p').innerHTML = !d ? '' : $t`<div class="dt-l"><h4 style="margin:4px 0 6px">Ce qui sera fermé au ${fdateL(d)}</h4>${accounts().map(a => $t`<div class="ds"><span>${esc(accName(a.id))}</span><b class="num">${ar(balanceAt(d, a.id))}</b></div>`).join('')}<div class="ds"><span>Total</span><b class="num">${ar(balanceAt(d))}</b></div><div class="ds"><span>Opérations</span><b>${L.length}</b></div></div>
    ${np.length ? $t`<div class="alert wa">${np.length} sortie(s) sans photo ni signature. Vous pourrez encore ajouter leurs preuves après la clôture.</div>` : ''}${op.length ? $t`<div class="alert ko">${op.length} écart(s) de caisse à expliquer avant de clore.</div>` : ''}`;
}
function saveClosing() {
  const to = v('cl_d'), c = S.settings.shut; if (!to) return toast('Choisissez une date'); if (to >= today()) return toast('Choisissez une date déjà passée'); if (c && to < c.to) return toast('Pour revenir en arrière, rouvrez d\'abord les comptes');
  if ((S.counts || []).some(x => x.date <= to && gapOpen(x)) && !confirm($x('Un écart de caisse n\'est pas expliqué. Clore quand même ?'))) return;
  S.settings.shut = { to, at: new Date().toISOString(), by: (curUser() || {}).name || '', note: (v('cl_n') || '').trim(), bal: shutBal(to), n: S.tx.filter(t => t.date <= to).length }; SNAP.settings = settingsKey(); touchData(); // une seule ligne au journal, écrite ici
  logAdd('Comptes clos', 'settings', '', `Comptes clos jusqu'au ${fdate(to)}`, [S.settings.shut.note, `Total : ${ar(balanceAt(to))}`].filter(Boolean).join(' · ')); persistLog(); closeModal(); render(); toast($t`Comptes clos jusqu'au ${fdate(to)}`);
}
function openReopen() {
  sheet('Rouvrir les comptes', $t`<div class="alert wa" style="margin-top:0">Les opérations d'avant le ${fdateL(S.settings.shut.to)} pourront de nouveau être changées. Le journal gardera votre nom et la raison.</div><div class="field"><label for="ro_n">Pourquoi ?</label><input class="input" id="ro_n" placeholder="Ex : une dépense oubliée en novembre"></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn danger" onclick="saveReopen()">Rouvrir</button>`);
}
function saveReopen() {
  const why = (v('ro_n') || '').trim(); if (!why) { $('#ro_n').focus(); return toast('Écrivez la raison'); }
  const c = S.settings.shut; delete S.settings.shut; SNAP.settings = settingsKey(); touchData(); logAdd('Comptes rouverts', 'settings', '', `Comptes clos jusqu'au ${fdate(c.to)} : rouverts`, why); persistLog(); closeModal(); render(); toast('Comptes rouverts');
}
