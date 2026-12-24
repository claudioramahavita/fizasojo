/* ===== Dettes et prêts : ce que l'association doit (emprunts, aides promises, sommes à payer plus tard),
   ce qu'on doit lui rendre (argent qu'elle a prêté), et les mandataires du compte en banque =====
   L'argent emprunté n'est pas une recette, l'argent prêté n'est pas une dépense : partout, ils sont comptés à part.
   Chaque dette garde ses opérations (champ « debt »). Ce qui reste est toujours recalculé (core.js), jamais enregistré. */
'use strict';
Object.assign(IC, {
  scale: '<path d="M12 4v16M8 20h8M5 7h14"/><path d="M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
  hand: '<circle cx="15" cy="6.500" r="3.200"/><path d="M2.500 15 6 12.500h5a1.900 1.900 0 0 1 0 3.800H8.500M12.600 15.300l4.600-2.700a1.800 1.800 0 0 1 2 3L13.500 20H7l-4.500-1.200"/>',
  lend: '<circle cx="12" cy="6.500" r="3.200"/><path d="M12 12.500v7M9 16.500l3 3 3-3M4 15v4.500A1.500 1.500 0 0 0 5.500 21h13a1.500 1.500 0 0 0 1.500-1.500V15"/>'
});
PAGES.splice(PAGES.findIndex(p => p[0] === 'operations'), 0, ['dettes', 'Dettes et prêts', 'scale']);

// Les mots de chaque sorte de dette. « pret » : l'association a prêté ; pour les autres, c'est elle qui doit
const DEBT = {
  emprunt: { l: 'Emprunt', tot: 'Emprunté', paid: 'Déjà remboursé', rest: 'Reste à rembourser', op: 'Remboursement', go: 'Rembourser', h: 'Rembourser un emprunt', due: 'À rembourser avant le', ok: 'Remboursé', off: 'Devenu un don', who: 'Qui prête l\'argent ? *' },
  aide: { l: 'Aide promise', tot: 'Montant promis', paid: 'Déjà versé', rest: 'Reste à verser', op: 'Versement', go: 'Verser', h: 'Verser une aide promise', due: 'À verser avant le', ok: 'Versée', off: 'Annulée' },
  payer: { l: 'À payer', tot: 'Montant', paid: 'Déjà payé', rest: 'Reste à payer', op: 'Paiement', go: 'Payer', h: 'Payer une somme due', due: 'À payer avant le', ok: 'Payé', off: 'Annulé', who: 'À qui l\'association doit-elle cette somme ? *' },
  pret: { l: 'Prêt accordé', tot: 'Prêté', paid: 'Déjà rendu', rest: 'Reste à rendre', op: 'Argent rendu', go: 'Encaisser', h: 'Recevoir un remboursement', due: 'À rendre avant le', ok: 'Rendu', off: 'Devenu une aide', who: 'Qui emprunte ? *' }
};
const debtWho = d => d.who || callName(mById(d.member)), debtOff = d => d.who || offName(mById(d.member));
const debtTel = d => d.who ? d.phone || '' : (mById(d.member) || {}).phone || '';
const debtWhat = d => d.kind === 'aide' ? (S.settings.aides.find(a => a.id === d.aide) || {}).label || d.label : d.label;
const debtEnd = d => d.closed ? d.closed.date : txOf('debt', d.id).reduce((m, x) => x.date > m ? x.date : m, d.date);
const debtBy = (a, b) => cmp(a.due || FAR, b.due || FAR) || cmp(a.date, b.date); // la plus urgente d'abord
const debtMade = (d, t) => t.type === (isLent(d) ? 'out' : 'in'); // cette opération a créé la dette ; les autres la remboursent
const nDays = n => n > 1 ? $t`${n} jours` : $t`${n} jour`;
function debtState(d) {
  if (!debtRest(d)) return d.closed ? ['ne', DEBT[d.kind].off] : ['ok', DEBT[d.kind].ok];
  if (!d.due) return ['ne', 'Sans date']; const n = dayDiff(today(), d.due);
  return n < 0 ? ['ko', $t`En retard de ${nDays(-n)}`] : !n ? ['wa', 'Aujourd\'hui'] : n <= 14 ? ['wa', $t`Dans ${nDays(n)}`] : ['ne', $t`Avant le ${fdate(d.due)}`];
}
const debtPill = d => { const [c, l] = debtState(d); return $t`<span class="pill xs ${c}">${l}</span>`; };
// Ce qui restait juste après un versement : écrit sur sa pièce, même si on la réimprime plus tard
const debtAfter = (d, t) => Math.max(0, debtTotal(d, t.date) - sum(txOf('debt', d.id).filter(x => !debtMade(d, x) && (x.date < t.date || (x.date === t.date && (x.ref || '') <= (t.ref || ''))))));

/* ---------- Mandataires : qui doit signer pour retirer l'argent du compte ---------- */
const signers = () => S.settings.signers || [];
const signAway = x => !!x.away && (x.away === '?' || x.away >= today()); // « ? » : absent, retour pas encore connu
function signState() {
  const L = signers(), out = L.filter(signAway), need = Math.min(S.settings.signMin || L.length, L.length), have = L.length - out.length;
  return { L, out, need, have, stop: L.length > 0 && have < need };
}
const signOut = g => g.out.map(x => x.away === '?' ? x.name : $t`${x.name} (jusqu'au ${fdate(x.away)})`).join(', ');
const signText = L => (L || []).map(x => x.name + (x.away ? x.away === '?' ? ' (absent)' : ` (absent jusqu'au ${fdate(x.away)})` : '')).join(', ') || '—'; // pour le journal
const nSign = n => n > 1 ? $t`${n} mandataires présents` : $t`${n} mandataire présent`;
const stopText = g => $t`Retrait impossible (${accName('banque')}) : ${nSign(g.have)}, il en faut ${g.need}. Absent : ${esc(signOut(g))}.`;
let SGN = [];
function openSigners() {
  const s = S.settings; SGN = signers().map(x => Object.assign({}, x)); if (!SGN.length) SGN = [s.tresorier || '', s.president || '', ''].map(name => ({ name, away: '' }));
  sheet('Mandataires du compte', $t`<p class="muted" style="margin:-4px 0 14px">Les personnes qui doivent signer pour retirer l'argent de la banque (${esc(accName('banque'))}). Quand l'une d'elles s'absente, notez-le : l'application dit si un retrait est possible.</p>
    <datalist id="s_l">${S.members.filter(m => !deceased(m)).map(m => $t`<option value="${esc(m.name)}">`).join('')}</datalist><div id="s_rows"></div>
    <button type="button" class="btn sec sm" onclick="signKeep();SGN.push({name:'',away:''});signDraw()">${ic('plus')} Ajouter un mandataire</button>
    <div class="field" style="margin-top:16px"><label for="s_min">Signatures demandées pour un retrait</label><select class="select" id="s_min"></select></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveSigners()">Enregistrer</button>`, 'stick');
  signDraw(s.signMin || 0);
}
function signDraw(min = +v('s_min') || 0) {
  $('#s_rows').innerHTML = SGN.map((x, i) => { const off = signAway(x); return $t`<div class="fee sg"><div class="fee-h"><b>Mandataire ${i + 1}</b><button type="button" class="link" onclick="signKeep();SGN.splice(${i},1);sheetDirty=true;signDraw()">Retirer</button></div>
    <div class="field"><input class="input s-n" list="s_l" autocomplete="off" aria-label="Nom" placeholder="Nom" value="${esc(x.name)}"></div>
    <div class="field"><div class="chips"><button type="button" class="${off ? '' : 'on'}" onclick="signSet(${i},'')">Présent</button><button type="button" class="${off ? 'on' : ''}" onclick="signSet(${i},'?')">Absent</button></div></div>
    <div class="field" ${off ? '' : 'hidden'}><label for="s_a${i}">Absent jusqu'au (facultatif)</label><input class="input s-a" type="date" id="s_a${i}" min="${today()}" value="${off && x.away !== '?' ? x.away : ''}"></div></div>`; }).join('');
  const n = SGN.length; $('#s_min').innerHTML = opt('', 'Tous les mandataires', !min || min >= n) + Array.from({ length: Math.max(0, n - 1) }, (_, i) => opt(i + 1, $t`${i + 1} sur ${n}`, min === i + 1)).join('');
}
function signKeep() { document.querySelectorAll('#s_rows .sg').forEach((r, i) => { SGN[i].name = r.querySelector('.s-n').value.trim(); if (signAway(SGN[i])) SGN[i].away = r.querySelector('.s-a').value || '?'; }); }
function signSet(i, x) { signKeep(); SGN[i].away = x; sheetDirty = true; signDraw(); }
const signLine = () => $t`<b>${esc(signers().map(x => x.name).join(', ') || '—')}</b> <button type="button" class="link" onclick="openSigners()">${signers().length ? 'Changer' : 'Noter'}</button>`;
function saveSigners() {
  if (!$('#s_rows')) return; signKeep(); const was = signState().stop, s = S.settings, L = SGN.filter(x => x.name).map(x => ({ id: x.id || uid(), name: x.name, away: x.away || '' })), min = +v('s_min') || 0;
  if (L.length) s.signers = L; else delete s.signers; if (min && min < L.length) s.signMin = min; else delete s.signMin;
  save(); closeModal(); const row = $('#p_sig'); if (row) row.innerHTML = signLine(); else render(); toast(was && !signState().stop && openDebts().length ? 'Retrait possible : pensez à payer les dettes' : 'Mandataires enregistrés');
}
function bankCard() {
  const g = signState(), free = balanceAt(today()) - balanceAt(today(), 'banque');
  return $t`<div class="card bank-st">${ic('bank')}<div><b>${accName('banque')} : ${ar(balanceAt(today(), 'banque'))}</b>${!g.L.length ? $t`<small>Notez qui doit signer : l'application dira quand un retrait est possible.</small>`
    : g.stop ? $t`<small><span class="pill xs ko">Retrait bloqué</span> Absent : ${esc(signOut(g))}</small><small>Utilisable aujourd'hui, sans la banque : <b>${ar(free)}</b></small>`
    : $t`<small><span class="pill xs ok">Retrait possible</span> ${nSign(g.have)} sur ${g.L.length}</small>`}</div><button class="btn sec sm" onclick="openSigners()">${g.L.length ? 'Changer' : 'Noter'}</button></div>`;
}

/* ---------- Page « Dettes et prêts » ---------- */
const dtab = k => { window.dt = k; if (page === 'dettes') render(); else go('dettes'); };
const choiceBtn = (fn, i, t, d) => $t`<button type="button" class="btn sec block pick-b" onclick="${fn}">${ic(i)}<span><b>${t}</b><small>${d}</small></span></button>`;
// Le calcul que tout le monde comprend : en caisse − ce qu'on doit = ce qui reste vraiment. L'argent prêté est à part, tant qu'il n'est pas rendu
function eqCard() {
  const cash = balanceAt(today()), O = openDebts(), P = openLent(), due = sum(O, d => debtRest(d)), late = L => sum(L.filter(d => debtLate(d)), d => debtRest(d));
  const small = n => n ? $t`<small class="bad">dont en retard : ${ar(n)}</small>` : '';
  return $t`<div class="card eq"><div><span>Argent en caisse</span><b>${ar(cash)}</b></div><div><span>L'association doit</span><b class="${due ? 'bad' : ''}">${due ? '− ' : ''}${ar(due)}</b>${small(late(O))}</div><div class="tot"><span>Reste vraiment</span><b class="${cash < due ? 'bad' : ''}">${ar(cash - due)}</b></div><div><span>Prêté, à récupérer</span><b>${ar(lentTotal())}</b>${small(late(P))}</div></div>`;
}
// Sur téléphone, l'objet est écrit sous le nom ; sur ordinateur, il a sa colonne
const debtMan = d => { const m = d.who ? null : mById(d.member), l = DEBT[d.kind].l; return $t`<div class="who">${avatar(m || { name: d.who || '—', nick: '' })}<div style="min-width:0"><b>${esc(debtWho(d))}</b><span class="s-hide">${l}</span><span class="s-only">${l} · ${esc($x(debtWhat(d)))}</span></div></div>`; };
function debtTable(L, done) {
  return $t`<div class="tbl-wrap"><table class="tbl cards slim debt-l"><thead><tr><th>Personne</th><th>Pour quoi</th><th>Statut</th><th class="n">${done ? 'Montant' : 'Reste'}</th><th></th></tr></thead><tbody>${L.map(d => { const tot = debtTotal(d), K = DEBT[d.kind];
    return $t`<tr onclick="tapRow(event)&&openDebt('${d.id}')"><td class="main-cell" data-l=""><div style="min-width:0">${debtMan(d)}<div class="s-only" style="margin:5px 0 0 46px">${debtPill(d)}</div></div></td>
      <td data-l="Pour quoi">${esc(debtWhat(d))}</td><td data-l="Statut">${debtPill(d)}</td>
      <td class="n nowrap s-end" data-l="Reste"><div><b>${ar(done ? tot : debtRest(d))}</b>${!done && debtPaid(d) ? $t`<div class="small muted">sur ${ar(tot)}</div>` : ''}</div></td>
      <td class="n" data-l=""><div class="row-act">${done ? '' : $t`<button class="btn gold sm" onclick="openRepay('${d.id}')">${K.go}</button>`}</div></td></tr>`; }).join('')}</tbody></table></div>`;
}
Pages.dettes = () => {
  const t = today(), lent = window.dt === 'prete', all = S.debts.filter(d => isLent(d) === lent), open = all.filter(d => debtRest(d)).sort(debtBy), done = all.filter(d => !debtRest(d)).sort((a, b) => cmp(debtEnd(b), debtEnd(a))), lim = window.dlim || 10;
  const late = open.filter(d => debtLate(d)), soon = open.filter(d => !late.includes(d) && d.due && dayDiff(t, d.due) <= 30), far = open.filter(d => !late.includes(d) && !soon.includes(d));
  const group = (l, L) => L.length ? $t`<div class="card flat-m" style="margin-bottom:16px"><div class="card-h"><h3>${l}</h3><b class="num">${ar(sum(L, d => debtRest(d)))}</b></div>${debtTable(L)}</div>` : '';
  const none = (x, list) => $t`<div class="card" style="margin-bottom:16px"><div class="empty" style="padding:14px 12px 16px"><b style="color:var(--ink)">${x}</b></div><div class="grid" style="gap:8px">${list}</div></div>`;
  return head('Dettes et prêts', 'Ce que l\'association doit, et ce qu\'on doit lui rendre', $t`<button class="btn sec" onclick="openReport('dettes')">${ic('file')} Rapport</button>${lent ? $t`<button class="btn pri" onclick="openLend()">${ic('lend')} Prêter de l'argent</button>` : $t`<button class="btn sec" onclick="openTx('out','',{way:'later'})">${ic('cal')} À payer plus tard</button><button class="btn pri" onclick="openLoan()">${ic('hand')} Emprunter de l'argent</button>`}`) + eqCard() + $t`
  <div class="tabs dt-tabs">${[['doit', 'L\'association doit', openDebts().length], ['prete', 'On doit lui rendre', openLent().length]].map(([k, l, n]) => $t`<button class="${(k === 'prete') === lent ? 'on' : ''}" onclick="dtab('${k}')">${l}${n ? ` (${n})` : ''}</button>`).join('')}</div>
  <div class="actions-row mob">${lent ? $t`<button class="btn pri" onclick="openLend()">${ic('lend')} Prêter de l'argent</button>` : $t`<button class="btn pri" onclick="openLoan()">${ic('hand')} Emprunter</button><button class="btn sec" onclick="openTx('out','',{way:'later'})">${ic('cal')} À payer plus tard</button>`}</div>
  ${lent ? '' : bankCard()}${group('En retard', late)}${group('Dans les 30 jours', soon)}${group('Plus tard ou sans date', far)}
  ${open.length ? '' : lent ? none('Personne ne doit rendre d\'argent à l\'association.', choiceBtn('openLend()', 'lend', 'Prêter à un membre ou à une personne extérieure', 'L\'argent sort de la caisse ; il est rendu en une ou plusieurs fois') + choiceBtn('openLend({old:true})', 'cal', 'Noter un prêt déjà fait', 'Fait avant d\'utiliser l\'application : aucune caisse ne change'))
    : none('L\'association ne doit rien à personne.', choiceBtn('openLoan()', 'hand', 'La caisse est vide, ou le retrait est impossible', 'Quelqu\'un prête l\'argent ; vous le remboursez après le retrait') + choiceBtn("openTx('out','',{way:'adv'})", 'users', 'Quelqu\'un a payé à notre place', 'Un achat, une aide… : l\'association lui doit cette somme') + choiceBtn("openAide('',{way:'later'})", 'heart', 'Une aide ne peut pas être versée à temps', 'Elle devient une dette envers le membre, avec sa date') + choiceBtn("openTx('out','',{way:'later'})", 'cal', 'Une facture à payer plus tard', 'L\'accueil vous rappelle la date'))}
  ${done.length ? $t`<div class="card flat-m"><div class="card-h"><h3>${lent ? 'Prêts terminés' : 'Dettes réglées'}</h3><span class="small muted">${done.length}</span></div>${debtTable(done.slice(0, lim), true)}${done.length > lim ? $t`<button class="btn sec block" style="margin-top:12px" onclick="window.dlim=${lim + 20};render()">Afficher plus (${done.length - lim} restantes)</button>` : ''}</div>` : ''}`;
};

/* ---------- Ce que les autres pages montrent des dettes ---------- */
const lateDebts = () => S.debts.filter(d => debtLate(d)).length;
// Accueil : en retard, ou à payer dans les trois jours ; et le moment de payer quand un mandataire est de retour
function debtAlert() {
  const one = (L, tab, a, b) => {
    const X = L.filter(d => d.due && dayDiff(today(), d.due) <= 3).sort(debtBy), d = X[0]; if (!d) return '';
    return $t`<div class="banner"><span>${ic('alert')} <b>${debtLate(d) ? a : b}</b> ${esc(debtWho(d))}, ${ar(debtRest(d))} (${esc(debtWhat(d))})${X.length > 2 ? $t` et ${X.length - 1} autres` : X.length > 1 ? $x(' et une autre') : ''}</span><button class="btn gold sm" onclick="${X.length > 1 ? `dtab('${tab}')` : `openDebt('${d.id}')`}">Voir</button></div>`;
  };
  const due = openDebts(), back = due.length && !signState().stop && signers().some(x => x.away && x.away !== '?' && x.away < today() && dayDiff(x.away, today()) <= 14);
  return one(due, 'doit', 'L\'association est en retard :', 'À payer bientôt :') + one(openLent(), 'prete', 'Prêt non rendu à temps :', 'Prêt à rendre bientôt :') +
    (back ? $t`<div class="banner"><span>${ic('bank')} <b>Le retrait à la banque est de nouveau possible.</b> L'association doit ${ar(owedTotal())}.</span><button class="btn gold sm" onclick="openPayDebt()">Payer</button></div>` : '');
}
function heroDebts() {
  const due = owedTotal(), aside = asideTotal(), c = (l, n, k) => $t`<div class="acc" onclick="dtab('${k}')"><span>${l}</span><b>${n}</b></div>`;
  return $t`<div class="accs owe">${c('L\'association doit', (due ? '− ' : '') + ar(due), 'doit')}${aside ? $t`<div class="acc" onclick="go('projets')"><span>Mis de côté</span><b>− ${ar(aside)}</b></div><div class="acc" onclick="go('projets')"><span>Argent libre</span><b>${ar(freeMoney())}</b></div>` : c('Reste vraiment', ar(balanceAt(today()) - due), 'doit')}${c('Prêté, à récupérer', ar(lentTotal()), 'prete')}</div>`;
}
const debtRow = (d, fn = 'openDebt') => $t`<div class="prow tap" onclick="${fn}('${d.id}')"><span><b>${esc(debtWho(d))}</b><small>${$x(DEBT[d.kind].l)} · ${esc($x(debtWhat(d)))}</small></span><span class="p-end"><b class="num">${ar(debtRest(d))}</b>${debtPill(d)}</span></div>`;
function debtDates() {
  const L = S.debts.filter(d => d.due && debtRest(d)).sort(debtBy);
  return L.length ? $t`<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Argent à payer ou à recevoir</h3><button class="btn ghost sm" onclick="go('dettes')">Tout voir</button></div><div class="pick" style="margin:0">${L.map(d => debtRow(d)).join('')}</div></div>` : '';
}
const debtsOf = id => S.debts.filter(d => d.member === id && !d.who && debtRest(d)).sort(debtBy);
const memberDebts = id => debtsOf(id).map(d => $t`<div class="alert ${isLent(d) && debtLate(d) ? 'ko' : 'wa'}">${isLent(d) ? $t`Doit rendre à l'association : <b>${ar(debtRest(d))}</b>` : $t`L'association lui doit : <b>${ar(debtRest(d))}</b>`} · ${esc(debtWhat(d))} ${debtPill(d)} <button type="button" class="link" onclick="openDebt('${d.id}')">Voir</button></div>`).join('');

/* ---------- Fiche d'une dette ---------- */
function openDebt(id) {
  const d = dById(id); if (!d) return; const K = DEBT[d.kind], tot = debtTotal(d), paid = debtPaid(d), rest = debtRest(d), act = actOf(d), L = txOf('debt', id).slice().sort(newest);
  const line = (l, x) => x ? $t`<div class="ds"><span>${l}</span><b>${x}</b></div>` : '', tile = (l, n, c = '') => $t`<div class="card tile"><div class="l">${l}</div><div class="v ${c}">${ar(n)}</div></div>`;
  sheet(esc(debtWho(d)), $t`<div style="margin:-4px 0 14px;display:flex;gap:4px 8px;align-items:center;flex-wrap:wrap"><b>${K.l}</b><span class="muted">${esc(debtWhat(d))}</span>${debtPill(d)}</div>
    <div class="actions-row" style="margin:-4px 0 14px"><button class="btn sec sm" onclick="openDebtEdit('${id}')">${ic('edit')} Modifier</button><button class="btn sec sm" onclick="debtPaper('${id}')">${ic('file')} Document à signer</button>${rest ? $t`<button class="btn sec sm" onclick="openClose('${id}')">${ic('x')} ${isLent(d) ? 'Ne plus réclamer' : 'Ne plus devoir'}</button>` : d.closed ? $t`<button class="btn sec sm" onclick="reopenDebt('${id}')">${ic('sync')} Rouvrir</button>` : ''}</div>
    <div class="grid g3 debt-t">${tile(K.tot, tot)}${tile(K.paid, paid, paid ? 'good' : '')}${tile(K.rest, rest, rest ? 'bad' : '')}</div>
    <div class="prog g" style="margin-bottom:12px"><i style="width:${tot ? Math.min(100, paid / tot * 100) : 0}%"></i></div>
    ${paid > tot ? $t`<div class="alert ko">Trop payé : ${ar(paid - tot)}. Vérifiez si le même versement a été noté deux fois.</div>` : ''}
    ${line('Depuis le', fdate(d.date))}${line(K.due, d.due ? fdate(d.due) : '')}${line('Activité', esc(act))}${line('Téléphone', esc(debtTel(d)))}${line('Note', esc(d.note || ''))}${d.closed ? line(K.off, [fdate(d.closed.date), ar(d.closed.amount), esc(d.closed.note)].filter(Boolean).join(' · ')) : ''}
    <h4 style="margin:16px 0 6px">Opérations</h4>
    ${L.map(t => $t`<div class="mv" style="cursor:pointer" onclick="showReceipt('${t.id}')"><div><b>${!debtMade(d, t) ? K.op : t.direct ? 'Dépense avancée' : isLent(d) ? 'Argent prêté' : 'Argent reçu'}</b><span class="small muted">${esc(t.ref)} · ${fdate(t.date)} · ${t.direct ? 'aucune caisse' : esc(accName(t.account))}</span></div><span class="num ${t.type === 'in' ? 'good' : 'bad'}">${t.type === 'in' ? '+' : '−'} ${ar(t.amount)}</span></div>`).join('') || $t`<div class="muted small">${d.kind === 'emprunt' || isLent(d) ? 'Noté sans opération : aucune caisse n\'a changé' : 'Rien n\'a encore été versé'}</div>`}`,
    $t`<button class="btn sec" onclick="shareDebt('${id}')">${ic('msg')} ${isLent(d) && rest ? 'Rappel WhatsApp' : 'WhatsApp'}</button>${rest ? $t`<button class="btn pri" onclick="openRepay('${id}')">${ic('coins')} ${K.go}</button>` : ''}`, 'stick');
}
function debtText(d) {
  const tot = ar(debtTotal(d)), paid = debtPaid(d), rest = debtRest(d), K = DEBT[d.kind], s = S.settings, on = fdate(d.date), x = $x(debtWhat(d));
  return $t`Bonjour ${debtWho(d)},` + '\n' + (isLent(d) ? $t`*${s.name}* vous a prêté *${tot}* le ${on} (${x}).` : d.kind === 'emprunt' ? $t`vous avez prêté *${tot}* à *${s.name}* le ${on} (${x}).` : d.kind === 'aide' ? $t`*${s.name}* vous a promis une aide de *${tot}* (${x}).` : $t`*${s.name}* vous doit *${tot}* (${x}).`) +
    (paid ? `\n${$x(K.paid)} : ${ar(paid)}` : '') + (rest ? `\n${$x(K.rest)} : *${ar(rest)}*` + (d.due ? $t`\nDate prévue : ${fdate(d.due)}` : '') : $t`\nTout est réglé.`) +
    (isLent(d) && rest ? $t`\n\nVous pouvez rendre cette somme en une ou plusieurs fois. Merci !` : $t`\n\nMerci pour votre soutien à la famille !`);
}
function shareDebt(id) { const d = dById(id); shareText(debtText(d), $t`${DEBT[d.kind].l} ${S.settings.name}`, debtTel(d)); }
const debtTitle = d => d.kind === 'emprunt' || isLent(d) ? 'Reconnaissance de dette' : 'Engagement de versement';
function debtDoc(d) {
  const s = S.settings, K = DEBT[d.kind], tot = debtTotal(d), rest = debtRest(d), org = $t`<b>${esc(s.name)}</b>`, per = $t`<b>${esc(debtOff(d))}</b>`, due = d.due ? fdateL(d.due) : '', L = txOf('debt', d.id).filter(t => !debtMade(d, t)).sort((a, b) => newest(b, a)), row = (l, x) => x ? $t`<tr><td style="width:190px">${l}</td><td>${x}</td></tr>` : '';
  return $t`<div class="doc receipt" style="margin:0 auto">${docHead(debtTitle(d), '')}
  <p>${isLent(d) ? $t`Je soussigné(e) ${per} reconnais avoir emprunté à l'association ${org} la somme de :` : d.kind === 'emprunt' ? $t`L'association ${org} reconnaît avoir emprunté à ${per} la somme de :` : $t`L'association ${org} s'engage à verser à ${per} la somme de :`}</p>
  <div class="big">${ar(tot)}</div><p><i>${arLettres(tot)}.</i></p>${due && isLent(d) ? $t`<p>Je m'engage à rendre cette somme avant le ${due}, en une ou plusieurs fois.</p>` : due && d.kind === 'emprunt' ? $t`<p>Elle s'engage à rembourser cette somme avant le ${due}, en une ou plusieurs fois.</p>` : ''}
  <table style="margin-top:14px"><tbody>${row('Objet', $t`<b>${esc(d.label)}</b>`)}${row('Activité', esc(actOf(d)))}${row('Date', fdateL(d.date))}${row(K.due, due)}${row('Téléphone', esc(debtTel(d)))}${row('Note', esc(d.note || ''))}</tbody></table>
  ${L.length ? $t`<h4>${K.paid}</h4>${htbl(['Date', 'N° pièce', 'Montant·'], L.map(t => [fdate(t.date), esc(t.ref), ar(t.amount)]), [K.rest, '', ar(rest)])}` : ''}
  <div class="sign" style="grid-template-columns:repeat(3,1fr);gap:18px"><div>Le Trésorier<br><b>${esc(s.tresorier)}</b></div><div>Le Président<br><b>${esc(s.president)}</b></div>${signBox(isLent(d) ? 'L\'Emprunteur' : d.kind === 'emprunt' ? 'Le Prêteur' : 'Le Bénéficiaire', debtOff(d), d.sig, tot)}</div></div>`;
}
function debtPaper(id) {
  const d = dById(id), g = sigOk(d.sig);
  sheet(debtTitle(d), $t`${sigOff(d.sig, debtTotal(d))}<div class="paper" style="padding:22px">${debtDoc(d)}</div>`,
    $t`<button class="btn sec" onclick="openDebt('${id}')">Retour</button><button class="btn sec" onclick="${g ? `sigDel('debt','${id}')` : `openSign('${id}','debt')`}">${ic(g ? 'x' : 'pen')} ${g ? 'Retirer la signature' : 'Faire signer'}</button><button class="btn pri" onclick="printHtml(debtDoc(dById('${id}')))">${ic('print')} Imprimer / PDF</button>`, true);
}

/* ---------- Morceaux de formulaires : personne de la famille ou extérieure, activité, date prévue, effet ---------- */
function personField(id, label, d = {}) {
  const L = S.members.filter(m => !deceased(m) || m.id === d.member), old = [...new Set(S.debts.map(x => x.who).filter(Boolean))];
  return $t`<div class="field"><label for="${id}">${label}</label><select class="select" id="${id}" onchange="personDraw('${id}')"><option value="">Choisir…</option><option value="x" ${d.who ? 'selected' : ''}>Une personne extérieure à la famille</option>${memberOptions(d.who ? '' : d.member, L)}</select></div>
    <div id="${id}_x" ${d.who ? '' : 'hidden'}><div class="f2"><div class="field"><label for="${id}_n">Son nom</label><input class="input" id="${id}_n" list="${id}_l" autocomplete="off" value="${esc(d.who || '')}"><datalist id="${id}_l">${old.map(x => $t`<option value="${esc(x)}">`).join('')}</datalist></div><div class="field"><label for="${id}_t">Son téléphone</label><input class="input" id="${id}_t" type="tel" value="${esc(d.phone || '')}"></div></div></div>`;
}
function personDraw(id) { const x = v(id) === 'x'; $(`#${id}_x`).hidden = !x; if (x) $(`#${id}_n`).focus(); if ($('#n_prev')) loanDraw(); }
function personGet(id) { const k = v(id), who = k === 'x' ? v(id + '_n').trim() : ''; return who ? { member: '', who, phone: v(id + '_t').trim() } : k && k !== 'x' ? { member: k, who: '', phone: '' } : null; }
const goalOpts = id => S.goals.filter(g => !g.done || g.id === id).map(g => opt('g:' + g.id, $t`${inDemo(g.title)} (projet)`, g.id === id)).join('');
const linkOf = t => ({ collecte: t.collecte, recur: t.recur, goal: t.goal }); // activité ou projet lié
const actField = (id, d = {}) => S.collectes.length || S.recurring.length || S.goals.length ? $t`<div class="field"><label for="${id}">Activité liée</label><select class="select" id="${id}"><option value="">— Aucune —</option>${S.collectes.filter(c => !c.closed || c.id === d.collecte).map(c => opt(c.id, c.title, d.collecte === c.id)).join('')}${S.recurring.map(r => opt('r:' + r.id, $t`${r.title} (mensuelle)`, d.recur === r.id)).join('')}${goalOpts(d.goal)}</select></div>` : '';
const actGet = id => { const x = v(id) || ''; return { collecte: x && !/^[rg]:/.test(x) ? x : undefined, recur: x.startsWith('r:') ? x.slice(2) : undefined, goal: x.startsWith('g:') ? x.slice(2) : undefined }; };
const dueInput = (id, val, label) => $t`<div class="field" id="${id}f"><label for="${id}" id="${id}l">${label}</label><input class="input" type="date" id="${id}" value="${val || ''}"><div class="hint">Passé cette date, l'accueil vous le rappelle</div></div>`;
const dueBad = (due, date) => !!due && due < date && (toast('La date prévue doit venir après la date de l\'opération'), true);
const accLine = (a, x) => { const b = balanceAt(undefined, a); return $t`<div class="mv"><div><b>${esc(accName(a))}</b><span class="small muted">${ar(b)} → <b class="${b + x < 0 ? 'bad' : ''}">${ar(b + x)}</b></span></div><span class="num ${x > 0 ? 'good' : 'bad'}">${x > 0 ? '+' : '−'} ${ar(Math.abs(x))}</span></div>`; };
const oweLine = (x, lent) => { const n = lent ? lentTotal() : owedTotal(); return $t`<div class="mv"><div><b>${lent ? 'On doit rendre à l\'association' : 'L\'association doit'}</b><span class="small muted">${ar(n)} → <b>${ar(Math.max(0, n + x))}</b></span></div><span class="num">${x > 0 ? '+' : '−'} ${ar(Math.abs(x))}</span></div>`; };
const onMode = f => { $('#f_acc').addEventListener('change', f); document.querySelectorAll('#f_mode button').forEach(b => b.addEventListener('click', () => setTimeout(f))); };

/* ---------- Emprunter, ou prêter ---------- */
const loanTx = (d, amount, o) => Object.assign(isLent(d) ? { type: 'out', cat: LENT_OUT, label: `Prêt — ${d.label}`, payee: d.who || '' } : { type: 'in', cat: LOAN_IN, label: `Emprunt — ${d.label}`, from: d.who || undefined }, { amount, member: d.member || '', debt: d.id, note: '' }, o);
let LEND = false; // le formulaire ouvert sert à prêter (et non à emprunter)
function openLend(o = {}) { openLoan(Object.assign({}, o, { lend: true })); }
// o.pend : une sortie attend cet argent, car la caisse ne suffit pas ; elle est payée juste après
function openLoan(o = {}) {
  if (!o.pend) SHORT = null; LEND = !!o.lend; const acc = o.account || 'caisse', K = DEBT[LEND ? 'pret' : 'emprunt'], W = o.pend && SHORT;
  sheet(LEND ? 'Prêter de l\'argent' : 'Emprunter de l\'argent', $t`${W ? $t`<div class="alert wa" style="margin-top:0">Pour payer : <b>${esc(W.t.label)}</b>. Il manque ${ar(o.amount)}.</div>` : LEND ? $t`<div class="alert wa" style="margin-top:0">L'argent sort de la caisse, mais ce n'est pas une dépense : la personne devra le rendre.</div>` : $t`<div class="alert wa" style="margin-top:0">L'argent entre en caisse, mais ce n'est pas une recette : l'association devra le rendre.</div>`}
    ${personField('n_who', K.who)}${amountField('n_amt', o.amount || 0, LEND ? 'Montant prêté (Ar) *' : 'Montant emprunté (Ar) *')}
    ${W ? '' : $t`<div class="field"><label>Cet argent</label><div class="chips" id="n_how">${[['cash', LEND ? 'Sort d\'une caisse' : 'Entre en caisse'], ['old', LEND ? 'Déjà prêté avant l\'application' : 'Déjà reçu avant l\'application']].map(([k, l]) => $t`<button type="button" class="${(k === 'old') === !!o.old ? 'on' : ''}" data-v="${k}" onclick="pickChip(this);loanDraw()">${l}</button>`).join('')}</div></div>`}
    <div id="n_cash">${modeChips(ACC_MODE[acc])}${accountSelect(acc, 'f_acc', LEND ? 'Sort de la caisse' : 'Entre dans la caisse')}</div>
    <div class="field"><label for="n_lab">Pour quoi faire ? *</label><input class="input" id="n_lab" value="${esc($x(o.label || ''))}" placeholder="${LEND ? 'Ex : soins, écolage, travaux…' : 'Ex : achats pour la fête, aide urgente…'}"></div>
    ${W || LEND ? '' : actField('n_col')}
    <div class="f2"><div class="field"><label for="n_date">Date</label><input class="input" type="date" id="n_date" value="${o.date || today()}"></div>${dueInput('n_due', '', K.due)}</div>
    <div class="field"><label for="n_note">Note (facultatif)</label><input class="input" id="n_note" placeholder="${LEND ? 'Ex : garant, conditions…' : 'Ex : conditions, témoin…'}"></div><div class="prev" id="n_prev"></div>
    ${W || LEND ? '' : $t`<div class="small muted">Cette personne a payé elle-même une dépense ? <button type="button" class="link" onclick="openTx('out','',{way:'adv'})">Notez plutôt la dépense</button></div>`}`,
    $t`<button class="btn sec" onclick="${W ? 'openShort()' : 'closeModal()'}">${W ? 'Retour' : 'Annuler'}</button><button class="btn pri" onclick="saveLoan()">${ic(LEND ? 'lend' : 'hand')} ${LEND ? 'Enregistrer le prêt' : 'Enregistrer l\'emprunt'}</button>`, 'stick');
  $('#n_amt').addEventListener('amount', loanDraw); onMode(loanDraw); loanDraw();
}
function loanDraw() {
  const old = dv('n_how') === 'old', n = parseAmt(v('n_amt')), box = $('#n_prev'), m = LEND && mById(v('n_who')); if (!box) return;
  const dues = m && memberActive(m, today()) ? obligations(m).total : 0, owes = m ? sum(debtsOf(m.id).filter(isLent), d => debtRest(d)) : 0;
  $('#n_cash').hidden = old; box.hidden = !n && !dues && !owes;
  box.innerHTML = $t`${dues || owes ? $t`<div class="small bad" style="margin-bottom:6px">Cette personne doit déjà : ${[owes && $t`${ar(owes)} de prêt`, dues && $t`${ar(dues)} de cotisations ou d'activités`].filter(Boolean).join(' + ')}.</div>` : ''}${n ? $t`<div class="l">Effet</div>${old ? '' : accLine(v('f_acc'), LEND ? -n : n)}${oweLine(n, LEND)}` : ''}`;
}
function saveLoan() {
  if (!$('#n_who')) return; const wait = SHORT, p = personGet('n_who'), amount = parseAmt(v('n_amt')), label = wait ? vt('n_lab', wait.t.label) : $fr(v('n_lab').trim()), date = v('n_date') || today(), due = v('n_due') || '', old = dv('n_how') === 'old', acc = v('f_acc');
  if (!p) return toast(LEND ? 'Indiquez qui emprunte' : 'Indiquez qui prête l\'argent'); if (!amount) return toast('Saisissez un montant'); if (!label) return toast('Indiquez à quoi sert cet argent'); if (dueBad(due, date)) return;
  const d = Object.assign({ id: uid(), kind: LEND ? 'pret' : 'emprunt' }, p, { amount: old ? amount : 0, date, due, label, note: v('n_note').trim() }, wait ? linkOf(wait.t) : actGet('n_col')), t = loanTx(d, amount, { date, mode: chipVal('f_mode'), account: acc });
  if (LEND && !old) return payOut(t, { debt: d, msg: 'Prêt enregistré', done: () => openDebt(d.id) });
  S.debts.push(d); if (old) save(); else addTx(t);
  if (wait) { // la caisse qui vient de recevoir l'argent paie la sortie en attente, si elle a assez
    const need = wait.net ?? wait.t.amount, a = [acc, wait.t.account].find(x => !payStop(Object.assign({}, wait.t, { account: x })) && balanceAt(undefined, x) >= need);
    if (a && a !== wait.t.account) Object.assign(wait.t, { account: a, mode: ACC_MODE[a] }); toast('Emprunt enregistré'); return payOut(wait.t, wait);
  }
  closeModal(); render(); openDebt(d.id); toast(LEND ? 'Prêt enregistré' : 'Emprunt enregistré');
}

/* ---------- Une sortie : payée par une caisse, avancée par quelqu'un, ou à payer plus tard ---------- */
const WAYS = [['now', 'Une caisse, maintenant'], ['adv', 'Quelqu\'un avance l\'argent'], ['later', 'On paiera plus tard']];
const way = () => dv('f_way') || 'now';
const wayField = (w = 'now') => $t`<div class="field"><label>Qui paie ?</label><div class="chips" id="f_way">${WAYS.map(([k, l]) => $t`<button type="button" class="${k === w ? 'on' : ''}" data-v="${k}" onclick="pickChip(this);wayDraw()">${l}</button>`).join('')}</div></div><div id="w_adv" hidden>${personField('w_who', 'Qui avance l\'argent ? *')}</div>`;
function wayDraw() {
  const w = way(); if (!$('#w_now')) return; $('#w_now').hidden = w !== 'now'; $('#w_adv').hidden = w !== 'adv'; $('#w_duef').hidden = w === 'now';
  $('#w_duel').textContent = $x((w === 'adv' ? DEBT.emprunt : $('#a_mem') ? DEBT.aide : DEBT.payer).due); if ($('#a_mem')) aideCheck(true); else txPreview();
}
const wayPrev = amt => $t`<div class="l">Effet</div><div class="small muted" style="padding:4px 0">Les caisses ne changent pas aujourd'hui.</div>${amt ? oweLine(amt) : ''}`;
// t : sortie prête à être enregistrée
function outSave(t, o) {
  const w = way(), due = v('w_due') || '', p = w === 'adv' && personGet('w_who'); if (w !== 'now' && dueBad(due, t.date)) return;
  if (w === 'later') return t.payee || t.member ? owe(t, due) : toast('Indiquez à qui l\'association devra cette somme');
  if (w === 'adv') return p ? advance(t, p, due) : toast('Indiquez qui avance l\'argent');
  payOut(t, o);
}
// À payer plus tard : aucune opération tant que rien n'est versé, seulement une dette
function owe(t, due, p) {
  const aide = t.cat === 'Aide de solidarité' && !!t.member && !t.payee, d = Object.assign({ id: uid(), kind: aide ? 'aide' : 'payer' }, p || { member: t.member || '', who: t.payee || '', phone: '' }, { amount: t.amount, date: t.date, due, label: t.label, note: t.note || '' }, aide ? { aide: t.aide } : { cat: t.cat, ...linkOf(t) });
  SHORT = null; S.debts.push(d); save(); closeModal(); render(); openDebt(d.id); toast(aide ? 'Aide promise notée' : 'Somme à payer notée');
}
// Quelqu'un a payé à notre place : l'emprunt entre et la dépense sort en même temps, aucune caisse ne change
function advance(t, p, due) {
  const d = Object.assign({ id: uid(), kind: 'emprunt' }, p, { amount: 0, date: t.date, due, label: t.label, note: '', ...linkOf(t) }), at = { account: 'caisse', mode: 'Espèces', direct: true, date: t.date }, up = loanTx(d, t.amount, Object.assign({ id: uid() }, at));
  SHORT = null; S.debts.push(d); addTxs([up, Object.assign({}, t, at, { link: up.id })]); closeModal(); render(); openDebt(d.id); toast('Dépense et emprunt enregistrés');
}

/* ---------- La caisse choisie ne suffit pas, ou le retrait est bloqué : on propose des solutions ---------- */
let SHORT = null; // sortie prête, qui attend une solution : { t, more, net, send, debt, msg, done, back } ; send : frais d'envoi Mobile Money
const payNeed = () => SHORT.net ?? SHORT.t.amount, payLack = () => Math.max(0, payNeed() - balanceAt(undefined, SHORT.t.account));
const payStop = t => t.account === 'banque' && t.date >= today() && t.cat !== 'Frais bancaires' && signState().stop;
// Le formulaire est mis de côté tel quel, avec ce qui est déjà saisi : « Modifier la saisie » le remet
function keepForm() {
  const s = $('#sheet'), c = s.className, x = txType, lend = LEND, f = document.createDocumentFragment(); f.append(...s.childNodes);
  return () => {
    s.className = c; s.replaceChildren(f); s.scrollTop = 0; txType = x; txEdit = ''; LEND = lend; sheetDirty = true;
    if ($('#n_prev')) loanDraw(); else if ($('#y_prev')) repayDraw(); else if ($('#a_mem')) aideCheck(true); else txPreview(); // une caisse a pu changer entre-temps
  };
}
function payOut(t, o = {}) {
  SHORT = Object.assign({}, o, { t }); if (!payLack() && !payStop(t)) return payDone();
  SHORT.back ||= keepForm(); openShort();
}
function payDone() {
  if (!SHORT) return; const { t, more = [], debt, msg, done } = SHORT; SHORT = null;
  t.id ||= uid(); more.forEach(x => Object.assign(x, { account: t.account, mode: t.mode, link: t.id })); if (debt) S.debts.push(debt);
  addTxs([t, ...more]); closeModal(); render(); toast(msg || 'Opération enregistrée'); if (done) done(); else showReceipt(t.id);
}
function openShort() {
  if (!SHORT) return; const { t } = SHORT, need = payNeed(), lack = payLack(), stop = payStop(t), g = signState(), bal = a => balanceAt(undefined, a), shut = a => a === 'banque' && g.stop, gap = need - bal(stop ? 'caisse' : t.account), L = [];
  for (const { id: a } of accounts()) if (a !== t.account && !shut(a)) {
    if (bal(a) >= need - (SHORT.send || 0)) L.push(choiceBtn(`shortFrom('${a}')`, 'coins', $t`Payer depuis : ${accName(a)}`, $t`${ar(bal(a))} disponibles`));
    else if (!stop && bal(a) >= lack) L.push(choiceBtn(`shortMove('${a}')`, 'swap', $t`Compléter avec : ${accName(a)}`, $t`${ar(bal(a))} disponibles : l'argent change de caisse, puis la somme est payée`));
  }
  if (gap > 0 && !isLoan(t)) L.push(choiceBtn('shortLoan()', 'hand', $t`Emprunter ${ar(gap)}`, 'Quelqu\'un prête ce qui manque, puis la somme est payée'));
  if (!t.debt) L.push(choiceBtn('shortAdv()', 'users', 'Quelqu\'un paie à notre place', 'Il avance toute la somme ; l\'association le remboursera'));
  if (!t.debt) L.push(choiceBtn('shortLater()', 'cal', 'Payer plus tard', 'La somme devient une dette de l\'association, avec une date'));
  L.push(choiceBtn('payDone()', 'alert', 'Enregistrer quand même', lack ? 'La caisse sera en dessous de zéro : à corriger ensuite' : 'Le retrait a pu être fait'));
  sheet(lack ? 'Il manque de l\'argent' : 'Retrait bloqué', $t`<div class="alert ko" style="margin-top:0">${lack ? $t`Il faut <b>${ar(need)}</b> et il y a ${ar(bal(t.account))} dans « ${accName(t.account)} » : il manque <b>${ar(lack)}</b>.` : ''}${stop ? $t`<div>${stopText(g)}</div>` : ''}</div>
    <h4 style="margin:14px 0 8px">Que voulez-vous faire ?</h4><div class="grid" style="gap:8px">${L.join('')}</div>
    ${stop || (g.stop && bal('banque') >= lack) ? $t`<p class="small muted" style="margin-top:12px">${stop ? '' : stopText(g)} <button type="button" class="link" onclick="openSigners()">Changer les présences</button></p>` : ''}`,
    $t`<button class="btn sec" onclick="shortBack()">‹ Modifier la saisie</button>`);
  sheetDirty = true;
}
function shortBack() { const f = SHORT && SHORT.back; SHORT = null; if (f) f(); else closeModal(); }
function shortFrom(a) { if (!SHORT) return; if (SHORT.send && a !== 'mobile') Object.assign(SHORT, { send: 0, net: undefined, more: [] }); /* payé autrement : plus de frais d'envoi */ payOut(Object.assign(SHORT.t, { account: a, mode: ACC_MODE[a] }), SHORT); }
function shortMove(a) { openTx('tr', '', { from: a, to: SHORT.t.account, amount: payLack(), pend: true }); }
function shortLoan() { const { t } = SHORT, a = payStop(t) ? 'caisse' : t.account; openLoan({ pend: true, account: a, amount: payNeed() - balanceAt(undefined, a), label: t.label, date: t.date }); }
const shortLine = t => $t`<div class="prev"><div class="mv"><div><b>${esc(t.label)}</b><span class="small muted">${esc(payeeOf(t) || $x(t.cat))}</span></div><span class="num">${ar(t.amount)}</span></div></div>`;
function shortAdv() {
  sheet('Quelqu\'un paie à notre place', $t`${shortLine(SHORT.t)}${personField('w_who', 'Qui avance l\'argent ? *')}${dueInput('w_due', '', DEBT.emprunt.due)}<p class="small muted">Aucune caisse ne change : l'association doit cette somme à la personne.</p>`,
    $t`<button class="btn sec" onclick="openShort()">Retour</button><button class="btn pri" onclick="shortSave('adv')">Enregistrer</button>`);
}
function shortLater() {
  const { t } = SHORT;
  sheet('Payer plus tard', $t`${shortLine(t)}${t.payee || t.member ? '' : personField('w_who', DEBT.payer.who)}${dueInput('w_due', dayAdd(today(), 15), DEBT.payer.due)}<p class="small muted">Aucune caisse ne change aujourd'hui.</p>`,
    $t`<button class="btn sec" onclick="openShort()">Retour</button><button class="btn pri" onclick="shortSave('later')">Noter la dette</button>`);
}
function shortSave(w) {
  if (!SHORT || !$('#w_due')) return; const { t } = SHORT, due = v('w_due') || '', p = $('#w_who') ? personGet('w_who') : undefined;
  if (p === null) return toast(w === 'adv' ? 'Indiquez qui avance l\'argent' : 'Indiquez à qui l\'association devra cette somme'); if (dueBad(due, t.date)) return;
  if (w === 'adv') advance(t, p, due); else owe(t, due, p);
}

/* ---------- Rembourser, verser, payer, ou recevoir : en une ou plusieurs fois ---------- */
function openPayDebt(lent) {
  const L = (lent ? openLent() : openDebts()).sort(debtBy); if (!L.length) return toast(lent ? 'Personne ne doit rendre d\'argent à l\'association' : 'L\'association ne doit rien à personne'); if (L.length === 1) return openRepay(L[0].id);
  sheet(lent ? 'Qui rend de l\'argent ?' : 'Qui voulez-vous payer ?', $t`<div class="pick">${L.map(d => debtRow(d, 'openRepay')).join('')}</div>`, '');
}
const bestAcc = n => ['caisse', 'mobile', 'banque'].find(a => balanceAt(undefined, a) >= n && !(a === 'banque' && signState().stop)) || 'caisse';
const payTx = (d, o) => Object.assign({ member: d.member || '', debt: d.id }, isLent(d) ? { type: 'in', cat: LENT_IN, label: `Remboursement — ${d.label}`, from: d.who || undefined } : { type: 'out', payee: d.who || '' }, d.kind === 'emprunt' ? { cat: LOAN_OUT, label: `Remboursement — ${d.label}` } : d.kind === 'aide' ? { cat: 'Aide de solidarité', aide: d.aide, label: d.label } : d.kind === 'payer' ? { cat: d.cat || 'Autre dépense', label: d.label, ...linkOf(d) } : {}, o);
// Ce que la personne doit elle-même (cotisations, activités) peut être gardé sur la somme que l'association lui verse
const duesOf = d => { const m = !isLent(d) && !d.who && mById(d.member); return m && memberActive(m, today()) ? obligations(m).total : 0; };
function duesTx(m, max, date) {
  const L = [];
  for (const i of obligations(m).items) { const a = Math.min(max, i.amount); if (a <= 0) break; max -= a;
    L.push(dueTx({ Cotisation: 'c', Mensuelle: 'r' }[i.kind] || 'k', i.id, m, a, date)); }
  return L;
}
let RPD = ''; // dette du formulaire de remboursement ouvert
function openRepay(id) {
  const d = dById(id), rest = d ? debtRest(d) : 0; if (!rest) return toast('C\'est déjà réglé'); SHORT = null; RPD = id;
  const K = DEBT[d.kind], P = isLent(d), acc = P ? 'caisse' : bestAcc(rest), dues = duesOf(d);
  sheet(K.h, $t`<div class="prev"><div class="mv"><div><b>${esc(debtWho(d))}</b><span class="small muted">${esc(debtWhat(d))}</span></div><span class="num">${ar(rest)}</span></div></div>
    ${amountField('y_amt', rest, P ? 'Montant reçu (Ar)' : 'Montant versé (Ar)')}
    <div class="chips" style="margin:-5px 0 14px"><button type="button" onclick="repaySet(${rest})">Tout : ${ar(rest)}</button><button type="button" onclick="repaySet(${Math.round(rest / 2)})">La moitié</button></div>
    ${modeChips(ACC_MODE[acc])}<div class="f2">${accountSelect(acc, 'f_acc', P ? 'Entre dans la caisse' : 'Payé depuis')}<div class="field"><label for="y_date">Date</label><input class="input" type="date" id="y_date" value="${today()}"></div></div>
    ${dues ? $t`<label class="check" style="margin-bottom:12px"><input type="checkbox" id="y_keep" onchange="repayDraw()"><span>Garder ce que cette personne doit elle-même : ${ar(dues)} (cotisations et activités en retard)</span></label>` : ''}
    <details class="fold"><summary>${d.kind === 'emprunt' ? 'Remerciement ou note' : P ? 'Intérêt ou note' : 'Note'}</summary>${d.kind === 'emprunt' ? amountField('y_plus', 0, 'Remerciement ou intérêt en plus (Ar)', 'Facultatif : une dépense à part, en plus de la somme prêtée') : P ? amountField('y_plus', 0, 'Intérêt ou remerciement en plus (Ar)', 'Facultatif : une recette à part, en plus de la somme prêtée') : ''}<div class="field"><label for="y_note">Justificatif / note</label><input class="input" id="y_note" placeholder="N° de facture, référence MVola, n° de bordereau…"></div></details>
    <div class="prev" id="y_prev"></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveRepay('${id}')">${ic('receipt')} ${K.go}</button>`, 'stick');
  ['y_amt', 'y_plus'].forEach(x => $('#' + x) && $('#' + x).addEventListener('amount', repayDraw)); onMode(repayDraw); repayDraw();
}
function repaySet(n) { const e = $('#y_amt'); e.value = num(n); fmtAmt(e); sheetDirty = true; }
const repayGet = d => { const amt = parseAmt(v('y_amt')), plus = parseAmt(v('y_plus') || ''), keep = $('#y_keep') && $('#y_keep').checked ? Math.min(amt, duesOf(d)) : 0; return { amt, plus, keep, net: amt + plus - keep }; };
function repayDraw() {
  const d = dById(RPD), box = $('#y_prev'); if (!box || !d) return; const { amt, keep, plus, net } = repayGet(d), P = isLent(d), a = v('f_acc'), lack = P ? 0 : net - balanceAt(undefined, a);
  box.innerHTML = amt > debtRest(d) ? $t`<div class="small bad">Il ne reste que ${ar(debtRest(d))}.</div>` : $t`<div class="l">Effet</div>${keep || plus ? $t`<div class="mv"><div><b>${P ? 'À recevoir de la personne' : 'À remettre à la personne'}</b><span class="small muted">${[ar(amt), plus && $t`+ ${ar(plus)} en plus`, keep && $t`− ${ar(keep)} gardés pour ses retards`].filter(Boolean).join(' ')}</span></div><span class="num">${ar(net)}</span></div>` : ''}${net ? accLine(a, P ? net : -net) : ''}${oweLine(-amt, P)}
    ${lack > 0 ? $t`<div class="alert ko" style="margin:8px 0 0">Il manque ${ar(lack)} dans cette caisse. Continuez : l'application propose des solutions.</div>` : ''}`;
}
function saveRepay(id) {
  const d = dById(id); if (!$('#y_amt') || !d) return; const { amt, plus, keep, net } = repayGet(d), rest = debtRest(d), P = isLent(d), date = v('y_date') || today();
  if (!amt) return toast('Saisissez un montant'); if (amt > rest) return toast($t`Il ne reste que ${ar(rest)}`);
  const t = payTx(d, { amount: amt, date, account: v('f_acc'), mode: chipVal('f_mode'), note: [v('y_note').trim(), d.kind === 'aide' && d.note, keep && `Dont ${ar(keep)} gardés pour ses cotisations et activités`].filter(Boolean).join(' · ') });
  const more = [...plus ? [Object.assign({ amount: plus, date, member: d.member || '', note: '' }, P ? { type: 'in', cat: 'Autre recette', from: d.who || undefined, label: `Intérêt ou remerciement — ${d.label}` } : { type: 'out', cat: 'Autre dépense', payee: d.who || '', label: `Remerciement ou intérêt — ${d.label}` })] : [], ...keep ? duesTx(mById(d.member), keep, date) : []];
  const o = { net, more, msg: amt === rest ? (P ? 'Prêt entièrement rendu' : 'Dette entièrement réglée') : $t`Enregistré : il reste ${ar(rest - amt)}` };
  if (P) { SHORT = Object.assign(o, { t }); payDone(); } else payOut(t, o);
}
// Juste après un retrait à la banque : c'est le moment de payer ce qui est dû
const debtHint = t => t.type === 'tr' && t.account === 'banque' && t.date >= dayAdd(today(), -3) && openDebts().length ? $t`<div class="alert wa" style="margin-top:0">L'association doit ${ar(owedTotal())}. <button type="button" class="link" onclick="openPayDebt()">Payer maintenant</button></div>` : '';

/* ---------- Modifier, ne plus devoir, supprimer ---------- */
function openDebtEdit(id) {
  const d = dById(id), K = DEBT[d.kind], L = txOf('debt', id), made = L.some(t => debtMade(d, t));
  sheet('Modifier', $t`${d.kind === 'aide' ? '' : personField('e_who', K.who, d)}
    ${made ? $t`<div class="alert wa">Le montant et la date se changent dans la pièce : touchez-la dans la liste « Opérations » de la fiche.</div>` : amountField('e_amt', d.amount)}
    ${d.kind === 'aide' ? '' : $t`<div class="field"><label for="e_lab">Pour quoi</label><input class="input" id="e_lab" value="${esc($x(d.label))}"></div>`}${d.kind === 'aide' || isLent(d) ? '' : actField('e_col', d)}
    <div class="f2">${made ? '' : $t`<div class="field"><label for="e_date">Depuis le</label><input class="input" type="date" id="e_date" value="${d.date}"></div>`}${dueInput('e_due', d.due, K.due)}</div>
    <div class="field"><label for="e_note">Note</label><input class="input" id="e_note" value="${esc($x(d.note || ''))}"></div>`,
    $t`${L.length ? '' : $t`<button class="btn danger" style="margin-right:auto" onclick="delDebt('${id}')">${ic('trash')} Supprimer</button>`}<button class="btn sec" onclick="openDebt('${id}')">Annuler</button><button class="btn pri" onclick="saveDebtEdit('${id}')">Enregistrer</button>`);
}
function saveDebtEdit(id) {
  const d = dById(id); if (!d || !$('#e_note')) return; const p = $('#e_who') ? personGet('e_who') : {}, amount = $('#e_amt') ? parseAmt(v('e_amt')) : d.amount || 0, label = $('#e_lab') ? vt('e_lab', d.label) : d.label, date = v('e_date') || d.date, due = v('e_due') || '', was = d.label;
  if (!p) return toast('Indiquez la personne'); if ($('#e_amt') && !amount) return toast('Saisissez un montant'); if (!label) return toast('Indiquez à quoi sert cet argent'); if (dueBad(due, date)) return;
  if (debtTotal(d) - (d.amount || 0) + amount < debtPaid(d)) return toast($t`Déjà payé : ${ar(debtPaid(d))}. Le montant ne peut pas être plus petit.`);
  if (p.who && d.who) delete p.member; // fournisseur payé pour quelqu'un de la famille : on garde ce lien
  Object.assign(d, p, { amount, label, date, due, note: vt('e_note', d.note) }, $('#e_col') ? actGet('e_col') : {});
  // Les pièces déjà faites suivent : même personne, même libellé, même activité
  for (const t of txOf('debt', id)) {
    t.member = d.member || ''; if (t.type === 'in') t.from = d.who || undefined; else t.payee = d.who || ''; if (d.kind === 'payer') Object.assign(t, { ...linkOf(d) });
    if (t.label.endsWith(was)) t.label = t.label.slice(0, t.label.length - was.length) + label;
  }
  save(); render(); openDebt(id); toast('Enregistré');
}
function delDebt(id) {
  const d = dById(id); if (!d || txOf('debt', id).length) return toast('Des opérations y sont liées : supprimez-les d\'abord'); if (!confirm($t`Supprimer « ${debtWho(d)} : ${ar(debtTotal(d))} » ? Vous pourrez encore annuler juste après.`)) return;
  withUndo('Fiche supprimée', () => { S.debts = S.debts.filter(x => x.id !== id); });
}
function openClose(id) {
  const d = dById(id), n = ar(debtRest(d)), w = $t`<b>${esc(debtWho(d))}</b>`;
  sheet(isLent(d) ? 'Ne plus réclamer' : 'Ne plus devoir', $t`<p style="margin-bottom:12px">${isLent(d) ? $t`L'association ne demande plus à ${w} de rendre ${n} ? Cette somme devient une aide.` : d.kind === 'emprunt' ? $t`${w} ne demande plus à être remboursé de ${n} ? Cette somme devient un don à l'association.` : $t`L'association n'a plus à payer ${n} à ${w} ?`}</p>
    <div class="field"><label for="k_note">Pourquoi ? (facultatif)</label><input class="input" id="k_note" placeholder="Ex : décision du bureau"></div><p class="small muted">Aucune caisse ne change. La fiche reste visible, et vous pouvez la rouvrir.</p>`,
    $t`<button class="btn sec" onclick="openDebt('${id}')">Annuler</button><button class="btn pri" onclick="closeDebt('${id}')">Confirmer</button>`);
}
function closeDebt(id) { const d = dById(id); if (!d || !$('#k_note')) return; d.closed = { date: today(), amount: debtRest(d), note: v('k_note').trim() }; save(); render(); openDebt(id); toast('Enregistré'); }
function reopenDebt(id) { delete dById(id).closed; save(); render(); openDebt(id); toast('Fiche rouverte'); }
// Pièce liée à une dette : le montant, la caisse, la date et la note se changent ici ; la personne et l'objet viennent de la fiche
function openDebtTx(id) {
  const t = S.tx.find(x => x.id === id), d = dById(t.debt); SHORT = null;
  sheet($t`Modifier l'opération ${t.ref}`, $t`<div class="prev"><div class="mv"><div><b>${esc(debtWho(d))}</b><span class="small muted">${$x(t.cat)} · ${esc($x(debtWhat(d)))}</span></div><button type="button" class="link" onclick="openDebt('${d.id}')">Voir la fiche</button></div></div>
    ${amountField('z_amt', t.amount)}${t.direct ? $t`<div class="alert wa">Somme avancée directement : la dépense liée change avec elle, et aucune caisse ne bouge.</div>` : modeChips(t.mode) + accountSelect(t.account, 'f_acc', t.type === 'in' ? 'Entre dans la caisse' : 'Sort de la caisse')}
    <div class="field"><label for="z_date">Date</label><input class="input" type="date" id="z_date" value="${t.date}"></div><div class="field"><label for="z_note">Justificatif / note</label><input class="input" id="z_note" value="${esc($x(t.note || ''))}"></div>`,
    $t`<button class="btn danger" style="margin-right:auto" onclick="delTx('${id}')">${ic('trash')} Supprimer</button><button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveDebtTx('${id}')">Enregistrer</button>`);
}
// La somme de départ ne peut pas devenir plus petite que ce qui est déjà rendu, ni un versement plus grand que ce qui reste
function debtFits(d, t, amt) {
  const q = debtMade(d, t), tot = debtTotal(d) + (q ? amt - t.amount : 0), paid = debtPaid(d) + (q ? 0 : amt - t.amount); if (paid <= tot || (q ? amt >= t.amount : amt <= t.amount)) return true;
  toast(q ? $t`Déjà payé : ${ar(debtPaid(d))}. Le montant ne peut pas être plus petit.` : $t`Il ne reste que ${ar(Math.max(0, debtTotal(d) - debtPaid(d) + t.amount))}`); return false;
}
function debtTxSet(d, t, o) { // l'opération, la dépense avancée qui va avec, et la date de la fiche
  if (t.direct) txOf('link', t.id).forEach(x => Object.assign(x, { amount: o.amount, date: o.date })); if (debtMade(d, t)) d.date = o.date; Object.assign(t, o);
}
function saveDebtTx(id) {
  const t = S.tx.find(x => x.id === id), d = t && dById(t.debt), amt = parseAmt(v('z_amt')); if (!d || !$('#z_amt')) return; if (!amt) return toast('Saisissez un montant'); if (!debtFits(d, t, amt)) return;
  const o = { amount: amt, date: v('z_date') || t.date, note: vt('z_note', t.note) }; if (!t.direct) Object.assign(o, { account: v('f_acc'), mode: chipVal('f_mode') });
  const low = t.direct ? [] : [...new Set([t.account, o.account])].map(a => [a, balanceAt(undefined, a) - accEffect(t, a) + accEffect(Object.assign({}, t, o), a)]).filter(([a, b]) => b < 0 && b < balanceAt(undefined, a));
  if (low.length && !confirm($t`Après cette opération, ${low.map(([a, b]) => $t`${accName(a)} serait à ${ar(b)}`).join($x(' et '))}. Enregistrer quand même ?`)) return;
  debtTxSet(d, t, o); save(); render(); openDebt(d.id); toast('Opération modifiée');
}
// Avant de supprimer une pièce : une chaîne = refus expliqué ; vrai = la fiche de la dette part avec elle
function debtLoses(t) {
  const d = t.debt && dById(t.debt); if (!d || !debtMade(d, t)) return false;
  return debtTotal(d) - t.amount < debtPaid(d) ? 'Des versements sont déjà notés pour cette somme : supprimez-les d\'abord' : debtTotal(d) === t.amount;
}

/* ---------- Rapport ---------- */
// Consultation sans code : le montant et la nature, jamais le nom de la personne
const debtName = d => isVisitor() ? (!d.who && isMember(mById(d.member) || {}) ? 'Un membre' : 'Une personne') : debtOff(d);
const txPerson = t => { const d = t.debt && dById(t.debt); return d ? debtName(d) : isVisitor() ? '—' : t.from || payeeOf(t) || '—'; };
const debtRows = (L, at) => L.slice().sort(debtBy).map(d => ({ d, tot: debtTotal(d, at), paid: debtPaid(d, at), rest: debtRest(d, at), late: debtLate(d, at) }));
const debtBlock = R => htbl(['Personne', 'Nature', 'Pour quoi', 'Date prévue', 'Montant·', 'Déjà payé·', 'Reste·'], R.map(({ d, tot, paid, rest, late }) => [$t`<b>${esc(debtName(d))}</b>`, DEBT[d.kind].l, esc(debtWhat(d)), d.due ? $t`<span class="${late ? 'late' : ''}">${fdate(d.due)}</span>` : '—', ar(tot), paid ? ar(paid) : '—', $t`<b class="${late ? 'late' : ''}">${ar(rest)}</b>`]), ['Total', '', '', '', ar(sum(R, x => x.tot)), ar(sum(R, x => x.paid)), ar(sum(R, x => x.rest))]);
const debtXl = (title, R) => [H([title, 'Nature', 'Pour quoi', 'Depuis le', 'Date prévue', 'Montant', 'Déjà payé', 'Reste']), ...R.map(({ d, tot, paid, rest }) => [debtName(d), DEBT[d.kind].l, debtWhat(d), XD(d.date), d.due ? XD(d.due) : '', XM(tot), XM(paid), XMB(rest)]), [XB('Total'), '', '', '', '', XMB(sum(R, x => x.tot)), XMB(sum(R, x => x.paid)), XMB(sum(R, x => x.rest))]];
const DEBT_COLS = [28, 16, 40, 13, 13, 15, 15, 15];
// Emprunts et prêts d'une liste d'opérations : ils changent les caisses, pas le résultat
const loanMoves = L => [['+ Argent emprunté', LOAN_IN, 1], ['− Emprunts remboursés', LOAN_OUT, -1], ['− Argent prêté', LENT_OUT, -1], ['+ Prêts rendus', LENT_IN, 1]].map(([l, c, s]) => ({ l, n: sum(L.filter(t => t.cat === c)), s })).filter(x => x.n);
const debtLines = R => R.map(({ d, rest, late }) => $t`${late ? '🔴' : '•'} ${debtName(d)} : ${ar(rest)} — ${debtWhat(d)}${d.due ? $t` (avant le ${fdate(d.due)})` : ''}`).join('\n');
// Partie « Dettes et prêts » du rapport de transparence
function debtPart(at) {
  const O = debtRows(openDebts(at), at), P = debtRows(openLent(at), at); if (!O.length && !P.length) return null;
  const due = sum(O, x => x.rest), lent = sum(P, x => x.rest), cash = balanceAt(at);
  return {
    html: (O.length ? $t`<p><b>Ce que l'association doit</b></p>${debtBlock(O)}<p style="font-size:calc(12px*var(--fs));color:#666;margin:6px 0 0">Il y a ${ar(cash)} en caisse et l'association doit ${ar(due)} : il lui reste vraiment ${ar(cash - due)}.</p>` : '') + (P.length ? $t`<p style="margin-top:10px"><b>Ce qu'on doit rendre à l'association</b></p>${debtBlock(P)}` : ''),
    rows: [...(O.length ? debtXl('L\'association doit à', O) : []), ...(O.length && P.length ? [[]] : []), ...(P.length ? debtXl('Doit rendre à l\'association', P) : [])],
    text: (due ? $t`\n\n⚖️ *L'association doit : ${ar(due)}*\n${debtLines(O)}` : '') + (lent ? $t`\n\n🤲 *Argent prêté, à récupérer : ${ar(lent)}*\n${debtLines(P)}` : '')
  };
}
Rep.dettes = p => {
  const at = p.asOf, O = debtRows(openDebts(at), at), P = debtRows(openLent(at), at), cash = balanceAt(at), due = sum(O, x => x.rest), lent = sum(P, x => x.rest), left = cash - due, late = R => sum(R.filter(x => x.late), x => x.rest);
  const mv = S.tx.filter(t => isLoan(t) && inPeriod(t, p)).sort((a, b) => newest(b, a)), I = sum(mv.filter(t => t.type === 'in')), D = sum(mv.filter(t => t.type === 'out'));
  const done = S.debts.filter(d => d.date <= at && !debtRest(d, at) && debtEnd(d) >= p.from && debtEnd(d) <= at).sort((a, b) => cmp(debtEnd(a), debtEnd(b))), how = d => DEBT[d.kind][d.closed ? 'off' : 'ok'];
  const body = kpis([['Argent en caisse', ar(cash)], ['L\'association doit', ar(due), due ? 'late' : ''], ['Reste vraiment', ar(left), left < 0 ? 'late' : 'good'], ['Prêté, à récupérer', ar(lent)]]) +
    $t`<h4>Ce que l'association doit</h4>${debtBlock(O)}${late(O) ? $t`<p class="late" style="margin-top:6px">En retard : ${ar(late(O))}</p>` : ''}
    <h4>Ce qu'on doit rendre à l'association</h4>${debtBlock(P)}${late(P) ? $t`<p class="late" style="margin-top:6px">En retard : ${ar(late(P))}</p>` : ''}
    <h4>Emprunts, prêts et remboursements de la période</h4>${htbl(['Date', 'N° pièce', 'Personne', 'Nature', 'Objet', 'Entré·', 'Sorti·'], mv.map(t => [fdate(t.date), esc(t.ref), esc(txPerson(t)), t.cat, esc(t.label), t.type === 'in' ? ar(t.amount) : '', t.type === 'out' ? ar(t.amount) : '']), ['Total', '', '', '', '', ar(I), ar(D)])}
    ${done.length ? $t`<h4>Réglés pendant la période</h4>${htbl(['Date', 'Personne', 'Nature', 'Pour quoi', 'Montant·', 'Comment'], done.map(d => [fdate(debtEnd(d)), esc(debtName(d)), DEBT[d.kind].l, esc(debtWhat(d)), ar(debtTotal(d)), how(d)]))}` : ''}
    <div class="stmt">Au ${fdateL(at)} : ${ar(cash)} en caisse − ${ar(due)} à payer = <b>${ar(left)}</b> qui restent vraiment à l'association. L'argent emprunté n'est pas une recette, l'argent prêté n'est pas une dépense : ils sont toujours comptés à part.</div>`;
  const sheets = [{ name: 'Dettes et prêts', cols: DEBT_COLS, rows: [...xhead($t`Dettes et prêts au ${fdate(at)}`), H(['Indicateur', 'Montant']), ['Argent en caisse', XM(cash)], ['L\'association doit', XM(due)], [XB('Reste vraiment'), XMB(left)], ['Prêté, à récupérer', XM(lent)], [], ...debtXl('L\'association doit à', O), [], ...debtXl('Doit rendre à l\'association', P)] },
    { name: 'Mouvements', cols: [12, 14, 28, 24, 42, 15, 15], rows: [...xhead('Emprunts, prêts et remboursements', p), H(['Date', 'N° pièce', 'Personne', 'Nature', 'Objet', 'Entré', 'Sorti']), ...mv.map(t => [XD(t.date), t.ref, txPerson(t), t.cat, t.label, t.type === 'in' ? XM(t.amount) : '', t.type === 'out' ? XM(t.amount) : '']), [XB('Total'), '', '', '', '', XMB(I), XMB(D)]] }];
  const text = $t`⚖️ *${S.settings.name} — Dettes et prêts au ${fdate(at)}*\nEn caisse : ${ar(cash)}\nL'association doit : *${ar(due)}*\nReste vraiment : *${ar(left)}*` + (O.length ? '\n' + debtLines(O) : '') + (P.length ? $t`\n\n🤲 *Argent prêté, à récupérer : ${ar(lent)}*` + '\n' + debtLines(P) : '');
  return { title: 'Dettes et prêts', sub: $t`Situation au ${fdate(at)}`, body, sheets, text, sign: true };
};
