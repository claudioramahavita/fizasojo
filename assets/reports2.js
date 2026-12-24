/* ===== Rapports (suite) : journal, aides, activité, relevé de membre, annuaire + page Rapports ===== */
'use strict';
Rep.journal = p => {
  const acc = RP.account, start = balanceAt(dayBefore(p.from), acc || undefined);
  const list = S.tx.filter(t => inPeriod(t, p) && (!acc || ((t.account === acc || t.to === acc) && !t.direct))).sort((a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref));
  let bal = start, tin = 0, tout = 0;
  const lines = list.map(t => {
    let i = 0, o = 0;
    if (t.type === 'tr') { if (acc === t.to) i = t.amount; else if (acc === t.account) o = t.amount; } else if (t.type === 'in') i = t.amount; else o = t.amount;
    bal += i - o; tin += i; tout += o;
    const m = mById(t.member), n = t.payee || t.from || (m ? callName(m) : '');
    const sens = t.type === 'tr' ? (acc ? $t`${i ? 'Entrée' : 'Sortie'} (mouvement)` : 'Mouvement') : t.type === 'in' ? 'Entrée' : 'Sortie';
    return { t, i, o, bal, sens, lib: $x(t.label) + (n && !t.label.includes(n) ? $t` — ${n}` : '') + (t.type === 'tr' ? $t` (${accName(t.account)} → ${accName(t.to)}${acc ? '' : $t` : ${ar(t.amount)}, total inchangé`})` : '') };
  });
  const trs = list.filter(t => t.type === 'tr'), accLbl = acc ? accName(acc) : 'Toutes les caisses';
  const sc = l => $t`<span style="font-weight:600;color:${l.i ? '#1d7a4f' : l.o ? '#b4372b' : '#555'}">${l.sens}</span>`;
  const check = { banque: ' À comparer avec le relevé de la banque.', caisse: ' À comparer avec les espèces réellement comptées.', mobile: ' À comparer avec le solde affiché sur le téléphone Mobile Money.' }[acc] || '';
  const body = kpis([[$t`Solde au ${fdate(p.from)}`, ar(start)], ['Entrées', ar(tin), 'good'], ['Sorties', ar(tout)], [$t`Solde au ${fdate(p.to)}`, ar(bal)]]) +
    $t`<h4>${esc(accLbl)}</h4>${htbl(['N° pièce', 'Date', 'Sens', 'Libellé', 'Entrée·', 'Sortie·', 'Solde·'],
      [['', fdate(dayBefore(p.from)), '', $t`<i>Solde reporté</i>`, '', '', ar(start)], ...lines.map(l => [$t`<span style="font-family:monospace">${esc(l.t.ref)}</span>`, fdate(l.t.date), sc(l), $t`${esc(l.lib)}${l.t.mode ? $t` <span style="color:#777">· ${esc(l.t.mode)}</span>` : ''}`, l.i ? ar(l.i) : '', l.o ? ar(l.o) : '', ar(l.bal)])],
      ['Totaux', '', '', $t`${lines.length} opérations`, ar(tin), ar(tout), ar(bal)])}
    <div class="stmt">Solde au ${fdateL(p.to)} : <b>${ar(bal)}</b> (${arLettres(bal)}).${check}${!acc && trs.length ? $t` Les ${trs.length} mouvement(s) entre caisses (${ar(sum(trs))}) ne changent pas le total : chacun est une sortie pour une caisse et une entrée pour l'autre.` : ''}</div>`;
  const rows = [...xhead($t`Journal — ${accLbl}`, p), H(['N° pièce', 'Date', 'Sens', 'Libellé', 'Nature', 'Membre (surnom)', 'Autre personne', 'Mode', 'Caisse', 'Entrée', 'Sortie', 'Solde']),
    ['', XD(dayBefore(p.from)), '', 'Solde reporté', '', '', '', '', '', '', '', XM(start)],
    ...lines.map(l => { const m = mById(l.t.member); return [l.t.ref, XD(l.t.date), l.sens, l.t.label, l.t.cat, m ? callName(m) : '', l.t.payee || l.t.from || '', l.t.mode || '', l.t.type === 'tr' ? txFlow(l.t) : accName(l.t.account), l.i ? XM(l.i) : '', l.o ? XM(l.o) : '', XM(l.bal)]; }),
    [XB('Totaux'), '', '', '', '', '', '', '', '', XMB(tin), XMB(tout), XMB(bal)]];
  const text = $t`📒 *${S.settings.name} — ${accLbl}*\nPériode ${p.label}\nSolde de départ : ${ar(start)}\n⬆️ Entrées : ${ar(tin)}\n⬇️ Sorties : ${ar(tout)}${!acc && trs.length ? $t`\n⇄ Mouvements entre caisses : ${ar(sum(trs))} (total inchangé)` : ''}\n*Solde final : ${ar(bal)}*\n(${lines.length} opérations)`;
  return { title: 'Journal des opérations', sub: $t`${esc(accLbl)} · période ${p.label}`, body, sheets: [{ name: 'Journal', cols: [13, 11, 18, 42, 22, 20, 22, 14, 30, 14, 14, 15], rows }], text, sign: true };
};
Rep.aides = p => {
  const list = S.tx.filter(t => t.cat === 'Aide de solidarité' && inPeriod(t, p)).sort((a, b) => a.date.localeCompare(b.date)), T = sum(list);
  const lbl = t => (S.settings.aides.find(a => a.id === t.aide) || {}).label || t.label;
  const by = Object.entries(list.reduce((o, t) => { (o[lbl(t)] ||= []).push(t); return o; }, {}));
  const body = kpis([['Aides versées', list.length], ['Montant total', ar(T)], ['Bénéficiaires', new Set(list.map(t => t.member)).size], ['Fonds restants', ar(balanceAt(p.to))]]) +
    $t`<h4>Par type d'événement</h4>${htbl(['Événement', 'Nombre·', 'Montant·'], by.map(([k, a]) => [esc(k), a.length, ar(sum(a))]), ['Total', list.length, ar(T)])}
    <h4>Détail</h4>${htbl(['Date', 'Bénéficiaire', 'Événement', 'Précision', 'Montant·'], list.map(t => [fdate(t.date), esc(offName(mById(t.member))), esc(lbl(t)), esc(t.note || ''), ar(t.amount)]), ['Total', '', '', '', ar(T)])}`;
  const rows = [...xhead('Aides de solidarité', p), H(['Date', 'Bénéficiaire', 'Surnom', 'Événement', 'Précision', 'Montant']), ...list.map(t => { const m = mById(t.member); return [XD(t.date), m ? m.name : '', m && m.nick || '', lbl(t), t.note || '', XM(t.amount)]; }), [XB('Total'), '', '', '', '', XMB(T)]];
  const text = $t`🤝 *${S.settings.name} — Aides de solidarité*\nPériode ${p.label}\n${list.length} aides pour *${ar(T)}*\n\n${by.map(([k, a]) => $t`• ${k} : ${a.length} (${ar(sum(a))})`).join('\n')}`;
  return { title: 'Aides de solidarité', sub: $t`Période ${p.label}`, body, sheets: [{ name: 'Aides', cols: [11, 24, 18, 28, 36, 15], rows }], text, sign: true };
};

Rep.collecte = () => {
  const c = cById(RP.collecte) || S.collectes[0];
  if (!c) return { title: 'Bilan d\'une activité', sub: '', body: $t`<p>Aucune activité enregistrée.</p>`, sheets: [], text: '' };
  const st = collecteStatus(c), rows0 = st.members.map(m => ({ m, paid: contribPaid(c, m.id) })).sort((a, b) => callName(a.m).localeCompare(callName(b.m)));
  const dep = txOf('collecte', c.id).filter(t => t.type === 'out'), D = sum(dep);
  const body = kpis([['Contribution par membre', ar(c.amount)], ['Attendu', ar(st.expected)], ['Reçu', ar(st.received), 'good'], ['Reste à recevoir', ar(Math.max(0, st.expected - st.received)), 'late']]) +
    $t`<p style="margin-top:10px">${esc(c.note || '')} Échéance : <b>${fdate(c.date)}</b>.</p>
    <h4>Contributions des membres</h4>${htbl(['Membre', 'Versé·', 'Reste·', 'Statut'], rows0.map(({ m, paid }) => [$t`<b>${esc(callName(m))}</b>${m.nick ? $t` <span style="color:#666">(${esc(m.name)})</span>` : ''}`, ar(paid), paid >= c.amount ? '—' : $t`<span class="late">${ar(c.amount - paid)}</span>`, paid >= c.amount ? 'Réglé' : paid ? $t`<span class="late">Partiel</span>` : $t`<span class="late">Non payé</span>`]), ['Total', ar(sum(rows0, r => r.paid)), ar(sum(rows0, r => Math.max(0, c.amount - r.paid))), $t`${st.payers}/${st.members.length} réglés`])}
    <h4>Sorties pour l'activité</h4>${htbl(['Date', 'Libellé', 'Montant·'], dep.map(t => [fdate(t.date), esc(t.label), ar(t.amount)]), ['Total dépensé', '', ar(D)])}
    <div class="stmt">Solde de l'activité (reçu − dépensé) : <b>${arS(st.received - D)}</b>.</div>`;
  const rows = [...xhead($t`Bilan — ${c.title}`), H(['Membre (surnom)', 'Nom officiel', 'Versé', 'Reste', 'Statut']), ...rows0.map(({ m, paid }) => [callName(m), m.name, XM(paid), XM(Math.max(0, c.amount - paid)), paid >= c.amount ? 'Réglé' : paid ? 'Partiel' : 'Non payé']),
    [XB('Total'), '', XMB(sum(rows0, r => r.paid)), XMB(sum(rows0, r => Math.max(0, c.amount - r.paid))), ''], [], H(['Sorties pour l\'activité', 'Date', 'Montant']), ...dep.map(t => [t.label, XD(t.date), XM(t.amount)]), [XB('Total dépensé'), '', XMB(D)]];
  return { title: 'Bilan d\'activité', sub: esc(c.title), body, sheets: [{ name: 'Activité', cols: [30, 26, 15, 15, 12], rows }], text: collecteText(c.id), sign: true };
};

Rep.releve = p => {
  const m = mById(RP.member) || members()[0];
  if (!m) return { title: 'Relevé de membre', sub: '', body: $t`<p>Aucun membre.</p>`, sheets: [], text: '' };
  const ob = obligations(m, p.asOf), pays = txOf('member', m.id).filter(t => t.type === 'in' && !isLoan(t) && inPeriod(t, p)).sort((a, b) => a.date.localeCompare(b.date)), aides = aidesOf(m.id).filter(t => inPeriod(t, p));
  const DR = debtRows(S.debts.filter(d => d.member === m.id && !d.who && d.date <= p.asOf && (debtRest(d, p.asOf) || debtEnd(d) >= p.from)), p.asOf), left = k => sum(DR.filter(x => isLent(x.d) === k), x => x.rest);
  const body = $t`<table style="margin-bottom:6px"><tbody><tr><td style="width:180px">Nom officiel</td><td><b>${esc(m.name)}</b></td></tr>${m.nick ? $t`<tr><td>Surnom</td><td>${esc(m.nick)}</td></tr>` : ''}<tr><td>Foyer · rôle</td><td>${esc(m.foyer || '—')} · ${esc(m.role)}</td></tr><tr><td>Inscription</td><td>${fdateL(m.joined)} · formule ${m.exempt ? 'exonérée' : m.plan === 'annuel' ? 'annuelle' : 'mensuelle'}</td></tr><tr><td>Cotisations payées jusqu'à</td><td>${m.exempt ? '—' : ob.cotis.paidUntil ? cap(ymLabel(ob.cotis.paidUntil, true)) : 'Rien payé'}</td></tr>${paidBefore(m) ? $t`<tr><td>Repris du cahier</td><td>Cotisations déjà payées jusqu'à ${ymLabel(m.paidTo, true)}, avant l'application</td></tr>` : ''}</tbody></table>` +
    kpis([['Versé sur la période', ar(sum(pays)), 'good'], [$t`Reste dû au ${fdate(p.asOf)}`, ar(ob.total), ob.total ? 'late' : ''], ['Aides reçues sur la période', ar(sum(aides))], ['Statut', ob.total ? 'Pas à jour' : 'À jour', ob.total ? 'late' : 'good']]) +
    $t`<h4>Obligations non remplies au ${fdate(p.asOf)}</h4>${htbl(['Nature', 'Détail', 'Montant·'], ob.items.map(i => [i.kind, esc(i.label), $t`<span class="late">${ar(i.amount)}</span>`]), ['Total dû', '', ar(ob.total)])}
    <h4>Paiements de la période</h4>${htbl(['N° reçu', 'Date', 'Objet', 'Mode', 'Montant·'], pays.map(t => [$t`<span style="font-family:monospace">${t.ref}</span>`, fdate(t.date), esc(t.label), esc(t.mode || ''), ar(t.amount)]), ['Total', '', '', '', ar(sum(pays))])}
    ${aides.length ? $t`<h4>Aides reçues</h4>${htbl(['Date', 'Événement', 'Montant·'], aides.map(t => [fdate(t.date), esc((S.settings.aides.find(a => a.id === t.aide) || {}).label || t.label), ar(t.amount)]), ['Total', '', ar(sum(aides))])}` : ''}
    ${DR.length ? $t`<h4>Prêts et dettes avec l'association</h4>${htbl(['Nature', 'Pour quoi', 'Date prévue', 'Montant·', 'Déjà payé·', 'Reste·'], DR.map(({ d, tot, paid, rest, late }) => [DEBT[d.kind].l, esc(debtWhat(d)), d.due ? fdate(d.due) : '—', ar(tot), paid ? ar(paid) : '—', $t`<b class="${late ? 'late' : ''}">${ar(rest)}</b>`]))}${left(false) ? $t`<p style="margin-top:6px">L'association lui doit : <b>${ar(left(false))}</b></p>` : ''}${left(true) ? $t`<p style="margin-top:6px">Doit rendre à l'association : <b>${ar(left(true))}</b></p>` : ''}` : ''}`;
  const rows = [...xhead($t`Relevé de ${offName(m)}`, p), H(['N° reçu', 'Date', 'Objet', 'Mode', 'Montant']), ...pays.map(t => [t.ref, XD(t.date), t.label, t.mode || '', XM(t.amount)]), [XB('Total versé'), '', '', '', XMB(sum(pays))], [], H(['Obligations non remplies', '', '', '', 'Montant']), ...ob.items.map(i => [i.label, '', '', '', XM(i.amount)]), [XB('Total dû'), '', '', '', XMB(ob.total)], ...(DR.length ? [[], H(['Prêts et dettes avec l\'association', 'Date prévue', 'Pour quoi', '', 'Reste']), ...DR.map(({ d, rest }) => [DEBT[d.kind].l, d.due ? XD(d.due) : '', debtWhat(d), '', XM(rest)])] : [])];
  const text = $t`Bonjour ${callName(m)},\nvoici votre relevé *${S.settings.name}* (${p.label}) :\n• Versé : ${ar(sum(pays))}\n${ob.total ? $t`• Reste à régler : *${ar(ob.total)}*\n${ob.items.map(i => $t`   – ${i.label} : ${ar(i.amount)}`).join('\n')}` : '• Vous êtes à jour, merci !'}${m.exempt ? '' : $t`\n• Cotisations payées jusqu'à : ${ob.cotis.paidUntil ? ymLabel(ob.cotis.paidUntil, true) : '—'}`}` + (left(false) ? $t`\n• L'association vous doit : ${ar(left(false))}` : '') + (left(true) ? $t`\n• Prêt à rendre à l'association : ${ar(left(true))}` : '');
  return { title: 'Relevé de membre', sub: $t`${esc(offName(m))} · période ${p.label}`, body, sheets: [{ name: 'Relevé', cols: [14, 11, 44, 16, 15], rows }], text, phone: m.phone, sign: true };
};

Rep.annuaire = p => {
  const list = members().slice().sort((a, b) => (a.foyer || 'zz').localeCompare(b.foyer || 'zz') || callName(a).localeCompare(callName(b)));
  const sit = m => !memberActive(m, p.asOf) ? 'Sorti' : m.exempt ? 'Exonéré' : obligations(m, p.asOf).total ? 'Impayés' : 'À jour';
  const body = htbl(['Surnom', 'Nom officiel', 'Foyer', 'Rôle', 'Téléphone', 'Inscription', 'Formule', 'Situation'], list.map(m => [$t`<b>${esc(m.nick || '—')}</b>`, esc(m.name), esc(m.foyer || ''), esc(m.role), esc(m.phone || ''), fdate(m.joined), m.exempt ? 'Exonéré' : m.plan === 'annuel' ? 'Annuelle' : 'Mensuelle', sit(m) === 'Impayés' ? $t`<span class="late">Impayés</span>` : sit(m)]));
  const rows = [...xhead('Liste des membres'), H(['Surnom', 'Nom officiel', 'Foyer', 'Rôle', 'Téléphone', 'Inscription', 'Formule', 'Situation']), ...list.map(m => [m.nick || '', m.name, m.foyer || '', m.role, m.phone || '', XD(m.joined), m.exempt ? 'Exonéré' : m.plan === 'annuel' ? 'Annuelle' : 'Mensuelle', sit(m)])];
  return { title: 'Liste des membres', sub: $t`${list.length} membres`, body, sheets: [{ name: 'Membres', cols: [20, 24, 16, 16, 16, 12, 11, 11], rows }], text: $t`👥 *${S.settings.name}* — ${list.length} membres\n` + list.map(m => $t`• ${optName(m)}${m.phone ? ' · ' + m.phone : ''}`).join('\n') };
};

/* ---------- Page Rapports ---------- */
let lastReport = null;
function buildReport() { const p = period(); const r = Rep[RP.type](p); r.p = p; lastReport = r; return r; }
const reportDoc = r => r.bare ? `<div class="doc">${r.body}</div>` : $t`<div class="doc">${docHead(r.title, r.sub)}${r.body}${r.sign ? docSign() : ''}<div class="foot">${esc(S.settings.name)} · document généré le ${fdate(today())}</div></div>`;
Pages.rapports = () => {
  const r = buildReport(), noPeriod = ['collecte', 'annuaire', 'annuel', 'previsions', 'cartes'].includes(RP.type);
  const extra = RP.type === 'journal' ? $t`<select class="select" onchange="RP.account=this.value;render()">${opt('', 'Tous les comptes')}${accounts().map(a => opt(a.id, a.name, RP.account === a.id)).join('')}</select>`
    : RP.type === 'releve' ? $t`<select class="select" onchange="RP.member=this.value;render()">${memberOptions(RP.member || (members()[0] || {}).id, members())}</select>`
    : RP.type === 'collecte' ? $t`<select class="select" onchange="RP.collecte=this.value;render()">${S.collectes.map(c => opt(c.id, c.title, RP.collecte === c.id)).join('')}</select>`
    : RP.type === 'mensuelles' ? $t`<select class="select" onchange="RP.recur=this.value;render()">${(S.recurring || []).map(r => opt(r.id, r.title, RP.recur === r.id)).join('')}</select>`
    : RP.type === 'annuel' ? $t`<select class="select" onchange="window.agy=+this.value;render()">${agYears().map(y => opt(y, $t`Année ${y}`, y === agY())).join('')}</select><button class="btn sec" onclick="openDeck()">${ic('play')} Présenter à l'écran</button>`
    : RP.type === 'cartes' ? cardTools()
    : RP.type === 'impayes' ? $t`<label class="check"><input type="checkbox" ${RP.foyer ? 'checked' : ''} onchange="RP.foyer=this.checked;render()"> Regrouper par foyer</label>` : '';
  return head('Rapports', 'Documents prêts à imprimer, à envoyer sur WhatsApp ou à ouvrir dans Excel', $t`<button class="btn sec" onclick="openBulletin()">${ic('send')} Bulletin pour la famille</button>`) + $t`
  <div class="actions-row mob"><button class="btn sec" onclick="openBulletin()">${ic('send')} Bulletin pour la famille</button></div>
  <div class="grid g4" style="margin-bottom:16px">${REPORTS.map(([k, l, d, i]) => $t`<button class="card" style="text-align:left;cursor:pointer;padding:14px;${RP.type === k ? 'border-color:var(--gold);box-shadow:0 0 0 3px rgba(200,160,74,.18)' : ''}" onclick="RP.type='${k}';render()"><div style="display:flex;gap:10px;align-items:center">${ic(i)}<b style="font-size:calc(13.5px*var(--fs))">${l}</b></div><div class="small muted" style="margin-top:4px">${d}</div></button>`).join('')}</div>
  <div class="filters">${noPeriod ? '' : $t`<select class="select" onchange="RP.preset=this.value;render()">${PRESETS.map(([k, l]) => opt(k, l, RP.preset === k)).join('')}</select>
    ${RP.preset === 'perso' ? $t`<input class="input" type="date" value="${r.p.from}" onchange="RP.from=this.value;render()"><input class="input" type="date" value="${r.p.to}" onchange="RP.to=this.value;render()">` : $t`<span class="muted small">${r.p.label}</span>`}`}${extra}
    <div class="actions-row" style="margin-left:auto">${r.text ? $t`<button class="btn sec" onclick="shareReport()">${ic('msg')} WhatsApp</button>` : ''}<button class="btn sec" onclick="excelReport()">${ic('xls')} Excel</button><button class="btn pri" onclick="printHtml(reportDoc(lastReport))">${ic('print')} Imprimer / PDF</button></div></div>
  ${['synthese', 'transparence', 'controle'].includes(RP.type) ? shutCard() : ''}<div class="paper">${reportDoc(r)}</div>`;
};
function excelReport() { const r = lastReport; if (!r.sheets.length) return toast('Rien à exporter'); download(`${slug($x(r.title))}-${today()}.xlsx`, XL.blob(r.sheets)); toast('Fichier Excel téléchargé'); }
function shareReport() { const r = lastReport; if (!r.text) return toast('Rien à partager'); shareText(r.text + `\n\n_${S.settings.name} · ${fdate(today())}_`, r.title, RP.type === 'releve' ? r.phone : ''); }
