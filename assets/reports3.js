/* ===== Rapports : transparence (à partager avec toute la famille) et activités mensuelles ===== */
'use strict';
const trFees = t => txOf('link', t.id).reduce((a, x) => a + x.amount, 0);
// Montant attendu d'une activité mensuelle sur une période
function recExpectedIn(r, p) {
  return sum(recMembers(r), m => {
    let a = recStart(r, m), e = recEnd(r, m) || ymOf(p.asOf);
    if (a < ymOf(p.from)) a = ymOf(p.from); if (e > ymOf(p.asOf)) e = ymOf(p.asOf);
    return rateSum(r, a, Math.max(0, ymDiff(a, e) + 1));
  });
}
Rep.transparence = p => {
  const byD = (a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref);
  const inP = S.tx.filter(t => inPeriod(t, p)), rec = inP.filter(t => t.type === 'in' && !t.opening && !isLoan(t)), dep = inP.filter(t => t.type === 'out' && !isLoan(t)).sort(byD), trs = inP.filter(t => t.type === 'tr').sort(byD);
  const R = sum(rec), D = sum(dep), debut = balanceAt(dayBefore(p.from)) + sum(inP.filter(isOpening)), fin = balanceAt(p.to), lm = loanMoves(inP), dp = debtPart(p.asOf);
  const act = members().filter(m => memberActive(m, p.asOf)).sort((a, b) => callName(a).localeCompare(callName(b)));
  const obs = act.map(m => ({ m, ob: obligations(m, p.asOf) }));
  const part = (ob, k) => sum(partOf(ob, k)), upd = obs.filter(x => !x.ob.total).length, dues = sum(obs, x => x.ob.total);
  const lbl = t => t.cat === 'Aide de solidarité' ? (S.settings.aides.find(a => a.id === t.aide) || {}).label || t.label : t.label;
  const benef = t => payeeOf(t) || '—', nameIn = t => { const n = t.payee || (t.member ? callName(mById(t.member)) : ''); return n && !lbl(t).includes(n) ? ' — ' + $x(n) : ''; };
  const recs = (S.recurring || []).filter(r => r.start <= ymOf(p.to) && (!r.end || r.end >= ymOf(p.from)));
  const cols = S.collectes.filter(c => (c.date >= p.from && c.date <= p.to) || inP.some(t => t.collecte === c.id));
  const acts = [...recs.map(r => ({ t: r.title, k: 'Mensuelle', exp: recExpectedIn(r, p), got: sum(rec.filter(x => x.recur === r.id)), spent: sum(dep.filter(x => x.recur === r.id)) })),
    ...cols.map(c => { const st = collecteStatus(c); return { t: c.title, k: 'Collecte', exp: st.expected, got: st.received, spent: sum(txOf('collecte', c.id).filter(x => x.type === 'out')) }; })];
  // Qui a payé, qui n'a pas encore payé : cotisations, chaque activité mensuelle, chaque collecte
  const byName = (a, b) => callName(a.m).localeCompare(callName(b.m));
  const who = [
    { t: 'Cotisation', d: $t`${ar(S.settings.fee)} par mois`, list: act.filter(m => !m.exempt).map(m => ({ m, due: cotisStatus(m, p.asOf).arrears })) },
    ...recs.map(r => ({ t: r.title, d: $t`${ar(r.amount)} par mois`, list: recMembers(r).filter(m => memberActive(m, p.asOf) && recStart(r, m) <= ymOf(p.asOf)).map(m => ({ m, due: recStatus(r, m, p.asOf).arrears })) })),
    ...cols.map(c => ({ t: c.title, d: $t`${ar(c.amount)} par membre · échéance ${fdate(c.date)}`, list: collecteMembers(c).map(m => ({ m, due: Math.max(0, c.amount - contribPaid(c, m.id, p.asOf)) })) }))
  ].map(w => Object.assign(w, { ok: w.list.filter(x => !x.due).sort(byName), ko: w.list.filter(x => x.due).sort((a, b) => b.due - a.due || byName(a, b)) }));
  const goals = p.to >= today() ? openGoals() : []; // l'avancement est celui d'aujourd'hui
  const ok = n => n ? $t`<span class="late">${ar(n)}</span>` : '✓', mono = s => $t`<span style="font-family:monospace">${esc(s)}</span>`;
  const body = $t`<p style="margin-bottom:12px">Ce rapport montre d'où vient l'argent de la famille, où il va, où il se trouve, et qui a payé ou non. Il est fait pour être partagé avec tous.</p>` +
    kpis([[$t`Solde au ${fdate(p.to)}`, ar(fin)], ['Entrées de la période', ar(R), 'good'], ['Sorties de la période', ar(D)], ['Membres à jour', `${upd} / ${obs.length}`]]) +
    $t`<h4>1. Où est l'argent</h4>${htbl(['Caisse', $t`Solde au ${fdate(p.to)}·`], accounts().map(a => [esc(a.name), ar(balanceAt(p.to, a.id))]), ['Total', ar(fin)])}${countLine(p.to) ? $t`<p class="small" style="margin-top:6px">Argent compté : ${esc(countLine(p.to))}</p>` : ''}
    <h4>2. Entrées : d'où vient l'argent</h4>${htbl(['Nature', 'Opérations·', 'Montant·'], catTotals(rec).map(([c, o]) => [esc(c), o.n, ar(o.a)]), ['Total des entrées', rec.length, ar(R)])}
    <h4>3. Sorties : où va l'argent</h4>${htbl(['Nature', 'Opérations·', 'Montant·'], catTotals(dep).map(([c, o]) => [esc(c), o.n, ar(o.a)]), ['Total des sorties', dep.length, ar(D)])}
    <h4>4. Détail de chaque sortie</h4>${htbl(['Date', 'Pièce', 'Nature', 'Payé à', 'Objet', 'Montant·'], dep.map(t => [fdate(t.date), mono(t.ref), esc(t.cat), esc(benef(t)), esc(lbl(t)), ar(t.amount)]), ['Total', '', '', '', $t`${dep.length} sortie(s)`, ar(D)])}
    <h4>5. Mouvements entre caisses</h4>${trs.length ? htbl(['Date', 'Pièce', 'Sort de', 'Entre dans', 'Montant·', 'Frais liés·'], trs.map(t => [fdate(t.date), mono(t.ref), esc(accName(t.account)), esc(accName(t.to)), ar(t.amount), trFees(t) ? ar(trFees(t)) : '—']), ['Total déplacé', '', '', '', ar(sum(trs)), ar(trs.reduce((a, t) => a + trFees(t), 0))]) : ''}
    <p style="font-size:calc(12px*var(--fs));color:#666;margin:6px 0 0">${trs.length ? '' : 'Aucun mouvement sur la période. '}Un mouvement déplace l'argent d'une caisse à l'autre (retrait Mobile Money en espèces, dépôt des espèces à la banque…) : ce n'est ni une entrée ni une sortie, le total ne change pas. Les frais liés (retrait, déplacement, parking…) sont des sorties : ils sont comptés dans la partie 3.</p>
    <h4>6. Activités de la famille</h4>${htbl(['Activité', 'Type', 'Attendu·', 'Reçu·', 'Dépensé·'], acts.map(a => [esc(a.t), a.k, ar(a.exp), ar(a.got), a.spent ? ar(a.spent) : '—']), ['Total', '', ar(sum(acts, a => a.exp)), ar(sum(acts, a => a.got)), ar(sum(acts, a => a.spent))])}${goals.length ? $t`<p style="margin:12px 0 6px"><b>Projets : ce qui est prévu, ce qui est déjà réuni</b></p>${goalTable(goals)}` : ''}
    <h4>7. Qui a payé, qui n'a pas encore payé</h4>${htbl(['Obligation', 'À jour', 'Pas encore payé'], who.map(w => [$t`<b>${esc(w.t)}</b><br><span style="color:#666">${w.d}</span>`, w.ok.length ? $t`<b>${w.ok.length}</b> : ${w.ok.map(x => esc(callName(x.m))).join(', ')}` : '—', w.ko.length ? $t`<span class="late"><b>${w.ko.length}</b> : ${w.ko.map(x => $t`${esc(callName(x.m))} (${ar(x.due)})`).join(', ')}</span>` : 'Tout le monde a payé ✓']))}
    <h4>8. Situation de chaque membre au ${fdate(p.asOf)}</h4>${htbl(['Membre', 'Cotisations', 'Activités mensuelles', 'Collectes', 'Total dû·'], obs.map(({ m, ob }) => [$t`<b>${esc(callName(m))}</b>${m.nick ? $t` <span style="color:#666">(${esc(m.name)})</span>` : ''}`, ok(part(ob, 'Cotisation')), ok(part(ob, 'Mensuelle')), ok(part(ob, 'Activité')), ob.total ? $t`<span class="late">${ar(ob.total)}</span>` : 'À jour']), ['Total', ar(sum(obs, x => part(x.ob, 'Cotisation'))), ar(sum(obs, x => part(x.ob, 'Mensuelle'))), ar(sum(obs, x => part(x.ob, 'Activité'))), ar(dues)])}
    ${dp || lm.length ? $t`<h4>9. Dettes et prêts au ${fdate(p.asOf)}</h4>${dp ? dp.html : ''}${lm.length ? $t`<p style="margin-top:10px"><b>Pendant la période</b></p>${htbl(['Emprunts et prêts', 'Montant·'], lm.map(x => [x.l, ar(x.n)]))}` : ''}<p style="font-size:calc(12px*var(--fs));color:#666;margin:6px 0 0">L'argent emprunté ou prêté change les caisses, mais ce n'est ni une recette ni une dépense : il n'est pas compté dans les parties 2 et 3.</p>` : ''}
    <div class="stmt">Solde au ${fdate(p.from)} : ${ar(debut)} + entrées ${ar(R)} − sorties ${ar(D)}${lm.map(x => ` ${$x(x.l)} ${ar(x.n)}`).join('')} = <b>${ar(fin)}</b> au ${fdate(p.to)} (${arLettres(fin)}). Chaque opération a sa pièce numérotée : reçu pour une entrée, bon de sortie pour une sortie, pièce de mouvement entre caisses.</div>`;
  const sheets = [
    { name: 'Synthèse', cols: [40, 14, 18], rows: [...xhead('Rapport de transparence', p), H(['Caisse', '', $t`Solde au ${fdate(p.to)}`]), ...accounts().map(a => [a.name, '', XM(balanceAt(p.to, a.id))]), [XB('Total'), '', XMB(fin)], [],
      H(['Entrées par nature', 'Opérations', 'Montant']), ...catTotals(rec).map(([c, o]) => [c, o.n, XM(o.a)]), [XB('Total des entrées'), rec.length, XMB(R)], [],
      H(['Sorties par nature', 'Opérations', 'Montant']), ...catTotals(dep).map(([c, o]) => [c, o.n, XM(o.a)]), [XB('Total des sorties'), dep.length, XMB(D)]] },
    { name: 'Sorties', cols: [12, 13, 26, 30, 40, 15], rows: [...xhead('Détail des sorties', p), H(['Date', 'Pièce', 'Nature', 'Payé à', 'Objet', 'Montant']), ...dep.map(t => [XD(t.date), t.ref, t.cat, benef(t), lbl(t), XM(t.amount)]), [XB('Total'), '', '', '', '', XMB(D)]] },
    { name: 'Mouvements', cols: [12, 13, 24, 24, 15, 13], rows: [...xhead('Mouvements entre caisses', p), H(['Date', 'Pièce', 'Sort de', 'Entre dans', 'Montant', 'Frais liés']), ...trs.map(t => [XD(t.date), t.ref, accName(t.account), accName(t.to), XM(t.amount), XM(trFees(t))]), [XB('Total déplacé'), '', '', '', XMB(sum(trs)), XMB(trs.reduce((a, t) => a + trFees(t), 0))]] },
    { name: 'Qui a payé', cols: [34, 22, 26, 17, 15], rows: [...xhead($t`Qui a payé, qui n'a pas encore payé au ${fdate(p.asOf)}`), H(['Obligation', 'Membre (surnom)', 'Nom officiel', 'Situation', 'Reste dû']), ...who.flatMap(w => [...w.ko, ...w.ok].map(x => [w.t, callName(x.m), x.m.name, x.due ? 'Pas encore payé' : 'À jour', XM(x.due)]))] },
    { name: 'Membres', cols: [22, 24, 15, 18, 15, 15], rows: [...xhead($t`Situation des membres au ${fdate(p.asOf)}`), H(['Membre (surnom)', 'Nom officiel', 'Cotisations dues', 'Activités mensuelles dues', 'Collectes dues', 'Total dû']), ...obs.map(({ m, ob }) => [callName(m), m.name, XM(part(ob, 'Cotisation')), XM(part(ob, 'Mensuelle')), XM(part(ob, 'Activité')), XMB(ob.total)]), [XB('Total'), '', XMB(sum(obs, x => part(x.ob, 'Cotisation'))), XMB(sum(obs, x => part(x.ob, 'Mensuelle'))), XMB(sum(obs, x => part(x.ob, 'Activité'))), XMB(dues)]] },
    { name: 'Activités', cols: [34, 12, 15, 15, 15], rows: [...xhead('Activités', p), H(['Activité', 'Type', 'Attendu', 'Reçu', 'Dépensé']), ...acts.map(a => [a.t, a.k, XM(a.exp), XM(a.got), XM(a.spent)]), ...(goals.length ? [[], H(['Projet', 'Pour quand', 'Prévu', 'Réuni', 'Dépensé']), ...goals.map(g => { const st = gState(g); return [inDemo(g.title), g.date ? XD(g.date) : '', XM(g.amount), XM(st.reach), XM(st.spent)]; })] : [])] },
    ...(dp || lm.length ? [{ name: 'Dettes et prêts', cols: DEBT_COLS, rows: [...xhead($t`Dettes et prêts au ${fdate(p.asOf)}`), ...(dp ? [...dp.rows, []] : []), ...(lm.length ? [H(['Emprunts et prêts de la période', 'Montant']), ...lm.map(x => [x.l, XM(x.n)])] : [])] }] : [])];
  const few = (arr, f, max = 15) => arr.slice(0, max).map(f).join('\n') + (arr.length > max ? $t`\n   … et ${arr.length - max} autre(s) : voir le rapport complet` : '');
  const text = $t`🤝 *${S.settings.name} — Rapport de transparence*\nPériode ${p.label}\n\n💰 *Où est l'argent : ${ar(fin)}*\n${accounts().map(a => $t`   • ${a.name} : ${ar(balanceAt(p.to, a.id))}`).join('\n')}\n\n⬆️ *Entrées : ${ar(R)}*\n${catTotals(rec).map(([c, o]) => $t`   • ${c} : ${ar(o.a)}`).join('\n')}\n\n⬇️ *Sorties : ${ar(D)}*\n${few(dep, t => $t`   • ${fdate(t.date).slice(0, 5)} ${lbl(t)}${nameIn(t)} : ${ar(t.amount)}`)}` +
    (trs.length ? $t`\n\n⇄ *Mouvements entre caisses* (le total ne change pas)\n${few(trs, t => $t`   • ${fdate(t.date).slice(0, 5)} ${accName(t.account)} → ${accName(t.to)} : ${ar(t.amount)}`)}` : '') +
    $t`\n\n✅ *Qui a payé ?*\n${who.map(w => $t`• ${w.t} : ${w.ok.length}/${w.list.length} à jour${w.ko.length ? $t` — pas encore payé : ${w.ko.map(x => $t`${callName(x.m)} (${ar(x.due)})`).join(', ')}` : ' ✓'}`).join('\n')}\n\n👥 ${upd}/${obs.length} membres à jour de tout${dues ? $t` · reste à encaisser : ${ar(dues)}` : ''}` + (dp ? dp.text : '');
  return { title: 'Rapport de transparence', sub: $t`Période ${p.label}`, body, sheets, text, sign: true };
};

Rep.mensuelles = p => {
  const r = rById(RP.recur) || (S.recurring || [])[0];
  if (!r) return { title: 'Activités mensuelles', sub: '', body: $t`<p>Aucune activité mensuelle enregistrée.</p>`, sheets: [], text: '' };
  RP.recur = r.id;
  let months = []; for (let ym = ymOf(p.from); ym <= ymOf(p.to); ym = ymAdd(ym, 1)) months.push(ym);
  months = months.slice(-12);
  const lab = { paid: '✓', partial: '½', late: '✗', todo: '·', na: '' };
  const data = recMembers(r).filter(m => recStart(r, m) <= ymOf(p.to)).sort((a, b) => callName(a).localeCompare(callName(b)))
    .map(m => { const st = recStatus(r, m, p.asOf); return { m, st, cells: months.map(ym => recCell(r, m, ym, st)), paidP: sum(txOf('member', m.id).filter(t => t.recur === r.id && inPeriod(t, p))) }; });
  const got = sum(data, x => x.paidP), late = sum(data, x => x.st.arrears), mlab = ym => dloc(toDate(ym + '-01'), { month: 'short' }).replace('.', '');
  const body = kpis([['Participation mensuelle', ar(r.amount)], ['Membres concernés', data.length], ['Encaissé sur la période', ar(got), 'good'], ['Retard cumulé', ar(late), late ? 'late' : '']]) +
    $t`<h4>${esc(r.title)} — qui a payé chaque mois</h4>${htbl(['Membre', ...months.map(mlab), 'Versé·', 'Retard·'], data.map(x => [$t`<b>${esc(callName(x.m))}</b>`, ...x.cells.map(k => k === 'late' ? '<span class="late">✗</span>' : lab[k]), ar(x.paidP), x.st.arrears ? $t`<span class="late">${ar(x.st.arrears)}</span>` : '—']), ['Total', ...months.map(() => ''), ar(got), ar(late)])}
    <div class="stmt">✓ payé · ½ paiement partiel · ✗ non payé · « · » à venir. ${esc(r.note || '')}</div>`;
  const rows = [...xhead(r.title, p), H(['Membre (surnom)', 'Nom officiel', ...months.map(ym => ymLabel(ym)), 'Versé sur la période', 'Retard']), ...data.map(x => [callName(x.m), x.m.name, ...x.cells.map(k => lab[k]), XM(x.paidP), XM(x.st.arrears)]), [XB('Total'), '', ...months.map(() => ''), XMB(got), XMB(late)]];
  return { title: 'Activité mensuelle', sub: $t`${esc(r.title)} · période ${p.label}`, body, sheets: [{ name: 'Activité mensuelle', cols: [22, 24, ...months.map(() => 9), 16, 14], rows }], text: recText(r.id), sign: true };
};
