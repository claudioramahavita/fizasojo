/* ===== Pages : activités & collectes, aides, opérations, agenda, paramètres ===== */
'use strict';

/* ---------- Activités & collectes ---------- */
Pages.collectes = () => {
  const list = S.collectes.slice().sort((a, b) => (a.closed - b.closed) || b.date.localeCompare(a.date));
  return head('Activités', 'Activités mensuelles obligatoires et collectes ponctuelles de la famille', $t`<button class="btn sec" onclick="openRecurring()">${ic('repeat')} Activité mensuelle</button><button class="btn pri" onclick="openCollecte()">${ic('plus')} Collecte ponctuelle</button>`) + recurringSection() + $t`
  <div class="card-h" style="margin:2px 0 12px"><div><h3 style="font-size:16px">Collectes ponctuelles</h3><div class="sub">Une contribution unique pour un événement : fête, famadihana, travaux, mariage…</div></div><button class="btn sec sm" onclick="openCollecte()">${ic('plus')} Collecte</button></div>
  <div class="grid g3 acts">${list.map(c => { const st = collecteStatus(c), late = !c.closed && c.date < today() && st.payers < st.members.length, unpaid = c.closed ? [] : st.members.filter(m => contribPaid(c, m.id) < c.amount);
    const spent = txOf('collecte', c.id).filter(t => t.type === 'out').reduce((s, t) => s + t.amount, 0);
    return $t`<div class="card" style="cursor:pointer" onclick="openCollecteDetail('${c.id}')"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><b style="font-size:15px">${esc(c.title)}</b>${c.closed ? $t`<span class="pill ne">Clôturée</span>` : late ? $t`<span class="pill ko">Échéance passée</span>` : $t`<span class="pill go">En cours</span>`}</div>
      <div class="small muted" style="margin:4px 0 12px">${ar(c.amount)} par membre · échéance ${fdate(c.date)}</div>
      <div class="prog g"><i style="width:${st.rate * 100}%"></i></div>
      <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:13px"><span><b>${st.payers}</b>/${st.members.length} ont payé</span><b class="num">${ar(st.received)} / ${ar(st.expected)}</b></div>
      ${spent ? $t`<div class="small muted" style="margin-top:6px">Dépensé pour l'activité : ${ar(spent)}</div>` : ''}${unpaid.length ? $t`<div class="small" style="margin-top:8px;line-height:1.45"><b class="bad">Pas encore payé :</b> ${unpaid.map(m => esc(callName(m))).join(', ')}</div>` : ''}</div>`; }).join('') || $t`<div class="card" style="grid-column:1/-1"><div class="empty">Aucune activité. Créez-en une pour demander une contribution aux membres (fête, famadihana, travaux, mariage…).</div></div>`}
  </div>`;
};
function openCollecteDetail(id) {
  const c = cById(id), st = collecteStatus(c), rows = st.members.map(m => ({ m, paid: contribPaid(c, m.id) })).sort((a, b) => (a.paid >= c.amount) - (b.paid >= c.amount) || callName(a.m).localeCompare(callName(b.m)));
  const unpaid = rows.filter(r => r.paid < c.amount);
  sheet(esc(c.title), $t`<div class="grid g3" style="gap:10px;margin-bottom:14px">
      <div class="card tile" style="padding:12px"><div class="l">Attendu</div><div class="v" style="font-size:17px">${ar(st.expected)}</div></div>
      <div class="card tile" style="padding:12px"><div class="l">Reçu</div><div class="v good" style="font-size:17px">${ar(st.received)}</div></div>
      <div class="card tile" style="padding:12px"><div class="l">Reste</div><div class="v ${unpaid.length ? 'bad' : ''}" style="font-size:17px">${ar(Math.max(0, st.expected - st.received))}</div></div></div>
    ${c.note ? $t`<p class="muted" style="margin-bottom:10px">${esc(c.note)}</p>` : ''}
    <table class="tbl cards slim"><thead><tr><th>Membre</th><th class="n">Versé</th><th class="n">Reste</th><th class="n"></th></tr></thead><tbody>
    ${rows.map(({ m, paid }) => $t`<tr><td class="main-cell" data-l="">${who(m)}</td><td class="n" data-l="Versé">${ar(paid)}</td><td class="n nowrap s-end" data-l="Reste">${paid >= c.amount ? $t`<span class="pill ok">Réglé</span>` : $t`<b class="bad">${ar(c.amount - paid)}</b>`}</td>
      <td class="n${paid < c.amount ? ' s-end' : ''}" data-l=""><div class="row-act">${paid < c.amount ? $t`<button class="icon-btn s-hide" title="Rappel" onclick="remind('${m.id}')">${ic('msg')}</button><button class="btn gold sm" onclick="openContrib('${c.id}','${m.id}')">Encaisser</button>` : ''}</div></td></tr>`).join('')}</tbody></table>`,
    $t`<button class="btn sec" style="margin-right:auto" onclick="openCollecte('${id}')">${ic('edit')} Modifier</button>${unpaid.length ? $t`<button class="btn sec" onclick="shareText(collecteText('${id}'),'Collecte')">${ic('share')} Partager la liste</button>` : ''}<button class="btn sec" onclick="closeModal();openReport('collecte','${id}')">${ic('file')} Rapport</button>${unpaid.length && !c.closed ? $t`<button class="btn pri" onclick="openGroup('k:${id}')">${ic('users')} Encaisser plusieurs</button>` : ''}`, true);
}
function collecteText(id) {
  const c = cById(id), st = collecteStatus(c), un = st.members.filter(m => contribPaid(c, m.id) < c.amount);
  return $t`*${S.settings.name}* — ${c.title}\nContribution : ${ar(c.amount)} par membre, avant le ${fdate(c.date)}\nDéjà reçu : ${ar(st.received)} sur ${ar(st.expected)} (${st.payers}/${st.members.length} membres)\n\nIl reste à régler :\n${un.map(m => $t`• ${callName(m)} : ${ar(c.amount - contribPaid(c, m.id))}`).join('\n')}\n\nMerci à tous pour votre participation !`;
}

/* ---------- Aides de solidarité ---------- */
Pages.aides = () => {
  const y = today().slice(0, 4), all = S.tx.filter(t => t.cat === 'Aide de solidarité').sort((a, b) => b.date.localeCompare(a.date)), cur = all.filter(t => t.date.startsWith(y));
  const r = S.settings.rules, byType = S.settings.aides.map(a => ({ a, list: cur.filter(t => t.aide === a.id) })).filter(x => x.list.length);
  const prom = openDebts().filter(d => d.kind === 'aide').sort(debtBy);
  return head('Aides de solidarité', 'Être là pour chacun, dans les bons comme dans les mauvais moments', $t`<button class="btn sec" onclick="go('parametres')">${ic('gear')} Modifier le barème</button><button class="btn pri" onclick="openAide()">${ic('heart')} Verser une aide</button>`) + $t`
  <div class="grid g3" style="margin-bottom:16px">
    <div class="card tile"><div class="l">Aides versées en ${y}</div><div class="v">${ar(cur.reduce((s, t) => s + t.amount, 0))}</div><div class="d">${cur.length} aide${cur.length > 1 ? 's' : ''}</div></div>
    <div class="card tile"><div class="l">Fonds disponibles</div><div class="v">${ar(balanceAt(today()))}</div><div class="d">${owedTotal() ? $t`dont ${ar(owedTotal())} déjà dus` : 'toutes caisses confondues'}</div></div>
    <div class="card tile"><div class="l">Règles des statuts</div><div class="d" style="color:var(--ink);line-height:1.6">${r.requireUpToDate ? $t`• Être à jour de ses obligations<br>` : ''}${r.minMonths ? $t`• ${r.minMonths} mois d'ancienneté minimum<br>` : ''}${r.yearCap ? $t`• Plafond : ${ar(r.yearCap)} par an et par membre` : ''}${!r.requireUpToDate && !r.minMonths && !r.yearCap ? 'Aucune condition' : ''}</div></div></div>
  ${prom.length ? $t`<div class="card flat-m" style="margin-bottom:16px"><div class="card-h"><h3>Aides promises, pas encore versées</h3><b class="num">${ar(sum(prom, d => debtRest(d)))}</b></div>${debtTable(prom)}</div>` : ''}
  <div class="grid g21">
    <div class="card"><div class="card-h"><h3>Historique des aides</h3></div>
      ${all.length ? $t`<div class="tbl-wrap"><table class="tbl cards slim"><thead><tr><th>Bénéficiaire</th><th>Événement</th><th>Date</th><th class="n">Montant</th><th></th></tr></thead><tbody>
      ${all.slice(0, window.alim || 40).map(t => { const m = mById(t.member), ev = (S.settings.aides.find(a => a.id === t.aide) || {}).label || t.label; return $t`<tr onclick="tapRow(event)&&showReceipt('${t.id}')"><td class="main-cell" data-l=""><div style="min-width:0">${m ? who(m) : '—'}<div class="small muted s-only">${esc(ev)} · ${fdate(t.date)}</div></div></td><td data-l="Événement">${esc(ev)}${t.note ? $t`<div class="small muted">${esc(t.note)}</div>` : ''}</td><td data-l="Date" class="nowrap">${fdate(t.date)}</td><td class="n nowrap s-end" data-l="Montant"><b>${ar(t.amount)}</b></td><td class="n" data-l=""><button class="icon-btn" title="Modifier" onclick="openTx('out','${t.id}')">${ic('edit')}</button></td></tr>`; }).join('')}
      </tbody></table></div>${all.length > (window.alim || 40) ? $t`<button class="btn sec block" style="margin-top:12px" onclick="window.alim=(window.alim||40)+100;render()">Afficher plus (${all.length - (window.alim || 40)} restantes)</button>` : ''}` : $t`<div class="empty">Aucune aide versée pour l'instant</div>`}</div>
    <div class="card"><div class="card-h"><h3>Barème en vigueur</h3></div>
      ${S.settings.aides.map(a => $t`<div style="display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--line-2)"><span>${esc(a.label)}</span><b class="num nowrap">${a.amount ? ar(a.amount) : 'Montant libre'}</b></div>`).join('')}
      ${byType.length ? $t`<div class="card-h" style="margin:16px 0 6px"><h3>Répartition ${y}</h3></div>${byType.map(({ a, list }) => $t`<div style="display:flex;justify-content:space-between;padding:5px 0"><span>${esc(a.label)} (${list.length})</span><b class="num">${ar(list.reduce((s, t) => s + t.amount, 0))}</b></div>`).join('')}` : ''}</div></div>`;
};

/* ---------- Journal des opérations ---------- */
Pages.operations = () => {
  const F = window.of ||= { q: '', type: '', acc: '', month: '' };
  let list = S.tx.slice().sort(newest);
  if (F.type) list = list.filter(t => F.type === 'pret' ? isLoan(t) : t.type === F.type);
  if (F.acc) list = list.filter(t => (t.account === F.acc || t.to === F.acc) && !t.direct); // une somme avancée ne passe par aucune caisse
  if (F.month) list = list.filter(t => t.date.startsWith(F.month));
  if (F.q.trim()) { const q = flat(F.q.trim()), who = new Map(S.members.map(m => [m.id, m])); list = list.filter(t => findText(t, t => `${t.ref} ${t.label} ${t.cat} ${t.mode} ${$x(t.label)} ${$x(t.cat)} ${$x(t.mode)} ${t.payee || ''} ${t.from || ''} ${t.note || ''} ${t.member && who.has(t.member) ? memberText(who.get(t.member)) : ''} ${t.amount} ${num(t.amount)}`).includes(q)); }
  const A = F.acc, trs = list.filter(t => t.type === 'tr'), trIn = A ? sum(trs.filter(t => t.to === A)) : 0, trOut = A ? sum(trs.filter(t => t.account === A)) : 0;
  const ln = k => sum(list.filter(t => isLoan(t) && t.type === k)), lin = ln('in'), lout = ln('out');
  const tin = sum(list.filter(t => t.type === 'in' && !t.opening)) + trIn, tout = sum(list.filter(t => t.type === 'out')) + trOut, solde = A ? balanceAt(undefined, A) : tin - tout;
  const months = [...new Set(S.tx.map(t => ymOf(t.date)))].sort().reverse();
  const shown = list.slice(0, window.olim || 60);
  return head('Opérations', $t`Toutes les entrées, sorties et mouvements entre caisses`, $t`<button class="btn sec" onclick="openReport('journal')">${ic('file')} Journal imprimable</button><button class="btn sec" onclick="openTx('tr')">${ic('swap')} Mouvement entre caisses</button><button class="btn pri" onclick="openNew()">${ic('plus')} Nouvelle opération</button>`) + $t`
  <div class="filters"><input class="input grow" type="search" placeholder="Rechercher : n° de pièce, libellé, membre, surnom…" value="${esc(F.q)}" oninput="seek(this,v=>{window.of.q=v;window.olim=0})">
    <select class="select" onchange="window.of.type=this.value;render()">${opt('', 'Entrées, sorties et mouvements')}${opt('in', 'Entrées seulement', F.type === 'in')}${opt('out', 'Sorties seulement', F.type === 'out')}${opt('tr', 'Mouvements entre caisses', F.type === 'tr')}${opt('pret', 'Emprunts et prêts', F.type === 'pret')}</select>
    <select class="select" onchange="window.of.acc=this.value;render()">${opt('', 'Toutes les caisses')}${accounts().map(a => opt(a.id, a.name, F.acc === a.id)).join('')}</select>
    <select class="select" onchange="window.of.month=this.value;render()">${opt('', 'Toutes les dates')}${months.map(m => opt(m, cap(ymLabel(m, true)), F.month === m)).join('')}</select></div>
  <div class="grid g4 mini" style="margin-bottom:16px">
    <div class="card tile"><div class="l">${ic('down')} Entrées</div><div class="v good">${ar(tin)}</div><div class="d">${lin ? $t`dont ${ar(lin)} empruntés ou rendus` : A ? $t`dont ${ar(trIn)} venus d'une autre caisse` : 'argent reçu par l\'association'}</div></div>
    <div class="card tile"><div class="l">${ic('up')} Sorties</div><div class="v">${ar(tout)}</div><div class="d">${lout ? $t`dont ${ar(lout)} remboursés ou prêtés` : A ? $t`dont ${ar(trOut)} partis vers une autre caisse` : 'argent sorti de l\'association'}</div></div>
    <div class="card tile"><div class="l">${ic('swap')} Mouvements entre caisses</div><div class="v">${trs.length}</div><div class="d">${ar(sum(trs))} déplacés · total inchangé</div></div>
    <div class="card tile"><div class="l">${A ? 'Solde actuel' : 'Entrées − sorties'}</div><div class="v ${solde < 0 ? 'bad' : ''}">${A ? ar(solde) : arS(solde)}</div><div class="d">${A ? esc(accName(A)) : 'opérations affichées'}</div></div></div>
  <div class="card flat-m">${txTable(shown, false, F.acc)}${list.length > shown.length ? $t`<button class="btn sec block" style="margin-top:12px" onclick="window.olim=(window.olim||60)+100;render()">Afficher plus (${list.length - shown.length} restantes)</button>` : ''}</div>`;
};

/* ---------- Agenda ---------- */
Pages.agenda = () => {
  const t = today(), ev = S.events.slice().sort((a, b) => a.date.localeCompare(b.date)), up = ev.filter(e => e.date >= t), past = ev.filter(e => e.date < t).reverse();
  const item = e => { const d = toDate(e.date); return $t`<div style="display:flex;gap:14px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line-2);cursor:pointer;${e.date < t ? 'opacity:.6' : ''}" onclick="openEvent('${e.id}')"><div style="width:54px;text-align:center;background:var(--gold-soft);border-radius:10px;padding:6px 0;flex:none"><div style="font-size:19px;font-weight:700">${d.getDate()}</div><div style="font-size:11px;text-transform:uppercase;color:#7a5a14">${dloc(d, { month: 'short' })} ${String(d.getFullYear()).slice(2)}</div></div><div style="min-width:0"><b>${esc(e.title)}</b><div class="small muted">${esc([e.place, e.note].filter(Boolean).map($x).join(' · '))}</div></div></div>`; };
  return head('Agenda familial', 'Assemblées, réunions, fêtes et rendez-vous', $t`<button class="btn pri" onclick="openEvent()">${ic('plus')} Nouvel événement</button>`) + debtDates() + $t`
  <div class="grid g2"><div class="card"><div class="card-h"><h3>À venir</h3></div>${up.map(item).join('') || $t`<div class="empty">Rien de prévu</div>`}</div>
  <div class="card"><div class="card-h"><h3>Passés</h3></div>${past.map(item).join('') || $t`<div class="empty">Aucun</div>`}</div></div>
  <button class="btn pri block" style="margin-top:14px" onclick="openEvent()">${ic('plus')} Nouvel événement</button>`;
};

/* ---------- Paramètres & statuts ---------- */
Pages.parametres = () => {
  const s = S.settings, r = s.rules, f = (id, l, val, ph = '') => $t`<div class="field"><label for="${id}">${l}</label><input class="input" id="${id}" value="${esc($x(val))}" placeholder="${ph}"></div>`;
  const used = members().some(m => m.joined && m.joined <= today()); if (used) afterHooks.push(() => rateWire('p_fee', s.fee));
  return head('Paramètres & statuts', 'Adaptez la plateforme aux règles de votre famille', $t`<button class="btn pri" onclick="saveSettings()">${ic('save')} Enregistrer</button>`) + $t`
  <div class="card" style="margin-bottom:16px"><div class="card-h"><div><h3>Langue de l'application</h3><div class="sub">Ce choix vaut pour cet appareil. Les données restent les mêmes : chacun peut utiliser sa langue.</div></div></div>${langChoice()}</div>
  <div class="grid g2">
    <div class="card"><div class="card-h"><h3>Association</h3></div>
      <div class="f2">${f('p_name', 'Nom de l\'association', s.name)}${f('p_siege', 'Siège / ville', s.siege)}</div>
      ${f('p_full', 'Nom complet (affiché sur les documents)', s.fullName)}
      <div class="f2">${f('p_pres', 'Président(e)', s.president)}${f('p_tres', 'Trésorier(e)', s.tresorier)}</div>
      <div class="f2">${f('p_bank', 'Banque', s.bank)}${f('p_acc', 'N° de compte (documents)', s.accountNo, '•••• 4821')}</div>
      <div class="ds" style="margin:-6px 0 12px"><span>Mandataires du compte</span><span id="p_sig">${signLine()}</span></div>
      <div class="f2">${f('p_phone', 'Téléphone Mobile Money / contact', s.phone, '034 00 000 00')}${amountField('p_fee', s.fee, 'Cotisation mensuelle (Ar)')}</div>${used ? rateField('p_fee', s) : ''}${hasRates(s) ? $t`<div class="small muted">Anciens montants : ${ratesText(s)}</div>` : ''}</div>
    <div class="card"><div class="card-h"><h3>Règles des aides (statuts)</h3></div>
      <label class="check"><input type="checkbox" id="r_up" ${r.requireUpToDate ? 'checked' : ''}> Le membre doit être à jour de ses cotisations et contributions</label>
      <div class="f2" style="margin-top:10px"><div class="field"><label for="r_min">Ancienneté minimum (mois)</label><input class="input" id="r_min" type="number" min="0" value="${r.minMonths}"></div>${amountField('r_cap', r.yearCap, 'Plafond par membre et par an (Ar)')}</div>
      <div class="hint muted small">Mettez 0 pour ne pas appliquer une règle. Le bureau peut toujours accorder une exception, qui est alors notée dans l'opération.</div></div>
  </div>
  <div class="card" style="margin-top:16px"><div class="card-h"><div><h3>Barème des aides de solidarité</h3><div class="sub">Montant versé par l'association pour chaque événement de la vie. Laissez vide pour un montant libre.</div></div><button class="btn sec sm" onclick="addAideRow()">${ic('plus')} Ajouter un événement</button></div>
    <table class="tbl cards" id="aides-tbl"><thead><tr><th>Événement</th><th>Montant (Ar)</th><th></th></tr></thead><tbody>${s.aides.map(a => $t`<tr data-id="${a.id}">${aideRow(a)}</tr>`).join('')}</tbody></table></div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><div class="card-h"><h3>Sauvegarde des données</h3></div><p class="muted" style="margin-bottom:12px">Les données sont enregistrées dans ce navigateur. Téléchargez une sauvegarde chaque mois et gardez-la en lieu sûr (clé USB, Google Drive…). ${s.lastBackup ? $t`Dernière sauvegarde : <b>${fdate(s.lastBackup)}</b>.` : $t`<b class="bad">Aucune sauvegarde pour l'instant.</b>`}</p>
      <div class="actions-row"><button class="btn pri" onclick="exportBackup()">${ic('save')} Télécharger une sauvegarde</button><button class="btn sec" onclick="$('#imp').click()">${ic('up')} Restaurer</button><button class="btn sec" onclick="go('sauvegarde')">${ic('cloud')} Stockage & Google Drive</button></div></div>
    <div class="card"><div class="card-h"><h3>Démarrage</h3></div><p class="muted" style="margin-bottom:12px">${s.demo ? 'Vous utilisez actuellement les données de démonstration.' : 'Repartir de zéro efface toutes les données de ce navigateur.'}</p>
      <div class="actions-row"><button class="btn ${s.demo ? 'gold' : 'danger'}" onclick="openSetup()">${s.demo ? 'Démarrer avec nos données' : 'Repartir de zéro'}</button></div></div></div>
  <button class="btn pri block" style="margin-top:16px" onclick="saveSettings()">${ic('save')} Enregistrer les paramètres</button>`;
};
