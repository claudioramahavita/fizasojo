/* ===== Saisie rapide : liste de personnes, reprise d'un cahier, encaissement de plusieurs personnes, premiers pas ===== */
'use strict';
Object.assign(IC, {
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  book: '<path d="M6 3h13v15H7.5A2.5 2.5 0 0 0 5 20.5V5.5A2.5 2.5 0 0 1 7.5 3"/><path d="M5 20.5A2.5 2.5 0 0 0 7.5 21H19v-3M9.5 7.5h6M9.5 11.5h6"/>'
});
const byCall = (a, b) => callName(a).localeCompare(callName(b));

/* ---------- Ajouter plusieurs personnes d'un coup ---------- */
const TELS = /\+\s?\d(?:[\s.-]?\d){7,13}|\b00\d(?:[\s.-]?\d){8,13}|\b(?:261[\s.-]?)?0?3\d(?:[\s.-]?\d){7}\b|\b0\d(?:[\s.-]?\d){8}\b/g;
const headOf = s => { s = flat(s).trim(); return /^(surnom|nom d'usage|anarana iantsoana|iantsoana|fiantso)/.test(s) ? 'nick' : /^(prenom|fanampin)/.test(s) ? 'first' : /^(tel|tél|phone|finday|laharana finday|numero|contact|whatsapp)/.test(s) ? 'phone' : /^(nom|anarana|membre|mpikambana)/.test(s) ? 'name' : ''; };
const plainName = s => flat(s).replace(/[^a-z0-9]+/g, ' ').trim();
// « +261 34 12 345 67 » ou « 341234567 » (Excel enlève le zéro) → « 034 12 345 67 »
function telText(s) {
  let d = s.replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('261') && d.length >= 12) d = '0' + d.slice(3).replace(/^0/, ''); if (d.length === 9 && d[0] === '3') d = '0' + d;
  return d.length === 10 && d[0] === '0' ? `${d.slice(0, 3)} ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8)}` : s.trim();
}
// « 1. Rakoto Jean (Dadabe) 034 12 345 67 » → nom, surnom, téléphone. Les colonnes collées depuis Excel sont aussi reconnues
function readPeople(text) {
  const known = new Set(S.members.flatMap(m => [m.name, m.nick]).filter(Boolean).map(plainName)), seen = {}, letters = s => (s.match(/\p{L}/gu) || []).length;
  const clean = s => s.replace(/^\s*\d{1,3}\s*[.)\-–:]?\s+(?=\S)|^\s*\d{1,3}\s*[.)\-–:]\s*/, '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}'’.]+$/gu, '').replace(/\s+/g, ' ');
  let cols = null;
  return text.split(/\r?\n/).map(l => {
    let phone = '', nick = ''; l = l.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufe0f\u20e3]/g, '');
    const cells = l.split(/[\t;|]/), h = cells.length > 1 ? cells.map(headOf) : []; if (h.includes('name')) { cols = h; return null; }
    if (cols && cells.length > 1) { const at = k => (cells[cols.indexOf(k)] || '').trim(); l = `${at('name')} ${at('first')} (${at('nick')}) ${at('phone')}`; }
    l = l.replace(TELS, x => { phone ||= telText(x); return '\t'; })
      .replace(/\(([^()]*)\)|[«“"]\s*([^«»“”"]*?)\s*[»”"]/g, (_, a, b) => { nick ||= (a || b || '').replace(/\s+/g, ' ').trim(); return ' '; });
    const [name, other] = l.split(/[\t;|]/).map(clean).filter(s => letters(s) > 1); if (!name) return null;
    const k = plainName(name), n = seen[k] = (seen[k] || 0) + 1;
    return { name, nick: nick || other || '', phone, key: k + '#' + n, dup: known.has(k) || n > 1 };
  }).filter(Boolean);
}
let MANY = { pick: new Map(), rows: [] };
const DRAFT_KEY = 'asso-famille-liste'; // liste commencée : gardée si on change d'écran pour aller la copier
function openMany() {
  let draft = ''; try { draft = sessionStorage.getItem(DRAFT_KEY) || ''; } catch { /* rien à reprendre */ }
  MANY = { pick: new Map(), rows: [] };
  sheet('Ajouter une liste', $t`
    ${navigator.contacts && navigator.contacts.select ? $t`<button class="btn sec block" style="margin-bottom:14px" onclick="manyContacts()">${ic('phone')} Choisir dans les contacts du téléphone</button>` : ''}
    <div class="field"><label for="l_txt">Une personne par ligne</label><textarea class="input" id="l_txt" rows="6" autocomplete="off" spellcheck="false" oninput="manyDraw()" placeholder="Rakoto Jean (Dadabe Jean) 034 12 345 67&#10;Rasoa Marie (Neny Gaby)&#10;Randria Paul">${esc(draft)}</textarea>
      <div class="hint">Le surnom se met entre parenthèses. Le téléphone est facultatif. Vous pouvez coller une liste venue de WhatsApp ou d'Excel.</div></div>
    <div id="l_out"></div>
    <label class="check"><input type="checkbox" id="l_mem" checked onchange="$('#l_memf').style.display=this.checked?'':'none'"><span>Membres de l'association <span class="muted">(cotisations et activités)</span></span></label>
    <div id="l_memf" style="margin-top:10px"><div class="f2"><div class="field"><label for="l_joined">Date d'inscription</label><input class="input" type="date" id="l_joined" value="${today()}" onchange="paidToFill('l_paid',this.value)"><div class="hint">Elle compte pour l'ancienneté demandée pour les aides</div></div>
      <div class="field"><label for="l_paid">Cotisations déjà payées jusqu'à</label><select class="select" id="l_paid">${paidToOptions(today())}</select></div></div>
      <div class="small muted">Si chacun a payé jusqu'à un mois différent, vous pourrez le dire juste après.</div></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" id="l_go" onclick="saveMany()"></button>`, 'stick');
  manyDraw();
}
async function manyContacts() {
  let L; try { L = await navigator.contacts.select(['name', 'tel'], { multiple: true }); } catch { return toast('Contacts non disponibles : écrivez ou collez la liste'); }
  const add = L.map(c => [(c.name || [])[0] || '', (c.tel || [])[0] || ''].join(' ').trim()).filter(Boolean), t = $('#l_txt'); if (!t || !add.length) return;
  t.value = (t.value.trim() ? t.value.trim() + '\n' : '') + add.join('\n'); manyDraw();
}
function manyDraw() {
  const box = $('#l_out'); if (!box) return; try { sessionStorage.setItem(DRAFT_KEY, v('l_txt')); } catch { /* la liste reste à l'écran */ }
  MANY.rows = readPeople(v('l_txt')); MANY.rows.forEach(r => { r.on = MANY.pick.has(r.key) ? MANY.pick.get(r.key) : !r.dup; });
  box.innerHTML = MANY.rows.length ? $t`<div class="pick">${MANY.rows.map((r, i) => { const id = `<b>${esc(r.name)}</b><small>${[r.nick, r.phone].filter(Boolean).map(esc).join(' · ')}</small>`; // des noms : jamais traduits
    return $t`<div class="prow ${r.on ? 'on' : ''}"><label><input type="checkbox" ${r.on ? 'checked' : ''} onchange="manyPick(${i},this)"><span>${id}</span></label>${r.dup ? $t`<span class="pill wa">Déjà dans la liste</span>` : ''}</div>`; }).join('')}</div>` : '';
  manyCount();
}
function manyPick(i, el) { const r = MANY.rows[i]; if (!r) return; r.on = el.checked; MANY.pick.set(r.key, r.on); el.closest('.prow').classList.toggle('on', r.on); manyCount(); }
function manyCount() { const n = MANY.rows.filter(r => r.on).length, b = $('#l_go'); if (!b) return; b.disabled = !n; b.textContent = n ? $t`Ajouter ${n} personne(s)` : $x('Ajouter'); }
function saveMany() {
  if (!$('#l_go')) return; const L = MANY.rows.filter(r => r.on), isM = $('#l_mem').checked, joined = v('l_joined') || today(), paidTo = isM && v('l_paid') || undefined; if (!L.length) return;
  for (const r of L) S.members.push(Object.assign({ id: uid(), role: 'Membre', name: r.name, nick: r.nick, gender: '', birth: '', death: '', deceased: false, father: '', mother: '', spouses: [], foyer: '', note: '', member: isM, phone: r.phone },
    isM ? { joined, plan: 'mensuel', exempt: false, exemptCollectes: false, left: '', paidTo } : {}));
  save(); try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* rien */ }
  closeModal(); if (isM) go('membres'); else { window.tview = 'liste'; go('arbre'); } toast($t`${L.length} personne(s) ajoutée(s)`);
}

/* ---------- Reprise du cahier : ce qui était déjà payé avant d'utiliser l'application ---------- */
function paidToOptions(joined, sel = '') {
  const a = ymOf(joined || today()), L = []; for (let ym = ymAdd(ymOf(today()), 12), i = 0; ym >= a && i < 180; ym = ymAdd(ym, -1), i++) L.push(ym);
  if (sel && !L.includes(sel)) L.push(sel);
  return opt('', 'Rien payé', sel === '') + L.map(ym => opt(ym, cap(ymLabel(ym, true)), ym === sel)).join('');
}
function paidToFill(id, joined) { const e = $('#' + id); if (e) e.innerHTML = paidToOptions(joined, e.value); }
function openPaidTo() {
  const L = members().filter(m => !m.exempt && memberActive(m, today())).sort(byCall); if (!L.length) return toast('Ajoutez d\'abord un membre');
  const first = L.reduce((a, m) => m.joined < a ? m.joined : a, today());
  sheet('Ce qui était déjà payé', $t`<p style="margin-bottom:10px">Regardez votre cahier : avant cette application, jusqu'à quel mois chacun a-t-il payé sa cotisation ? Le calcul commence au mois suivant.</p>
    <div class="alert ok" style="margin-top:0">Cet argent est déjà dans vos caisses : il n'est pas ajouté une deuxième fois.</div>
    <div class="field"><label for="o_all">Le même mois pour tout le monde</label><select class="select" id="o_all" onchange="paidToAll(this.value)"><option value="-">Choisir…</option>${paidToOptions(first, null)}</select></div>
    ${L.length > 8 ? $t`<input class="input" type="search" style="margin-bottom:10px" placeholder="Rechercher un nom…" oninput="rowFilter('o_list',this.value)">` : ''}
    <div class="pick" id="o_list">${L.map(m => $t`<div class="prow" data-id="${m.id}" data-n="${esc(flat(memberText(m)))}"><label for="o_${m.id}"><span><b>${esc(callName(m))}</b><small>Inscription : ${fdate(m.joined)}</small></span></label><select class="select" id="o_${m.id}">${paidToOptions(m.joined, m.paidTo)}</select></div>`).join('')}</div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="savePaidTo()">Enregistrer</button>`, 'stick');
}
// Un mois plus ancien que l'inscription de la personne n'existe pas dans sa liste : elle garde alors « Rien payé »
function paidToAll(ym) { if (ym === '-') return; document.querySelectorAll('#o_list .prow:not([hidden]) select').forEach(e => { e.value = ym; if (e.selectedIndex < 0) e.value = ''; }); }
function savePaidTo() {
  const L = document.querySelectorAll('#o_list .prow'); if (!L.length) return; let n = 0;
  L.forEach(r => { const m = mById(r.dataset.id), x = r.querySelector('select').value; if (m && (m.paidTo || '') !== x) { if (x) m.paidTo = x; else delete m.paidTo; n++; } });
  S.settings.reprise = today(); save(); closeModal(); render(); toast(n ? $t`${n} membre(s) mis à jour` : 'Rien à changer');
}
function rowFilter(id, q) { q = flat(q.trim()); document.querySelectorAll(`#${id} .prow`).forEach(r => { r.hidden = !!q && !r.dataset.n.includes(q); }); }

/* ---------- Encaisser plusieurs personnes : à une réunion, on coche ceux qui paient ---------- */
let GP = { amt: new Map(), due: new Map(), done: [] };
const groupWhat = () => { const k = v('g_for') || 'c'; return k[0] === 'r' ? { k: 'r', r: rById(k.slice(2)) } : k[0] === 'k' ? { k: 'k', c: cById(k.slice(2)) } : { k }; };
const groupList = w => (w.k === 'k' ? collecteMembers(w.c).filter(m => contribPaid(w.c, m.id) < w.c.amount) : w.k === 'r' ? recMembers(w.r).filter(m => memberActive(m, today()))
  : members().filter(m => memberActive(m, today()) && (w.k === 'a' && obligations(m).total > 0 || !m.exempt && S.settings.fee))).sort(byCall);
function groupDue(w, m) {
  if (w.k === 'k') { const rest = w.c.amount - contribPaid(w.c, m.id); return { month: rest, all: rest, late: true, t: $t`Reste à verser : ${ar(rest)}` }; }
  if (w.k === 'a') { const ob = obligations(m); if (ob.total) return { month: ob.total, all: ob.total, late: true, t: $t`<span class="g-x">${ar(ob.total)} · </span>${ob.items.map(i => esc($x(i.label))).join(' · ')}` }; }
  const o = w.k === 'r' ? w.r : S.settings, st = w.k === 'r' ? recStatus(w.r, m) : cotisStatus(m), month = monthsCost(o, w.k === 'r' ? recStart(w.r, m) : duesStart(m), st, 1);
  return { month, all: st.arrears || month, late: st.arrears > 0, t: st.arrears ? $t`${st.monthsLate} mois de retard <span class="g-x">(${ar(st.arrears)})</span>` : st.paidUntil ? $t`Payé jusqu'à ${ymLabel(st.paidUntil, true)}` : 'À jour' };
}
// here : seulement ces personnes (les présents à une réunion)
function openGroup(k, here) {
  const R = (S.recurring || []).filter(recActive), C = S.collectes.filter(c => !c.closed), all = R.length + C.length > 0; k ||= all ? 'a' : 'c';
  if (!members().some(m => memberActive(m, today()))) return toast('Ajoutez d\'abord un membre');
  if (!S.settings.fee && !R.length && !C.length) return toast('Créez d\'abord une activité ou collecte');
  sheet(here ? 'Encaisser les présents' : 'Encaisser plusieurs personnes', $t`
    <div class="field"><label for="g_for">Pour quoi ?</label><select class="select" id="g_for" onchange="groupDraw()">${all ? opt('a', 'Tout ce que chacun doit', k === 'a') : ''}${S.settings.fee ? opt('c', $t`Cotisation — ${ar(S.settings.fee)} / mois`, k === 'c') : ''}${R.map(r => opt('r:' + r.id, $t`${r.title} — ${ar(r.amount)} / mois`, k === 'r:' + r.id)).join('')}${C.map(c => opt('k:' + c.id, $t`${c.title} — ${ar(c.amount)} par membre`, k === 'k:' + c.id)).join('')}</select></div>
    <div class="field" id="g_howf"><label>Chacun paie</label><div class="chips" id="g_how"><button type="button" class="on" data-v="month" onclick="pickChip(this);groupHow()">1 mois</button><button type="button" data-v="all" onclick="pickChip(this);groupHow()">Tout son retard</button></div></div>
    <details class="g-set"><summary><span id="g_set"></span><span class="link">Changer</span></summary>${modeChips('Espèces')}<div class="f2">${accountSelect('caisse', 'f_acc', 'Entre dans la caisse')}<div class="field"><label for="g_date">Date</label><input class="input" type="date" id="g_date" value="${today()}"></div></div></details>
    <input class="input" type="search" id="g_q" style="margin-bottom:10px" placeholder="Rechercher un nom…" oninput="rowFilter('g_list',this.value)">
    <div class="pick" id="g_list"></div>`,
    $t`<div class="g-sum" id="g_sum"></div><button class="btn pri" id="g_go" onclick="saveGroup()">${ic('coins')} Encaisser</button>`, 'stick');
  GP.here = here; groupWire(); groupDraw();
}
// Mode, caisse et date : repliés, résumés sur une ligne
function groupWire() { const e = $('#sheet .g-set'); e.addEventListener('click', () => setTimeout(groupSet)); e.addEventListener('change', groupSet); groupSet(); }
function groupSet() { const e = $('#g_set'); if (e) e.textContent = [$x(chipVal('f_mode')), $x(accName(v('f_acc'))), fdate(v('g_date') || today()), v('p_ref')].filter(Boolean).join(' · '); }
function groupDraw() {
  const w = groupWhat(), here = GP.here, L = groupList(w).filter(m => !here || here.includes(m.id)); GP = { amt: new Map(), due: new Map(L.map(m => [m.id, groupDue(w, m)])), done: [], here };
  $('#g_howf').style.display = w.k === 'k' || w.k === 'a' ? 'none' : ''; $('#g_q').value = ''; $('#g_q').style.display = L.length > 8 ? '' : 'none';
  $('#g_list').innerHTML = L.map(m => { const d = GP.due.get(m.id); return $t`<div class="prow" data-id="${m.id}" data-n="${esc(flat(memberText(m)))}"><label><input type="checkbox" onchange="groupPick('${m.id}',this.checked)"><span><b>${esc(callName(m))}</b><small class="${d.late ? 'bad' : ''}">${d.t}</small></span></label><input class="input amount-in" inputmode="numeric" autocomplete="off" aria-label="Montant (Ar)" oninput="groupAmt('${m.id}',this)" hidden></div>`; }).join('')
    || $t`<div class="empty">${w.k === 'k' ? 'Tout le monde a déjà payé' : 'Aucun membre concerné'}</div>`;
  groupSum();
}
function groupPick(id, on) {
  const row = document.querySelector(`#g_list [data-id="${id}"]`), inp = row.querySelector('.amount-in'), d = GP.due.get(id);
  row.classList.toggle('on', on); inp.hidden = !on;
  if (on) { const n = dv('g_how') === 'all' ? d.all : d.month; GP.amt.set(id, n); inp.value = num(n); } else GP.amt.delete(id);
  groupSum();
}
function groupAmt(id, inp) { const n = parseAmt(inp.value); inp.value = n ? num(n) : ''; GP.amt.set(id, n); groupSum(); }
function groupHow() { for (const id of [...GP.amt.keys()]) groupPick(id, true); }
function groupSum() { const n = GP.amt.size, t = [...GP.amt.values()].reduce((a, x) => a + x, 0); $('#g_sum').innerHTML = n ? $t`<b>${ar(t)}</b><span>${n} personne(s)</span>` : $t`<span>Touchez ceux qui paient</span>`; $('#g_go').disabled = !n; }
function saveGroup() {
  if (!$('#g_list')) return; // déjà enregistré (double appui)
  const w = groupWhat(), date = v('g_date') || today(), mode = chipVal('f_mode'), account = v('f_acc'), L = [...GP.amt].map(([id, a]) => [mById(id), a]).filter(x => x[0]).sort((a, b) => byCall(a[0], b[0]));
  if (!L.length) return; const none = L.find(x => !x[1]); if (none) return toast($t`Indiquez le montant payé par ${callName(none[0])}`);
  const P = L.map(([m, a]) => w.k === 'a' ? pmGive(m, a, date) : [dueTx(w.k, (w.r || w.c || {}).id, m, a, date)]), bad = P.indexOf(null);
  if (bad >= 0) return toast($t`${callName(L[bad][0])} doit seulement ${ar(obligations(L[bad][0]).total)}`);
  const T = addTxs(P.flat().map(t => Object.assign(t, { mode, account })));
  render(); groupDone(T.map(t => t.id));
}
const groupTx = () => GP.done.map(id => S.tx.find(t => t.id === id)).filter(Boolean);
// Une ligne par personne, même si elle a réglé plusieurs choses
function groupBy(L) { const M = new Map(); for (const t of L) M.set(t.member, (M.get(t.member) || []).concat(t)); return [...M.values()]; }
const groupName = L => { const n = new Set(L.map(t => actOf(t) || 'Cotisation')); return n.size > 1 ? 'Cotisations et activités' : [...n][0]; };
function groupDone(ids) {
  GP.done = ids; const L = groupTx(), a = L[0], P = groupBy(L); if (!a) return closeModal();
  sheet('Encaissement enregistré', $t`<div class="g-done"><span>${a.mode === 'Espèces' ? 'À compter en espèces' : 'Total reçu'}</span><b>${ar(sum(L))}</b><small>${esc($x(groupName(L)))} · ${P.length} personne(s) · ${fdate(a.date)}</small></div>
    <div class="pick">${P.map(T => $t`<div class="prow tap" onclick="groupReceipt('${T[0].id}')"><span><b>${esc(callName(mById(T[0].member)))}</b><small>${esc(refSpan(T))}</small></span><b class="num good">${ar(sum(T))}</b></div>`).join('')}</div>
    <p class="small muted">Chaque personne a son reçu numéroté : touchez un nom pour l'ouvrir et l'envoyer. <button type="button" class="link" onclick="delTxs(GP.done)">Tout supprimer</button></p>`,
    $t`<button class="btn sec" onclick="groupShare()">${ic('share')} Envoyer au groupe</button><button class="btn sec" onclick="printHtml(groupDoc())">${ic('print')} Imprimer</button><button class="btn pri" onclick="closeModal()">Terminer</button>`, 'stick');
}
function groupReceipt(id) { const t = S.tx.find(x => x.id === id); if (t.grp) showPay(t.grp); else showReceipt(id); const h = $('#sheet .sheet-h'); if (h) h.insertAdjacentHTML('afterbegin', $t`<button class="btn sec sm" onclick="groupDone(GP.done)">‹ Liste</button>`); }
function groupShare() {
  const L = groupTx(), a = L[0], P = groupBy(L); if (!a) return;
  shareText($t`*${S.settings.name}* — ${groupName(L)}\nPaiements reçus le ${fdate(a.date)}\n\n${P.map(T => $t`• ${callName(mById(T[0].member))} : ${ar(sum(T))}`).join('\n')}\n\nTotal : *${ar(sum(L))}* (${P.length} personne(s))\nMerci à tous !`, 'Paiements reçus');
}
function groupDoc() {
  const L = groupTx(), a = L[0];
  return $t`<div class="doc">${docHead('Liste des paiements reçus', $t`${esc($x(groupName(L)))} · ${fdateL(a.date)}`)}${htbl(['N° reçu', 'Membre', 'Objet', 'Montant·'], L.map(t => [$t`<span style="font-family:monospace">${esc(t.ref)}</span>`, esc(offName(mById(t.member))), esc(t.label), ar(t.amount)]), ['Total', $t`${groupBy(L).length} personne(s)`, '', ar(sum(L))])}
    <p style="margin-top:12px">${esc(a.mode)} · Entre dans : <b>${esc(accName(a.account))}</b></p><p><i>${arLettres(sum(L))}.</i></p>${docSign()}</div>`;
}

/* ---------- Premiers pas : ce qui reste à faire pour bien démarrer ---------- */
function stepsCard() {
  const s = S.settings; if (s.demo || s.stepsOff || !can('admin')) return '';
  const L = members(), ym = ymOf(today()), row = (ok, t, d, act, b) => ({ ok, h: $t`<div class="st ${ok ? 'ok' : ''}"><i>${ok ? ic('check') : ''}</i><div><b>${t}</b>${ok ? '' : $t`<small>${d}</small>`}</div>${ok ? '' : $t`<button class="btn gold sm" onclick="${act}">${b}</button>`}</div>` });
  const steps = [
    row(L.length > 0, 'Ajouter les membres', 'Toute la liste d\'un coup, ou une personne à la fois', 'openMany()', 'Ajouter'),
    row(!!s.reprise || L.some(m => m.paidTo) || (L.length > 0 && !L.some(m => m.joined && ymOf(m.joined) < ym)), 'Dire ce qui est déjà payé', 'Reprenez votre cahier : le dernier mois payé par chacun', 'openPaidTo()', 'Remplir'),
    row(hasUsers(), 'Protéger avec un code PIN', 'Chaque action sera signée de son auteur', 'openUser()', 'Créer'),
    ...(devName() === 'téléphone' && isSecureContext ? [row(installed(), 'Installer sur ce téléphone', 'Une icône, et une ouverture sans internet', 'openInstall()', 'Installer')] : []),
    row(!!s.lastBackup || ST.mode === 'drive', 'Garder une copie ailleurs', 'Si le téléphone est perdu, rien n\'est perdu', 'go(\'sauvegarde\')', 'Copier')
  ];
  const n = steps.filter(x => x.ok).length; if (n === steps.length) return '';
  return $t`<div class="card first"><div class="card-h"><div><h3>Vos premiers pas</h3><div class="sub">${n} sur ${steps.length} terminés</div></div><button class="btn ghost sm" onclick="stepsHide()">Masquer</button></div>${steps.map(x => x.h).join('')}</div>`;
}
function stepsHide() { S.settings.stepsOff = true; save(); render(); }
