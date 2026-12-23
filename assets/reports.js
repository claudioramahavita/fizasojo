/* ===== Rapports : page, périodes, exports (PDF, Excel, WhatsApp) + rapport financier, impayés, cotisations ===== */
'use strict';
const REPORTS = [
  ['transparence', 'Rapport de transparence', 'À partager avec toute la famille', 'users'],
  ['synthese', 'Rapport financier', 'Entrées, sorties et soldes', 'coins'],
  ['impayes', 'Impayés par membre', 'Cotisations et activités non réglées', 'alert'],
  ['mensuelles', 'Activités mensuelles', 'Qui a payé, mois par mois', 'repeat'],
  ['cotisations', 'État des cotisations', 'Dû, versé, payé jusqu\'à', 'users'],
  ['journal', 'Journal / relevé de compte', 'Opérations et solde progressif', 'list'],
  ['aides', 'Aides versées', 'Solidarité par événement', 'heart'],
  ['dettes', 'Dettes et prêts', 'Ce que l\'association doit, ce qu\'on lui doit', 'scale'],
  ['collecte', 'Bilan d\'une activité', 'Qui a payé, ce qui a été dépensé', 'flag'],
  ['releve', 'Relevé d\'un membre', 'Paiements, dettes, aides reçues', 'file'],
  ['annuaire', 'Liste des membres', 'Surnoms, foyers, téléphones', 'users']
];
const PRESETS = [['mois', 'Ce mois'], ['mois-1', 'Mois dernier'], ['trim', 'Ce trimestre'], ['annee', 'Cette année'], ['annee-1', 'Année dernière'], ['tout', 'Depuis le début'], ['perso', 'Personnalisée']];
const RP = window.RP = { type: 'synthese', preset: 'annee', from: '', to: '', member: '', account: '', collecte: '', recur: '', foyer: false };
function openReport(type, arg) { RP.type = type; if (type === 'releve' && arg) RP.member = arg; if (type === 'collecte' && arg) RP.collecte = arg; if (type === 'mensuelles' && arg) RP.recur = arg; go('rapports'); }
const dayBefore = iso => { const d = toDate(iso); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const minD = (a, b) => a < b ? a : b;
function period() {
  const t = today(), y = +t.slice(0, 4), ym = ymOf(t);
  let from, to;
  switch (RP.preset) {
    case 'mois': from = ym + '-01'; to = monthEnd(ym); break;
    case 'mois-1': { const p = ymAdd(ym, -1); from = p + '-01'; to = monthEnd(p); break; }
    case 'trim': { const q = Math.floor((+ym.slice(5) - 1) / 3) * 3 + 1; from = `${y}-${pad(q)}-01`; to = monthEnd(`${y}-${pad(q + 2)}`); break; }
    case 'annee-1': from = `${y - 1}-01-01`; to = `${y - 1}-12-31`; break;
    case 'tout': from = S.tx.reduce((m, x) => x.date < m ? x.date : m, t); to = t; break;
    case 'perso': from = RP.from || `${y}-01-01`; to = RP.to || t; break;
    default: from = `${y}-01-01`; to = `${y}-12-31`;
  }
  return { from, to, asOf: minD(to, t), label: $t`du ${fdate(from)} au ${fdate(to)}` };
}

/* ---------- Petits outils de mise en forme ---------- */
const H = a => a.map(v => ({ v, s: 1 })), XM = n => ({ v: Math.round(n), s: 2 }), XMB = n => ({ v: Math.round(n), s: 3 }), XB = s => ({ v: s, s: 6 }), XD = d => ({ d });
const xhead = (title, p) => [[{ v: `${S.settings.name} — ${title}`, s: 4 }], [{ v: $t`${S.settings.demo ? 'EXEMPLE, données fictives · ' : ''}${S.settings.fullName ? S.settings.fullName + ' · ' : ''}${p ? $t`Période ${p.label} · ` : ''}édité le ${fdate(today())}`, s: 7 }], []];
function htbl(heads, rows, foot) {
  return $t`<table><thead><tr>${heads.map(h => $t`<th class="${h.endsWith('·') ? 'n' : ''}">${h.replace(/·$/, '')}</th>`).join('')}</tr></thead><tbody>${rows.map(r => $t`<tr>${r.map((c, i) => $t`<td class="${heads[i].endsWith('·') ? 'n' : ''}">${c}</td>`).join('')}</tr>`).join('') || $t`<tr><td colspan="${heads.length}" style="text-align:center;color:#888">Rien à signaler</td></tr>`}</tbody>${foot ? $t`<tfoot><tr>${foot.map((c, i) => $t`<td class="${heads[i].endsWith('·') ? 'n' : ''}">${c}</td>`).join('')}</tr></tfoot>` : ''}</table>`;
}
const kpis = list => $t`<div class="kpis">${list.map(([l, v, cls]) => $t`<div class="kpi"><span>${l}</span><b class="${cls || ''}">${v}</b></div>`).join('')}</div>`;
const sum = (a, f = x => x.amount) => a.reduce((s, x) => s + f(x), 0);
const catTotals = list => Object.entries(list.reduce((o, t) => { (o[t.cat] ||= { n: 0, a: 0 }); o[t.cat].n++; o[t.cat].a += t.amount; return o; }, {})).sort((a, b) => b[1].a - a[1].a);

/* ---------- Rapport financier ---------- */
const Rep = {};
Rep.synthese = p => {
  const before = S.tx.filter(t => t.date < p.from), inP = S.tx.filter(t => inPeriod(t, p));
  const debut = balanceAt(dayBefore(p.from)) + sum(inP.filter(isOpening));
  const rec = inP.filter(t => t.type === 'in' && !t.opening && !isLoan(t)), dep = inP.filter(t => t.type === 'out' && !isLoan(t)), trs = inP.filter(t => t.type === 'tr');
  const R = sum(rec), D = sum(dep), fin = balanceAt(p.to), res = R - D, lm = loanMoves(inP), owed = owedTotal(p.to), lent = lentTotal(p.to);
  const act = members().filter(m => memberActive(m, p.asOf)), pay = act.filter(m => !m.exempt), upd = pay.filter(m => cotisStatus(m, p.asOf).arrears === 0).length;
  const dues = sum(act.map(m => obligations(m, p.asOf)), o => o.total);
  const rc = catTotals(rec), dc = catTotals(dep);
  const body = kpis([[$t`Solde au ${fdate(p.from)}`, ar(debut)], ['Total des entrées', ar(R), 'good'], ['Total des sorties', ar(D)], [$t`Solde au ${fdate(p.to)}`, ar(fin)]]) +
    $t`<h4>Entrées par nature</h4>${htbl(['Nature', 'Opérations·', 'Montant·', 'Part·'], rc.map(([c, o]) => [esc(c), o.n, ar(o.a), R ? Math.round(o.a / R * 100) + ' %' : '']), ['Total', rec.length, ar(R), '100 %'])}
    <h4>Sorties par nature</h4>${htbl(['Nature', 'Opérations·', 'Montant·', 'Part·'], dc.map(([c, o]) => [esc(c), o.n, ar(o.a), D ? Math.round(o.a / D * 100) + ' %' : '']), ['Total', dep.length, ar(D), '100 %'])}
    <h4>Résultat et trésorerie</h4>${htbl(['', 'Montant·'], [['Solde en début de période', ar(debut)], ['+ Entrées', ar(R)], ['− Sorties', ar(D)], [$t`<b>Résultat de la période (${res >= 0 ? 'excédent' : 'déficit'})</b>`, $t`<b>${arS(res)}</b>`], ...lm.map(x => [x.l, ar(x.n)])], ['Solde en fin de période', ar(fin)])}${lm.length ? $t`<p style="font-size:calc(12px*var(--fs));color:#666;margin:6px 0 12px">L'argent emprunté ou prêté change les caisses, mais ce n'est ni une recette ni une dépense.</p>` : ''}
    ${htbl([$t`Répartition des fonds au ${fdate(p.to)}`, 'Solde·'], accounts().map(a => [esc(a.name), ar(balanceAt(p.to, a.id))]), ['Total', ar(fin)])}
    ${owed || lent ? $t`<h4>Dettes et prêts au ${fdate(p.to)}</h4>${htbl(['', 'Montant·'], [['Argent en caisse', ar(fin)], ['− L\'association doit', ar(owed)], [$t`<b>Reste vraiment</b>`, $t`<b>${ar(fin - owed)}</b>`], ['Prêté, à récupérer', ar(lent)]])}` : ''}
    ${trs.length ? $t`<h4>Mouvements entre caisses</h4>${htbl(['Date', 'N° pièce', 'Mouvement', 'Montant·'], trs.map(t => [fdate(t.date), esc(t.ref), $t`${esc(accName(t.account))} → ${esc(accName(t.to))}`, ar(t.amount)]), ['Total déplacé', '', $t`${trs.length} mouvement(s)`, ar(sum(trs))])}<p style="font-size:calc(12px*var(--fs));color:#666;margin-top:6px">Ces mouvements déplacent l'argent d'une caisse à l'autre : ce ne sont ni des entrées ni des sorties, le total ne change pas.</p>` : ''}
    <h4>Membres et obligations au ${fdate(p.asOf)}</h4>${htbl(['Indicateur', 'Valeur·'], [['Membres actifs', act.length], ['Membres à jour de cotisation', `${upd} / ${pay.length}`], ['Cotisations encaissées sur la période', ar(sum(rec.filter(t => t.cat === 'Cotisation')))], ['Contributions aux activités encaissées', ar(sum(rec.filter(t => t.cat === 'Contribution activité')))], ['Aides de solidarité versées', ar(sum(dep.filter(t => t.cat === 'Aide de solidarité')))], [$t`<span class="late">Reste à encaisser (impayés)</span>`, $t`<span class="late">${ar(dues)}</span>`]])}
    <div class="stmt">Arrêté le présent rapport à un solde de <b>${ar(fin)}</b> (${arLettres(fin)}) au ${fdateL(p.to)}.</div>`;
  const rows = [...xhead('Rapport financier', p), H(['Indicateur', 'Montant']), [$t`Solde au ${fdate(p.from)}`, XM(debut)], ['Total des entrées', XM(R)], ['Total des sorties', XM(D)], [XB('Résultat'), XMB(res)], ...lm.map(x => [x.l, XM(x.n)]), [XB($t`Solde au ${fdate(p.to)}`), XMB(fin)], [], ...(owed || lent ? [['L\'association doit', XM(owed)], [XB('Reste vraiment'), XMB(fin - owed)], ['Prêté, à récupérer', XM(lent)], []] : []),
    H(['Entrées par nature', 'Opérations', 'Montant']), ...rc.map(([c, o]) => [c, o.n, XM(o.a)]), [XB('Total'), XB(String(rec.length)), XMB(R)], [],
    H(['Sorties par nature', 'Opérations', 'Montant']), ...dc.map(([c, o]) => [c, o.n, XM(o.a)]), [XB('Total'), XB(String(dep.length)), XMB(D)], [],
    H(['Caisse', $t`Solde au ${fdate(p.to)}`]), ...accounts().map(a => [a.name, XM(balanceAt(p.to, a.id))]), [XB('Total'), XMB(fin)], [], ...(trs.length ? [H(['Mouvements entre caisses', 'Date', 'Montant']), ...trs.map(t => [$t`${accName(t.account)} → ${accName(t.to)}`, XD(t.date), XM(t.amount)]), []] : []),
    H(['Membres', 'Valeur']), ['Membres actifs', act.length], ['Membres à jour de cotisation', `${upd} / ${pay.length}`], ['Reste à encaisser (impayés)', XM(dues)]];
  const text = $t`📊 *${S.settings.name} — Rapport financier*\nPériode ${p.label}\n\n💰 Solde au ${fdate(p.to)} : *${ar(fin)}*\n${accounts().map(a => $t`   • ${a.name} : ${ar(balanceAt(p.to, a.id))}`).join('\n')}\n⬆️ Entrées : ${ar(R)}\n⬇️ Sorties : ${ar(D)}${sum(dep.filter(t => t.cat === 'Aide de solidarité')) ? $t` (dont aides : ${ar(sum(dep.filter(t => t.cat === 'Aide de solidarité')))})` : ''}${trs.length ? $t`\n⇄ Mouvements entre caisses : ${ar(sum(trs))} (le total ne change pas)` : ''}\n📈 Résultat : ${arS(res)}${owed ? $t`\n⚖️ L'association doit : ${ar(owed)} · reste vraiment : ${ar(fin - owed)}` : ''}${lent ? $t`\n🤲 Prêté, à récupérer : ${ar(lent)}` : ''}\n\n👥 Cotisations à jour : ${upd}/${pay.length} membres\n⚠️ Reste à encaisser : ${ar(dues)}`;
  return { title: 'Rapport financier', sub: $t`Période ${p.label}`, body, sheets: [{ name: 'Rapport financier', cols: [44, 16, 18], rows }], text, sign: true };
};

/* ---------- Impayés par membre (cotisations, activités mensuelles, collectes) ---------- */
const partOf = (ob, k) => ob.items.filter(i => i.kind === k);
Rep.impayes = p => {
  const nAct = members().filter(m => memberActive(m, p.asOf)).length;
  const list = members().filter(m => memberActive(m, p.asOf)).map(m => ({ m, ob: obligations(m, p.asOf) })).filter(x => x.ob.total > 0)
    .sort((a, b) => RP.foyer ? (a.m.foyer || 'zz').localeCompare(b.m.foyer || 'zz') || b.ob.total - a.ob.total : b.ob.total - a.ob.total);
  const s3 = ob => ['Cotisation', 'Mensuelle', 'Activité'].map(k => sum(partOf(ob, k)));
  const tc = sum(list, x => s3(x.ob)[0]), tm = sum(list, x => s3(x.ob)[1]), ta = sum(list, x => s3(x.ob)[2]), tt = tc + tm + ta;
  const det = items => items.map(i => $t`${esc(i.label)} : ${ar(i.amount)}`).join('<br>') || '—';
  const rowsH = []; let cur = null;
  for (const { m, ob } of list) {
    if (RP.foyer && (m.foyer || 'Sans foyer') !== cur) { cur = m.foyer || 'Sans foyer'; const g = list.filter(y => (y.m.foyer || 'Sans foyer') === cur); rowsH.push([$t`<b>${esc(cur)}</b>`, '', '', '', $t`<b>${ar(sum(g, y => y.ob.total))}</b>`]); }
    rowsH.push([$t`<b>${esc(callName(m))}</b>${m.nick ? $t`<br><span style="color:#666">${esc(m.name)}</span>` : ''}${m.phone ? $t`<br><span style="color:#666">${esc(m.phone)}</span>` : ''}`,
      ob.cotis.arrears ? $t`${ar(ob.cotis.arrears)}<br><span style="color:#666">${ob.cotis.monthsLate} mois${ob.cotis.paidUntil ? $t`, payé jusqu'à ${ymLabel(ob.cotis.paidUntil)}` : ''}</span>` : '—',
      det(partOf(ob, 'Mensuelle')), det(partOf(ob, 'Activité')), $t`<b class="late">${ar(ob.total)}</b>`]);
  }
  const body = kpis([['Membres concernés', list.length + ' / ' + nAct], ['Cotisations en retard', ar(tc), 'late'], ['Activités (mensuelles et collectes)', ar(tm + ta), 'late'], ['Total à encaisser', ar(tt), 'late']]) +
    $t`<h4>Détail par membre au ${fdate(p.asOf)}</h4>${htbl(['Membre', 'Cotisations', 'Activités mensuelles', 'Collectes', 'Total dû·'], rowsH, ['Total', ar(tc), ar(tm), ar(ta), ar(tt)])}
    <div class="stmt">${nAct - list.length} membre(s) sur ${nAct} sont à jour de toutes leurs obligations. Cotisation : ${ar(S.settings.fee)} par mois. Les membres exonérés, sortis ou décédés ne figurent pas dans ce rapport.</div>`;
  const rows = [...xhead($t`Impayés par membre au ${fdate(p.asOf)}`), H(['Membre (surnom)', 'Nom officiel', 'Foyer', 'Téléphone', 'Mois de cotisation en retard', 'Cotisations dues', 'Activités mensuelles dues', 'Détail activités mensuelles', 'Collectes dues', 'Détail collectes', 'Total dû']),
    ...list.map(({ m, ob }) => { const s = s3(ob); return [callName(m), m.name, m.foyer || '', m.phone || '', ob.cotis.monthsLate || '', XM(s[0]), XM(s[1]), partOf(ob, 'Mensuelle').map(i => $x(i.label)).join(' ; '), XM(s[2]), partOf(ob, 'Activité').map(i => $x(i.label)).join(' ; '), XMB(ob.total)]; }),
    [XB('Total'), '', '', '', '', XMB(tc), XMB(tm), '', XMB(ta), '', XMB(tt)]];
  const text = $t`⚠️ *${S.settings.name} — Impayés au ${fdate(p.asOf)}*\nTotal à encaisser : *${ar(tt)}* (${list.length} membres sur ${nAct})\n\n${list.map(({ m, ob }) => $t`• *${callName(m)}* : ${ar(ob.total)}\n${ob.items.map(i => $t`   – ${i.label} : ${ar(i.amount)}`).join('\n')}`).join('\n')}\n\nMerci de régulariser auprès du trésorier. Ensemble, nous sommes plus forts !`;
  return { title: 'Impayés par membre', sub: $t`Situation au ${fdate(p.asOf)}`, body, sheets: [{ name: 'Impayés', cols: [22, 24, 16, 15, 12, 15, 15, 34, 15, 34, 15], rows }], text, sign: true };
};

/* ---------- État des cotisations ---------- */
Rep.cotisations = p => {
  const fee = S.settings.fee, list = members().filter(m => m.joined && m.joined <= p.to && (!m.left || m.left >= p.from)).sort((a, b) => callName(a).localeCompare(callName(b)));
  const data = list.map(m => { const st = cotisStatus(m, p.asOf); return { m, st, inP: sum(txOf('member', m.id).filter(t => t.cat === 'Cotisation' && inPeriod(t, p))) }; });
  const statut = ({ m, st }) => m.exempt ? 'Exonéré' : st.arrears ? $t`Retard ${st.monthsLate} mois` : st.advance ? 'En avance' : 'À jour';
  const T = sum(data, x => x.inP), A = sum(data, x => x.st.arrears);
  const body = kpis([['Cotisation mensuelle', ar(fee)], ['Encaissé sur la période', ar(T), 'good'], ['Membres à jour', `${data.filter(x => !x.m.exempt && !x.st.arrears).length} / ${data.filter(x => !x.m.exempt).length}`], ['Retard cumulé', ar(A), 'late']]) +
    $t`<h4>Situation de chaque membre au ${fdate(p.asOf)}</h4>${htbl(['Membre', 'Inscription', 'Formule', 'Versé sur la période·', 'Payé jusqu\'à', 'Retard·', 'Statut'],
      data.map(x => [$t`<b>${esc(callName(x.m))}</b>${x.m.nick ? $t`<br><span style="color:#666">${esc(x.m.name)}</span>` : ''}`, fdate(x.m.joined), x.m.exempt ? 'Exonéré' : x.m.plan === 'annuel' ? 'Annuelle' : 'Mensuelle', ar(x.inP), x.m.exempt ? '—' : x.st.paidUntil ? cap(ymLabel(x.st.paidUntil, true)) : 'Rien payé', x.st.arrears ? $t`<span class="late">${ar(x.st.arrears)}</span>` : '—', x.st.arrears ? $t`<span class="late">${statut(x)}</span>` : statut(x)]),
      ['Total', '', '', ar(T), '', ar(A), ''])}`;
  const rows = [...xhead('État des cotisations', p), H(['Membre (surnom)', 'Nom officiel', 'Inscription', 'Formule', 'Versé sur la période', 'Versé depuis l\'inscription', 'Payé jusqu\'à', 'Retard', 'Statut']),
    ...data.map(x => [callName(x.m), x.m.name, XD(x.m.joined), x.m.exempt ? 'Exonéré' : x.m.plan === 'annuel' ? 'Annuelle' : 'Mensuelle', XM(x.inP), XM(x.st.paid), x.st.paidUntil ? ymLabel(x.st.paidUntil, true) : '', XM(x.st.arrears), statut(x)]),
    [XB('Total'), '', '', '', XMB(T), XMB(sum(data, x => x.st.paid)), '', XMB(A), '']];
  const text = $t`🧾 *${S.settings.name} — Cotisations*\nPériode ${p.label}\nEncaissé : *${ar(T)}*\n\n${data.filter(x => !x.m.exempt).map(x => $t`${x.st.arrears ? '🔴' : '🟢'} ${callName(x.m)} : ${x.st.arrears ? $t`retard ${ar(x.st.arrears)}` : x.st.paidUntil ? $t`payé jusqu'à ${ymLabel(x.st.paidUntil, true)}` : 'à jour'}`).join('\n')}`;
  return { title: 'État des cotisations', sub: $t`Période ${p.label}`, body, sheets: [{ name: 'Cotisations', cols: [24, 24, 12, 11, 16, 18, 16, 14, 14], rows }], text, sign: true };
};
