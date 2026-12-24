/* ===== Un membre paie tout ce qu'il doit, comptage des caisses, annuler une suppression ===== */
'use strict';
Object.assign(IC, {
  bill: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a6 6 0 0 1 0 12h-4"/>'
});

/* ---------- Un membre paie : cotisations, activités, collectes et prêt, en une seule fois ---------- */
// L'opération qui règle une obligation : cotisation (c), activité mensuelle (r) ou collecte (k)
const dueTx = (k, id, m, amount, date) => Object.assign({ type: 'in', amount, date, member: m.id }, k === 'c' ? Object.assign({ cat: 'Cotisation' }, cotisParts(m, amount, date))
  : k === 'r' ? Object.assign({ cat: 'Activité mensuelle', recur: id }, recParts(rById(id), m, amount, date)) : { cat: 'Contribution activité', collecte: id, label: cById(id).title });
// Tout ce qu'une personne peut payer. due : à payer aujourd'hui ; next : ce qu'elle peut payer d'avance (un mois, une collecte à venir, un prêt pas encore à rendre)
function pmLines(m) {
  const L = [], t = today(), ob = obligations(m), due = new Map(ob.items.map(i => [i.id || 'c', i.amount]));
  const month = (k, id, name, o, start, st) => L.push({ k, id, t: name, o, start, st, due: due.get(id || 'c') || 0, next: monthsCost(o, start, st, 1), late: st.arrears > 0,
    h: st.arrears ? $t`${st.monthsLate} mois de retard` : st.paidUntil ? $t`Payé jusqu'à ${ymLabel(st.paidUntil, true)}` : 'À jour' });
  if (memberActive(m, t)) {
    if (!m.exempt && S.settings.fee) month('c', '', 'Cotisation', S.settings, duesStart(m), ob.cotis);
    for (const r of S.recurring) if (recConcerned(r, m)) { const st = recStatus(r, m); if (recActive(r) || st.arrears) month('r', r.id, r.title, r, recStart(r, m), st); }
  }
  for (const c of S.collectes) {
    const rest = c.closed || !collecteHas(c, m) ? 0 : c.amount - contribPaid(c, m.id);
    if (rest > 0) L.push({ k: 'k', id: c.id, t: c.title, due: due.get(c.id) || 0, next: rest, max: rest, late: c.date < t, h: $t`Échéance : ${fdate(c.date)}${rest < c.amount ? $t` · reste ${ar(rest)} sur ${ar(c.amount)}` : ''}` });
  }
  for (const d of openLent()) if (d.member === m.id && !d.who) {
    const rest = debtRest(d), late = debtLate(d);
    L.push({ k: 'p', id: d.id, t: 'Prêt à rendre', due: late ? rest : 0, next: rest, max: rest, late, h: [esc($x(debtWhat(d))), d.due && $t`avant le ${fdate(d.due)}`].filter(Boolean).join(' · ') });
  }
  return L;
}
const pmTx = (m, x, amount, date) => x.k === 'p' ? payTx(dById(x.id), { amount, date }) : dueTx(x.k, x.id, m, amount, date);

let PM = null, PAYP = {}; // paiement en cours de saisie ; PAYP : ce qu'un message annonce (somme, mode, référence)
// Un message ne prouve pas que l'argent est arrivé : on le dit avant d'encaisser
const payFrom = p => p.by ? $t`<div class="alert wa" style="margin-top:0"><b>${given(p.by)}</b> dit avoir payé <b>${ar(p.sum)}</b> (${[$x(p.mode), p.ref ? esc(p.ref) : '', fdate(p.date)].filter(Boolean).join(' · ')}). Vérifiez d'abord que l'argent est bien arrivé.</div>` : p.sum ? $t`<div class="alert ok" style="margin-top:0">Somme, mode et référence viennent du message reçu. Vérifiez, puis encaissez.</div>` : '';
function openPay(mid, pre) {
  const p = PAYP = pre || {};
  const list = members().filter(m => memberActive(m, today())), m = mById(mid) || list.slice().sort(byCall).find(x => obligations(x).total) || list[0];
  if (!m) return toast('Ajoutez d\'abord un membre');
  sheet('Un membre paie', $t`${payFrom(p)}
    <div class="field"><label for="p_mem">Membre</label><select class="select" id="p_mem" onchange="pmStart(this.value)">${memberOptions(m.id, list.includes(m) ? list : [m, ...list])}</select></div>
    ${amountField('p_sum', 0, 'Somme reçue (Ar)', 'Ce que la personne donne')}
    <div id="p_extra"></div><div id="p_list"></div>
    <details class="g-set"><summary><span id="g_set"></span><span class="link">Changer</span></summary>${modeChips(p.mode || 'Espèces')}<div class="f2">${accountSelect(MODE_ACCOUNT[p.mode] || 'caisse', 'f_acc', 'Entre dans la caisse')}<div class="field"><label for="g_date">Date</label><input class="input" type="date" id="g_date" value="${p.date || today()}"></div></div><div class="field"><label for="p_ref">Référence du paiement (facultatif)</label><input class="input" id="p_ref" maxlength="40" autocomplete="off" value="${esc(p.ref || '')}" placeholder="N° de la transaction Mobile Money"></div></details>`,
    $t`<div class="g-sum" id="p_tot"></div><button class="btn pri" id="p_go" onclick="savePay()">${ic('receipt')} Encaisser</button>`, 'stick');
  groupWire(); $('#g_date').addEventListener('change', () => pmShow());
  $('#p_sum').addEventListener('amount', () => { PM.sum = parseAmt(v('p_sum')); PM.typed = true; pmSplit(); pmShow($('#p_sum')); });
  pmStart(m.id);
}
function pmStart(id) {
  const m = mById(id), L = pmLines(m), c = L[0] && L[0].k === 'c' ? L[0] : null; let top = L.filter(x => x.due > 0);
  top.forEach(x => { x.on = true; x.amt = x.due; });
  if (!top.length && c) { c.on = true; c.amt = m.plan === 'annuel' ? monthsCost(c.o, c.start, c.st, 12) : c.next; top = [c]; } // tout est réglé : un paiement d'avance
  L.forEach((x, i) => { x.ord = i; x.top = top.includes(x); });
  PM = { m, L, c, typed: false, back: false, sum: 0, extra: 0, adv: 0, ord: L.length, ob: obligations(m).total };
  if (PAYP.sum) { PM.sum = PAYP.sum; PM.typed = true; pmSplit(); }
  const mine = debtsOf(id).filter(d => !isLent(d)), row = x => {
    const i = L.indexOf(x);
    return $t`<div class="prow pay" data-i="${i}"><label><input type="checkbox" onchange="pmPick(${i},this.checked)"><span><b>${esc($x(x.t))}</b><small class="${x.late ? 'bad' : ''}">${x.h}</small></span></label><input class="input amount-in" inputmode="numeric" autocomplete="off" aria-label="Montant (Ar)" oninput="pmAmt(${i},this)" hidden>${x.o ? $t`<div class="pay-m" hidden><span></span> <button type="button" class="link" onclick="this.hidden=true;this.nextElementSibling.hidden=false">Changer la durée</button><div class="chips" hidden>${[1, 2, 3, 6, 12].map(n => $t`<button type="button" onclick="pmMonths(${i},${n})">${n === 12 ? '12 mois (1 an)' : $t`${n} mois`}</button>`).join('')}</div></div>` : ''}</div>`;
  }, A = L.filter(x => x.top), B = L.filter(x => !x.top);
  $('#p_list').innerHTML = (mine.length ? $t`<div class="alert wa" style="margin-top:0">L'association lui doit ${ar(sum(mine, d => debtRest(d)))}. <button type="button" class="link" onclick="openDebt('${mine[0].id}')">Voir</button></div>` : '') +
    (A.length ? $t`<div class="pick">${A.map(row).join('')}</div>` : '') + (B.length ? $t`<details class="fold"${A.length ? '' : ' open'}><summary>Payer autre chose ou d'avance</summary><div class="pick">${B.map(row).join('')}</div></details>` : '') ||
    $t`<div class="empty">Cette personne n'a rien à payer.</div>`;
  pmShow();
}
// La somme reçue est partagée dans l'ordre des lignes cochées ; ce qui dépasse devient une avance de cotisation, ou se rend
function pmSplit() {
  let left = PM.sum;
  for (const x of PM.L.filter(x => x.on).sort((a, b) => a.ord - b.ord)) { x.amt = Math.min(left, x.due || x.next); left -= x.amt; }
  PM.adv = 0;
  if (left > 0 && PM.c && !PM.back) { if (!PM.c.on) Object.assign(PM.c, { on: true, amt: 0, ord: ++PM.ord }); PM.c.amt += left; PM.adv = left; left = 0; }
  PM.extra = left;
}
const pmTotal = () => sum(PM.L.filter(x => x.on), x => x.amt || 0);
function pmHand() { PM.typed = false; PM.adv = PM.extra = 0; } // une ligne changée à la main : la somme reçue suit le total
function pmPick(i, on) {
  const x = PM.L[i]; x.on = on; if (on) x.ord = ++PM.ord; // cochée en dernier : servie en dernier
  if (PM.typed) { if (!on && x === PM.c) PM.back = true; pmSplit(); } else x.amt = on ? x.due || x.next : 0;
  pmShow();
}
function pmAmt(i, el) { const n = parseAmt(el.value); el.value = n ? num(n) : ''; PM.L[i].amt = n; pmHand(); pmShow(el); }
function pmMonths(i, n) { const x = PM.L[i]; x.amt = monthsCost(x.o, x.start, x.st, n); pmHand(); pmShow(); }
function pmBack(back) { PM.back = back; pmSplit(); pmShow(); }
function pmShow(from) {
  const tot = pmTotal(), date = v('g_date') || today(), left = PM.ob - sum(PM.L.filter(x => x.on && x.k !== 'p'), x => Math.min(x.amt || 0, x.due)), e = $('#p_sum'), n = PM.typed ? PM.sum : tot;
  PM.L.forEach((x, i) => {
    const r = $(`#p_list [data-i="${i}"]`), inp = r.querySelector('.amount-in'), c = r.querySelector('.pay-m');
    r.classList.toggle('on', !!x.on); r.querySelector('[type=checkbox]').checked = !!x.on; inp.hidden = !x.on; if (from !== inp) inp.value = x.on && x.amt ? num(x.amt) : '';
    if (c) { c.hidden = !x.on || !x.amt; if (!c.hidden) c.firstElementChild.textContent = coverText(nextMonths(x.o, x.start, x.st, x.amt, date)); }
  });
  if (from !== e) { e.value = n ? num(n) : ''; $('#p_sum_w').textContent = n ? arLettres(n) : $x('Ce que la personne donne'); }
  $('#p_extra').innerHTML = PM.extra > 0 ? $t`<div class="alert wa" style="margin-top:-4px">À rendre à la personne : <b>${ar(PM.extra)}</b>${PM.c ? $t` <button type="button" class="link" onclick="pmBack(false)">Garder comme avance de cotisation</button>` : ''}</div>`
    : PM.adv > 0 && PM.ob ? $t`<div class="alert ok" style="margin-top:-4px">Dont <b>${ar(PM.adv)}</b> d'avance sur la cotisation. <button type="button" class="link" onclick="pmBack(true)">Rendre la monnaie</button></div>` : '';
  $('#p_tot').innerHTML = tot ? $t`<b>${ar(tot)}</b><span>${left > 0 ? $t`Restera dû : ${ar(left)}` : PM.ob ? 'Tout sera réglé' : 'Payé d\'avance'}</span>` : $t`<span>Cochez ce qui est payé</span>`;
  $('#p_go').disabled = !tot;
}
function savePay() {
  if (!$('#p_go') || !PM) return; // déjà enregistré (double appui)
  const date = v('g_date') || today(), mode = chipVal('f_mode'), account = v('f_acc'), ref = (v('p_ref') || '').trim(), was = txOfRef(ref), L = PM.L.filter(x => x.on && x.amt > 0), much = L.find(x => x.max && x.amt > x.max);
  if (!L.length) return toast('Saisissez un montant'); if (much) return toast($t`« ${much.t} » : il ne reste que ${ar(much.max)}`);
  if (was && !confirm($t`La référence ${ref} est déjà notée : ${was.ref} du ${fdate(was.date)}, ${ar(was.amount)}. Enregistrer quand même ?`)) return;
  const grp = L.length > 1 ? uid() : undefined, T = addTxs(L.map(x => Object.assign(pmTx(PM.m, x, x.amt, date), { mode, account }, ref && { note: refNote(ref) }, PAYP.rid && { rid: PAYP.rid }, grp && { grp })));
  PM = null; render(); toast(L.length > 1 ? $t`${L.length} paiements enregistrés` : 'Paiement enregistré'); if (grp) showPay(grp); else showReceipt(T[0].id);
}
// Une somme donnée par une personne, partagée entre ce qu'elle doit (encaissement de plusieurs personnes). null : elle donne plus que ce qu'elle doit, sans cotisation à avancer
function pmGive(m, amount, date) {
  const L = pmLines(m).filter(x => x.k !== 'p'), c = L.find(x => x.k === 'c'), out = []; let left = amount;
  for (const x of L) { const a = Math.min(left, x.due); if (a > 0) { out.push([x, a]); left -= a; } }
  if (left > 0) { if (!c) return null; const o = out.find(y => y[0] === c); if (o) o[1] += left; else out.push([c, left]); }
  const grp = out.length > 1 && { grp: uid() }; return out.map(([x, a]) => Object.assign(pmTx(m, x, a, date), grp));
}

/* ---------- Le reçu complet : plusieurs paiements faits en même temps par une personne ---------- */
const payTxs = g => g ? txOf('grp', g).slice().sort((a, b) => cmp(a.ref, b.ref)) : [];
const refSpan = T => T.length > 1 ? `${T[0].ref} → ${T[T.length - 1].ref}` : T[0].ref;
const nowDue = m => { const n = m && isMember(m) ? obligations(m).total : 0; return n ? $t`Reste à régler : ${ar(n)}` : 'À jour'; };
function payDoc(T) {
  const a = T[0], m = mById(a.member), row = (l, x) => $t`<tr><td>${l}</td><td>${x}</td></tr>`;
  return $t`<div class="doc receipt" style="margin:0 auto">${docHead(docName(a), $t`N° ${esc(refSpan(T))}`)}
  <div class="sens in">${SENS.in}</div><p>Reçu de : <b>${esc(offName(m))}</b></p>
  <div class="big">${ar(sum(T))}</div><p><i>Arrêté le présent reçu à la somme de : ${arLettres(sum(T))}.</i></p>
  ${htbl(['N° reçu', 'Objet', 'Montant·'], T.map(t => [$t`<span class="nowrap" style="font-family:monospace">${esc(t.ref)}</span>`, esc(t.label), $t`<span class="nowrap">${ar(t.amount)}</span>`]), ['Total', '', ar(sum(T))])}
  <table style="margin-top:14px"><tbody>${row('Date', fdateL(a.date))}${row('Mode de paiement', esc(a.mode || ''))}${row('Entre dans', $t`<b>${esc(accName(a.account))}</b>`)}${row($t`Situation au ${fdate(today())}`, nowDue(m))}</tbody></table>
  <div class="sign" style="grid-template-columns:1fr"><div style="max-width:240px;margin-left:auto">Le Trésorier<br><b>${esc(S.settings.tresorier)}</b></div></div></div>`;
}
function showPay(g) {
  const T = payTxs(g); if (!T.length) return closeModal(); if (T.length === 1) return showReceipt(T[0].id);
  sheet($t`Reçu de ${esc(callName(mById(T[0].member)))}`, $t`${ibHint()}<div class="paper" style="padding:22px">${payDoc(T)}</div>
    <details class="fold" style="margin:14px 0 0"><summary>Corriger ou supprimer un de ces paiements</summary><div class="pick" style="margin:0">${T.map(t => $t`<div class="prow tap" onclick="openTx('in','${t.id}')"><span><b>${esc(t.label)}</b><small>${esc(t.ref)}</small></span><b class="num">${ar(t.amount)}</b></div>`).join('')}</div>
      <button class="btn danger block" style="margin-top:12px" onclick="delTxs(payTxs('${g}').map(t=>t.id))">${ic('trash')} Tout supprimer</button></details>`,
    $t`<button class="btn sec" onclick="sharePay('${g}')">${ic('msg')} Envoyer par WhatsApp</button><button class="btn pri" onclick="printHtml(payDoc(payTxs('${g}')))">${ic('print')} Imprimer / PDF</button>`, true);
}
function sharePay(g) {
  const T = payTxs(g), a = T[0], m = mById(a.member);
  shareText($t`*${S.settings.name}* — ${docName(a)} N° ${refSpan(T)}\nReçu de : ${offName(m)}\n\n${T.map(t => $t`• ${t.label} : ${ar(t.amount)}`).join('\n')}\n\nTotal : *${ar(sum(T))}* (${arLettres(sum(T))})\nDate : ${fdate(a.date)} · ${a.mode || ''}\nSituation au ${fdate(today())} : ${nowDue(m)}\nMerci pour votre contribution !` + pageLine(m), docName(a) + ' ' + refSpan(T), m && m.phone);
}
// Sur le reçu d'un seul de ces paiements : le lien vers le reçu complet
const payHint = t => { const T = payTxs(t.grp); return T.length > 1 ? $t`<div class="alert ok" style="margin-top:0">Payé en même temps : ${T.length} paiements, ${ar(sum(T))}. <button type="button" class="link" onclick="showPay('${t.grp}')">Voir le reçu complet</button></div>` : ''; };

/* ---------- Compter l'argent : les billets, le solde Mobile Money, le livret de la banque ---------- */
const BILLS = [20000, 10000, 5000, 2000, 1000, 500, 200, 100];
const countsOf = acc => (S.counts || []).filter(c => !acc || c.acc === acc).sort((a, b) => cmp(b.date, a.date) || cmp(b.at, a.at));
const gapOf = c => c.got - c.exp;
// Écart expliqué, ajusté par une opération (si on la supprime, l'écart revient), ou corrigé depuis : l'application est maintenant d'accord avec l'argent compté
const gapFound = c => balanceAt(c.date, c.acc) === c.got, gapDone = c => !!c.fix && (!c.fix.tx || S.tx.some(t => t.id === c.fix.tx)) || gapFound(c), gapOpen = c => gapOf(c) !== 0 && !gapDone(c);
const gapText = c => { const d = gapOf(c); return !d ? $x('Le compte est juste') : d < 0 ? $t`Il manque ${ar(-d)}` : $t`Il y a ${ar(d)} en trop`; };
const gapPill = c => !gapOf(c) ? $t`<span class="pill ok">Juste</span>` : gapOpen(c) ? $t`<span class="pill ko">Écart à expliquer</span>` : $t`<span class="pill ne">Écart expliqué</span>`;
let CN = { acc: 'caisse', b: {} };
function openCount(acc = 'caisse') {
  CN = { acc, b: {} };
  const bill = b => $t`<div class="prow bill"><label for="b${b}"><span><b class="num">${b ? num(b) : 'Pièces'}</b><small id="bt${b}"></small></span></label>${b ? $t`<div class="step"><button type="button" aria-label="Un de moins" onclick="cnStep(${b},-1)">−</button><input class="input" id="b${b}" inputmode="numeric" enterkeyhint="next" autocomplete="off" placeholder="0" oninput="cnSet(${b},this)"><button type="button" aria-label="Un de plus" onclick="cnStep(${b},1)">+</button></div>`
    : $t`<input class="input" id="b0" inputmode="numeric" autocomplete="off" placeholder="0" aria-label="Montant (Ar)" oninput="cnSet(0,this)">`}</div>`;
  sheet('Compter l\'argent', $t`<div class="seg">${accounts().map(a => $t`<button type="button" class="${a.id === acc ? 'on' : ''}" onclick="openCount('${a.id}')">${esc(a.name)}</button>`).join('')}</div>
    <p class="small muted" style="margin:-4px 0 12px">${acc === 'caisse' ? 'Écrivez le nombre de billets de chaque sorte. L\'application compare ensuite avec ce qui a été noté.' : acc === 'mobile' ? 'Regardez le solde sur le téléphone de l\'association, puis écrivez-le ici.' : 'Écrivez le dernier solde du livret ou du relevé, avec sa date.'}</p>
    ${acc === 'caisse' ? $t`<div class="pick" id="n_list">${[...BILLS, 0].map(bill).join('')}</div>` : amountField('n_amt', 0, acc === 'mobile' ? 'Solde affiché sur le téléphone (Ar)' : 'Solde du livret ou du relevé (Ar)')}
    <div class="field"><label for="n_date">${acc === 'banque' ? 'Date de ce solde' : 'Compté le'}</label><input class="input" type="date" id="n_date" value="${today()}" max="${today()}" onchange="cnDraw()"></div>
    <div id="n_prev"></div>`,
    $t`<div class="g-sum" id="n_tot"></div><button class="btn pri" id="n_go" onclick="saveCount()">${ic('check')} Enregistrer</button>`, 'stick');
  const a = $('#n_amt'); if (a) a.addEventListener('amount', cnDraw);
  // « Suivant » sur le clavier du téléphone : le billet d'après
  $('#sheet').querySelectorAll('.bill input').forEach((e, i, L) => e.addEventListener('keydown', k => { if (k.key === 'Enter') { k.preventDefault(); (L[i + 1] || e).focus(); } }));
  cnDraw();
}
function cnSet(b, el) { const n = parseAmt(el.value); el.value = n ? num(n) : ''; if (n) CN.b[b] = n; else delete CN.b[b]; cnDraw(); }
function cnStep(b, d) { const e = $('#b' + b), n = Math.max(0, (CN.b[b] || 0) + d); e.value = n || ''; sheetDirty = true; cnSet(b, e); }
const demoBills = n => { const o = {}; for (const b of BILLS) if (n >= b) { o[b] = Math.floor(n / b); n %= b; } if (n) o[0] = n; return o; }; // exemple : une somme en billets
const billsTotal = b => Object.entries(b || {}).reduce((s, [k, n]) => s + (+k || 1) * n, 0); // 0 : les pièces, notées en ariary
const cnGot = () => CN.acc === 'caisse' ? billsTotal(CN.b) : parseAmt(v('n_amt'));
function cnDraw() {
  const got = cnGot(), date = v('n_date') || today(), exp = balanceAt(date, CN.acc), d = got - exp;
  BILLS.forEach(b => { const e = $('#bt' + b); if (e) { e.textContent = CN.b[b] ? '= ' + ar(b * CN.b[b]) : ''; e.closest('.prow').classList.toggle('on', !!CN.b[b]); } });
  $('#n_tot').innerHTML = got ? $t`<b>${ar(got)}</b><span>Compté</span>` : $t`<span>Rien n'est encore compté</span>`; $('#n_go').disabled = !got && exp > 0;
  $('#n_prev').innerHTML = !got && exp > 0 ? '' : $t`<div class="prev"><div class="mv"><div><b>Compté</b></div><span class="num">${ar(got)}</span></div><div class="mv"><div><b>Selon l'application</b><span class="small muted">le ${fdate(date)}</span></div><span class="num">${ar(exp)}</span></div></div>
    <div class="alert ${d ? 'ko' : 'ok'}"><b>${gapText({ got, exp })}.</b>${d ? ' ' + $x('Enregistrez : l\'application vous aide à trouver l\'erreur.') : ''}</div>`;
}
function saveCount() {
  if (!$('#n_prev')) return; const got = cnGot(), date = v('n_date') || today(), acc = CN.acc, exp = balanceAt(date, acc);
  const c = Object.assign({ id: uid(), at: new Date().toISOString(), date, acc, exp, got, by: (curUser() || {}).name || S.settings.tresorier || '' }, acc === 'caisse' && { bills: Object.assign({}, CN.b) });
  (S.counts ||= []).push(c); save(); render(); showCount(c.id); toast('Comptage enregistré');
}
// Ce qui explique le plus souvent un écart : une opération du même montant notée deux fois, dans la mauvaise caisse, dans le mauvais sens, ou avec un chiffre de travers
function cnClues(c) {
  const d = gapOf(c), prev = countsOf(c.acc).find(x => x.date < c.date && !gapOpen(x)), since = prev ? prev.date : dayAdd(c.date, -62), out = [], seen = new Set();
  const T = S.tx.filter(t => t.date >= since && t.date <= c.date && !t.direct && !t.opening).sort(newest), eff = t => accEffect(t, c.acc);
  const say = (why, f, max = 4) => { let k = 0; for (const t of T) { if (k >= max || out.length > 4) return; if (seen.has(t.id)) continue; const x = f(t, eff(t)); if (x) { seen.add(t.id); k++; out.push({ t, why: x === true ? $x(why) : x }); } } };
  const typo = (t, e, L, say) => { const w = L.find(w => Number.isInteger(w) && w !== t.amount && Math.sign(e) * (w - t.amount) === d); return w && say(w); };
  say('Notée deux fois ?', (t, e) => e === -d && T.some(u => u !== t && eff(u) === e && u.cat === t.cat && (u.member || '') === (t.member || '') && Math.abs(dayDiff(u.date, t.date)) <= 3));
  say('L\'argent est-il bien passé par cette caisse ?', (t, e) => e === -d, 3);
  say('', (t, e) => !e && t.type !== 'tr' && (t.type === 'in' ? t.amount : -t.amount) === d && $t`Notée dans « ${accName(t.account)} » : était-ce plutôt ici ?`);
  say('Notée dans le mauvais sens ?', (t, e) => e * 2 === -d);
  say('', (t, e) => typo(t, e, [...String(t.amount)].slice(1).map((_, i) => { const s = String(t.amount); return +(s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2)); }).filter(w => String(w).length === String(t.amount).length), w => $t`Chiffres inversés ? ${ar(w)} au lieu de ${ar(t.amount)}`));
  say('', (t, e) => typo(t, e, [t.amount * 10, t.amount / 10], w => $t`Un zéro oublié ou en trop ? ${ar(w)} au lieu de ${ar(t.amount)}`));
  return out;
}
function showCount(id) {
  const c = (S.counts || []).find(x => x.id === id); if (!c) return; const d = gapOf(c), open = gapOpen(c), clues = open ? cnClues(c) : [], n = ar(Math.abs(d));
  sheet($t`Comptage : ${esc(accName(c.acc))}`, $t`<div class="alert ${open ? 'ko' : 'ok'}" style="margin-top:0"><b>${gapText(c)}.</b>${d && !open ? ' ' + esc(fixText(c)) : ''}</div>
    ${open ? $t`<h4 style="margin:14px 0 6px">Pour trouver l'erreur</h4>
      ${[...new Set(clues.map(c => c.why))].map(w => $t`<p class="small" style="margin:0 0 5px">${esc(w)}</p><div class="pick">${clues.filter(c => c.why === w).map(({ t }) => $t`<div class="prow tap" onclick="showReceipt('${t.id}')"><span><b>${esc($x(t.label))}</b><small>${esc([t.ref, fdate(t.date), t.member && callName(mById(t.member))].filter(Boolean).join(' · '))}</small></span><b class="num">${ar(t.amount)}</b></div>`).join('')}</div>`).join('')}
      <p class="small muted" style="margin-bottom:10px">${d < 0 ? $t`Cherchez aussi une dépense de ${n} qui n'a pas été notée.` : $t`Cherchez aussi un versement de ${n} qui n'a pas été noté.`} <button type="button" class="link" onclick="openTx('${d < 0 ? 'out' : 'in'}','',{amount:${Math.abs(d)},acc:'${c.acc}',date:'${c.date}'})">${d < 0 ? 'La noter' : 'Le noter'}</button></p>
      <div class="prev"><div class="field" style="margin:0 0 10px"><label for="n_why">Explication</label><input class="input" id="n_why" autocomplete="off" placeholder="Ex : achat oublié, noté depuis · erreur de monnaie"></div>
        <div class="actions-row"><button class="btn sec" onclick="fixCount('${id}')">${ic('check')} C'est retrouvé</button><button class="btn sec" onclick="fixCount('${id}',true)">${ic('scale')} Ajuster la caisse</button></div>
        <div class="hint small muted" style="margin-top:8px">${d < 0 ? $t`« Ajuster la caisse » note une sortie « Écart de caisse » de ${n} : l'application montre ensuite l'argent compté.` : $t`« Ajuster la caisse » note une entrée « Écart de caisse » de ${n} : l'application montre ensuite l'argent compté.`}</div></div>` : ''}
    <div class="paper" style="padding:22px">${countDoc(c)}</div>`,
    $t`<button class="btn danger" style="margin-right:auto" onclick="delCount('${id}')">${ic('trash')} Supprimer</button><button class="btn sec" onclick="shareText(countText(S.counts.find(x=>x.id==='${id}')),'Comptage')">${ic('msg')} WhatsApp</button><button class="btn pri" onclick="printHtml(countDoc(S.counts.find(x=>x.id==='${id}')))">${ic('print')} Imprimer / PDF</button>`, true);
}
const fixText = c => !c.fix ? $x('L\'erreur a été corrigée depuis') : [c.fix.tx ? $t`Écart ajusté : ${(S.tx.find(t => t.id === c.fix.tx) || {}).ref || ''}` : $x('Écart expliqué'), $x(c.fix.note)].filter(Boolean).join(' · ');
const countTitle = c => c.acc === 'caisse' ? 'Comptage de caisse' : 'Vérification du solde';
function fixCount(id, adjust) {
  const c = S.counts.find(x => x.id === id), note = (v('n_why') || '').trim(), d = c ? gapOf(c) : 0; if (!d || !gapOpen(c)) return;
  if (!note) { $('#n_why').focus(); return toast('Écrivez d\'abord une explication'); }
  c.fix = { note, date: today() };
  if (adjust) { const t = { type: d < 0 ? 'out' : 'in', amount: Math.abs(d), cat: 'Écart de caisse', label: `Écart de caisse au ${fdate(c.date)}`, date: c.date, account: c.acc, mode: ACC_MODE[c.acc], note, id: uid() }; c.fix.tx = t.id; addTx(t); } else save();
  render(); showCount(id); toast(adjust ? 'Caisse ajustée' : 'Écart expliqué');
}
function delCount(id) { if (confirm($x('Supprimer ce comptage ?'))) withUndo('Comptage supprimé', () => { S.counts = S.counts.filter(c => c.id !== id); }); }
function countDoc(c) {
  const s = S.settings, d = gapOf(c), B = Object.entries(c.bills || {}).sort((a, b) => b[0] - a[0]);
  return $t`<div class="doc receipt" style="margin:0 auto">${docHead(countTitle(c), $t`${esc(accName(c.acc))} · ${fdateL(c.date)}`)}
    ${B.length ? $t`<h4>Argent compté</h4>${htbl(['Billets', 'Nombre·', 'Montant·'], B.map(([k, n]) => +k ? [ar(+k), n, ar(k * n)] : ['Pièces', '', ar(n)]), ['Total', '', ar(c.got)])}` : ''}
    <h4>Comparaison</h4>${htbl(['', 'Montant·'], [[c.acc === 'caisse' ? 'Argent compté' : 'Solde vérifié', ar(c.got)], ['Selon l\'application', ar(c.exp)]], ['Écart', $t`<span class="${d ? 'late' : ''}">${d ? arS(d) : ar(0)}</span>`])}
    <div class="stmt"><b>${gapText(c)}.</b> ${d ? (gapDone(c) ? esc(fixText(c)) : $x('Explication : ……………………………………………………')) : ''} <i>${arLettres(c.got)}.</i></div>
    <div class="sign" style="grid-template-columns:repeat(3,1fr);gap:18px"><div>Le Trésorier<br><b>${esc(s.tresorier)}</b></div><div>Le Président<br><b>${esc(s.president)}</b></div><div>Un témoin</div></div>
    <div class="foot">${c.by ? $t`Compté par ${esc(c.by)} · ` : ''}${dt(c.at)}</div></div>`;
}
const countText = c => $t`*${S.settings.name}* — ${countTitle(c)}\n${accName(c.acc)} · ${fdate(c.date)}\n\nCompté : *${ar(c.got)}*\nSelon l'application : ${ar(c.exp)}\n${gapText(c)}` + (gapOf(c) && gapDone(c) ? '\n' + fixText(c) : '');
function openCounts() {
  const L = countsOf(), lim = window.clim || 30;
  sheet('Comptages', L.length ? $t`<div class="pick">${L.slice(0, lim).map(c => $t`<div class="prow tap" onclick="showCount('${c.id}')"><span><b>${esc(accName(c.acc))}</b><small>${fdate(c.date)}${c.by ? ' · ' + esc(c.by) : ''}</small></span><span class="p-end"><b class="num">${ar(c.got)}</b>${gapPill(c)}</span></div>`).join('')}</div>${L.length > lim ? $t`<button class="btn sec block" onclick="window.clim=${lim + 50};openCounts()">Afficher plus (${L.length - lim} restantes)</button>` : ''}` : $t`<div class="empty">Aucun comptage pour l'instant</div>`,
    $t`<button class="btn sec" onclick="closeModal()">Fermer</button><button class="btn pri" onclick="openCount()">${ic('bill')} Compter l'argent</button>`);
}
// Rapport de transparence : l'argent a été compté, et ce que cela a donné
const countLine = to => isVisitor() ? '' : accounts().map(a => countsOf(a.id).find(c => c.date <= to)).filter(Boolean).map(c => $t`${accName(c.acc)}, le ${fdate(c.date)} : ${gapOf(c) && gapDone(c) ? 'Écart expliqué' : gapText(c)}`).join(' · ');
// Accueil : un écart pas encore expliqué. Opérations : le dernier comptage de chaque caisse
const countAlert = () => accounts().map(a => countsOf(a.id)[0]).filter(c => c && gapOpen(c)).map(c => $t`<div class="banner"><span>${ic('alert')} <b>${esc(accName(c.acc))} :</b> ${gapText(c)} (comptage du ${fdate(c.date)}).</span><button class="btn gold sm" onclick="showCount('${c.id}')">Voir</button></div>`).join('');
function countCard() {
  const L = accounts().map(a => countsOf(a.id)[0]).filter(Boolean);
  return $t`<div class="card cn"><div>${ic('bill')}<div><b>Comptage des caisses</b><small>${L.length ? L.map(c => $t`<span class="nowrap">${esc(accName(c.acc))} : ${fdate(c.date)}</span> ${gapPill(c)}`).join(' ') : 'Comparez l\'argent compté avec l\'application, à chaque réunion par exemple.'}</small></div></div>
    <div class="actions-row">${L.length ? $t`<button class="btn sec sm" onclick="openCounts()">Comptages</button>` : ''}<button class="btn sec sm" onclick="openCount()">Compter l'argent</button></div></div>`;
}

/* ---------- Annuler une suppression : tout revient comme avant ---------- */
// SNAP (security.js) est la photo des données au dernier enregistrement : elle donne, sans copie en plus, l'état d'avant
function withUndo(msg, change, show = () => {}) { // show : fenêtre à remontrer ensuite
  const was = SNAP, me = (curUser() || {}).id; change(); save(); const now = SNAP, back = [];
  for (const k in AUD) for (const [id, js] of was[k]) if (now[k].get(id) !== js) back.push([k, id, js, now[k].get(id)]);
  closeModal(); render(); show(); toast(msg, back.length && (() => {
    if (isLocked() || (curUser() || {}).id !== me) return; // verrouillée, ou une autre personne connectée entre-temps
    for (const [k, id, js, to] of back) { const L = (S[k] ||= []), i = L.findIndex(x => x.id === id); if (i < 0) L.push(JSON.parse(js)); else if (JSON.stringify(L[i]) === to) L[i] = JSON.parse(js); } // changée entre-temps : on n'y touche pas
    for (const k of new Set(back.map(b => b[0]))) { const o = new Map([...was[k].keys()].map((id, i) => [id, i])), at = x => o.has(x.id) ? o.get(x.id) : 1e9; S[k].sort((a, b) => at(a) - at(b)); } // même ordre qu'avant
    ADDED = 'Suppression annulée'; try { save(); } finally { ADDED = 'Ajout'; } render(); if (modalOpen()) show(); toast('Annulé : tout est revenu comme avant');
  }));
}
// Plusieurs paiements faits ensemble (reçu complet, encaissement de plusieurs personnes)
function delTxs(ids) {
  const L = S.tx.filter(t => ids.includes(t.id)); if (!L.length) return closeModal();
  if (confirm($t`Supprimer ces ${L.length} paiements (${ar(sum(L))}) ? Vous pourrez encore annuler juste après.`)) withUndo($t`${L.length} paiements supprimés`, () => { S.tx = S.tx.filter(t => !ids.includes(t.id)); });
}
