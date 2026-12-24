/* ===== Pages : tableau de bord, membres, fiche membre, cotisations ===== */
'use strict';
const Pages = {};
const head = (title, sub, actions = '') => $t`<div class="page-h"><div><h1>${title}</h1>${sub ? $t`<div class="sub">${sub}</div>` : ''}</div><div class="actions-row desk">${actions}</div></div>`;
const avatar = m => $t`<div class="av" style="background:${['#142d52', '#7a5a14', '#1f6f50', '#5b3f9e', '#9a3b2f', '#2b6aa3', '#6b6f19'][(m.name.charCodeAt(0) + m.name.length) % 7]}">${esc(initials(callName(m)))}${faceImg(m)}</div>`;
const who = (m, sub) => $t`<div class="who">${avatar(m)}<div style="min-width:0"><b>${esc(callName(m))}</b><span>${esc(sub ?? (m.nick ? m.name : m.role))}</span></div></div>`;
function statusPill(m, ob) {
  if (!memberActive(m, today())) return $t`<span class="pill ne">Sorti</span>`;
  if (ob.total > 0) return $t`<span class="pill ko">Doit ${ar(ob.total)}</span>`;
  if (m.exempt) return $t`<span class="pill ne">Exonéré</span>`;
  if (ob.cotis.advance > 0) return $t`<span class="pill go">En avance</span>`;
  return $t`<span class="pill ok">À jour</span>`;
}
function reminderText(m) {
  const ob = obligations(m), s = S.settings, how = payTels() + (s.payName ? $t`, au nom de ${s.payName}` : '');
  return $t`Bonjour ${callName(m)},\npetit rappel de la part de *${s.name}* : il reste *${ar(ob.total)}* à régler.\n` +
    ob.items.map(i => $t`• ${i.label} : ${ar(i.amount)}`).join('\n') +
    $t`\n\nVous pouvez payer en espèces auprès du trésorier${s.tresorier ? ' (' + s.tresorier + ')' : ''} ou par Mobile Money${payHow().length ? $t` au ${how}` : ''}. Merci pour votre soutien à la famille !` +
    $t`\n\nLe détail, et « J'ai payé » :\n${pageLink(m)}`;
}
function remind(id) { const m = mById(id); shareText(reminderText(m), $t`Rappel ${S.settings.name}`, m.phone); reminded(m); }

/* ---------- Tableau de bord ---------- */
Pages.dashboard = () => {
  const t = today(), ym = ymOf(t), s = S.settings, tot = balanceAt(t);
  const mtx = S.tx.filter(x => x.date.startsWith(ym) && !x.opening && !isLoan(x));
  const rin = mtx.filter(x => x.type === 'in').reduce((a, x) => a + x.amount, 0), rout = mtx.filter(x => x.type === 'out').reduce((a, x) => a + x.amount, 0);
  const act = members().filter(m => memberActive(m, t)), payers = act.filter(m => !m.exempt), upd = payers.filter(m => cotisStatus(m).arrears === 0).length;
  const debtors = act.map(m => ({ m, ob: obligations(m) })).filter(x => x.ob.total > 0).sort((a, b) => b.ob.total - a.ob.total);
  const dueTotal = debtors.reduce((a, x) => a + x.ob.total, 0);
  const recent = S.tx.slice().sort(newest).slice(0, 6);
  const openC = S.collectes.filter(c => !c.closed).slice(0, 3), ev = S.events.filter(e => e.date >= t).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const hour = new Date().getHours();
  return head(`${hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir'}`, $t`Situation de ${esc(s.name)} au ${fdateL(t)}`,
      $t`<button class="btn sec" onclick="go('rapports')">${ic('file')} Rapports</button><button class="btn pri" onclick="openNew()">${ic('plus')} Nouvelle opération</button>`) + stepsCard() + eventAlert() + agAlert() + countAlert() + debtAlert() + foreAlert() + buAlert() + $t`
  <div class="grid g21" style="margin-bottom:16px">
    <div class="card hero"><div class="l">${ic('bank')} Trésorerie totale de l'association</div><div class="big">${ar(tot)}</div>
      <div class="accs">${accounts().map(a => $t`<div class="acc"><span>${esc(a.name)}</span><b>${ar(balanceAt(t, a.id))}</b></div>`).join('')}</div>${heroDebts()}
      <div class="btns"><button class="btn gold sm" onclick="openPay()">${ic('coins')} Un membre paie</button><button class="btn glass sm" onclick="openGroup()">${ic('users')} Plusieurs personnes</button><button class="btn glass sm" onclick="openInbox()">${ic('inbox')} Lire un message</button><button class="btn glass sm" onclick="openAide()">${ic('heart')} Verser une aide</button><button class="btn glass sm" onclick="openTx('tr')">${ic('swap')} Mouvement entre caisses</button><button class="btn glass sm" onclick="openCount()">${ic('bill')} Compter l'argent</button></div></div>
    <div class="card"><div class="card-h"><div><h3>À relancer</h3><div class="sub">${debtors.length} membre${debtors.length > 1 ? 's' : ''} · ${ar(dueTotal)} au total</div></div><button class="btn ghost sm" onclick="openReport('impayes')">Rapport</button></div>
      ${debtors.slice(0, 5).map(({ m, ob }) => $t`<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line-2);cursor:pointer" onclick="if(!event.target.closest('button'))openMemberCard('${m.id}')">${who(m, ob.items.map(i => i.kind === 'Cotisation' ? $t`${ob.cotis.monthsLate} mois` : $x(i.label)).concat(remAgo(m) || []).join(' · '))}<b class="num nowrap" style="margin-left:auto">${ar(ob.total)}</b><button class="icon-btn" title="Envoyer un rappel" onclick="remind('${m.id}')">${ic('msg')}</button></div>`).join('') || $t`<div class="empty">${act.length ? 'Tout le monde est à jour.' : 'Ajoutez les membres : vous verrez ici qui n\'a pas encore payé.'}</div>`}
      ${debtors.length > 1 ? $t`<div class="actions-row" style="margin-top:10px"><button class="btn sec sm" onclick="openTour()">${ic('send')} Envoyer un rappel à chacun</button>${debtors.length > 5 ? $t`<button class="btn ghost sm" onclick="go('membres')">Voir les ${debtors.length} membres</button>` : ''}</div>` : ''}</div>
  </div>
  ${newsCard()}
  <div class="grid g4" style="margin-bottom:16px">
    <div class="card tile"><div class="l">${ic('down')} Entrées du mois</div><div class="v">${ar(rin)}</div><div class="d">${cap(ymLabel(ym, true))}</div></div>
    <div class="card tile"><div class="l">${ic('up')} Sorties du mois</div><div class="v">${ar(rout)}</div><div class="d">dont aides : ${ar(mtx.filter(x => x.cat === 'Aide de solidarité').reduce((a, x) => a + x.amount, 0))}</div></div>
    <div class="card tile"><div class="l">${ic('coins')} Cotisations à jour</div><div class="v">${upd} / ${payers.length}</div><div class="prog g" style="margin-top:8px"><i style="width:${payers.length ? upd / payers.length * 100 : 0}%"></i></div></div>
    <div class="card tile"><div class="l">${ic('alert')} Reste à encaisser</div><div class="v">${ar(dueTotal)}</div><div class="d">cotisations et activités</div></div>
  </div>
  <div class="grid g21" style="margin-bottom:16px">
    ${chartCard('ch-dash', 'Entrées et sorties d\'argent', '12 derniers mois, hors mouvements entre caisses', monthlyRows(ymAdd(ym, -11), 12))}
    <div class="card"><div class="card-h"><h3>Activités en cours</h3><button class="btn ghost sm" onclick="go('collectes')">Tout voir</button></div>
      ${gDash()}${(S.recurring || []).filter(recActive).map(recDashLine).join('')}${openC.map(c => { const st = collecteStatus(c); return $t`<div style="padding:9px 0;border-bottom:1px solid var(--line-2);cursor:pointer" onclick="openCollecteDetail('${c.id}')"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(c.title)}</b><span class="muted small nowrap">${st.payers}/${st.members.length} ont payé</span></div><div class="prog" style="margin:7px 0 4px"><i style="width:${st.rate * 100}%"></i></div><div class="small muted">${ar(st.received)} reçus sur ${ar(st.expected)} · échéance ${fdate(c.date)}</div></div>`; }).join('') || ((S.recurring || []).some(recActive) || openGoals().length ? '' : $t`<div class="empty">Aucune activité en cours</div>`)}
      <div class="card-h" style="margin:16px 0 6px"><h3>Prochains rendez-vous</h3></div>
      ${ev.map(e => $t`<div style="display:flex;gap:10px;padding:7px 0;cursor:pointer" onclick="showEvent('${e.id}')"><div class="pill go" style="min-width:64px;justify-content:center">${fdate(e.date).slice(0, 5)}</div><div><b>${esc(e.title)}</b><div class="small muted">${esc(evWhere(e))}</div></div></div>`).join('') || $t`<div class="muted small">Aucun événement prévu</div>`}
    </div>
  </div>
  <div class="card"><div class="card-h"><h3>Dernières opérations</h3><button class="btn ghost sm" onclick="go('operations')">Journal complet</button></div>${txTable(recent, true)}</div>`;
};

/* ---------- Tableau d'opérations (réutilisé) ---------- */
const txFlow = t => t.direct ? 'Somme avancée, aucune caisse' : t.type === 'tr' ? $t`${accName(t.account)} → ${accName(t.to)}` : t.type === 'in' ? $t`Entre dans : ${accName(t.account)}` : $t`Sort de : ${accName(t.account)}`;
function txTable(list, compactView, acc) {
  if (!list.length) return $t`<div class="empty">Aucune opération</div>`;
  return $t`<div class="tbl-wrap"><table class="tbl cards slim"><thead><tr><th>Opération</th><th>Date</th>${compactView ? '' : $t`<th>Nature</th><th>Caisse · mode</th>`}<th class="n">Montant</th><th></th></tr></thead><tbody>
  ${list.map(t => { const m = mById(t.member);
    // Avec un filtre sur une caisse, un mouvement est une entrée ou une sortie de cette caisse
    const dir = t.type === 'tr' ? (acc && t.to === acc ? 'in' : acc && t.account === acc ? 'out' : 'tr') : t.type, sign = dir === 'in' ? '+' : dir === 'out' ? '−' : '⇄ ';
    const sub = t.type === 'out' && t.payee ? $t`Payé à : ${t.payee}${m ? ' · ' + callName(m) : ''}` : t.from ? $t`Reçu de : ${t.from}` : m ? callName(m) : t.type === 'tr' && compactView ? txFlow(t) : '';
    const tap = t.opening ? `openTx('${t.type}','${t.id}')` : `showReceipt('${t.id}')`;
    return $t`<tr onclick="tapRow(event)&&${tap}"><td class="main-cell" data-l=""><div style="min-width:0"><div class="op-top"><span class="ref">${esc(t.ref)}</span>${sensPill(t)}</div><div class="op-l">${esc(t.label)}${proofs(t) ? $t` <span class="pf-m" title="Preuve gardée">${ic('camera')}</span>` : ''}</div>${sub ? $t`<div class="small muted s-hide">${esc(sub)}</div>` : ''}<div class="small muted s-only">${esc([sub, fdate(t.date), t.ref].filter(Boolean).join(' · '))}</div></div></td>
    <td data-l="Date" class="nowrap">${fdate(t.date)}</td>
    ${compactView ? '' : $t`<td data-l="Nature">${esc(t.type === 'tr' ? 'Mouvement entre caisses' : t.cat)}</td><td data-l="Caisse · mode" class="small">${esc(txFlow(t))}<br><span class="muted">${esc(t.mode || '')}</span></td>`}
    <td data-l="Montant" class="n nowrap s-end amt-${dir}">${sign}${ar(t.amount)}</td>
    <td class="n" data-l=""><div class="row-act">${t.opening ? '' : $t`<button class="icon-btn" title="${docName(t)}" onclick="showReceipt('${t.id}')">${ic('receipt')}</button>`}<button class="icon-btn" title="Modifier" onclick="openTx('${t.type}','${t.id}')">${ic('edit')}</button></div></td></tr>`; }).join('')}
  </tbody></table></div>`;
}
// Ligne « libellé » en première colonne : sur ordinateur on affiche la référence avec le libellé
Pages.membres = () => {
  const q = flat((window.mq || '').trim()), f = window.mf || 'tous', t = today();
  let list = members().map(m => ({ m, ob: obligations(m) }));
  const counts = { tous: list.length, retard: list.filter(x => x.ob.total > 0 && memberActive(x.m, t)).length, ajour: list.filter(x => !x.ob.total && memberActive(x.m, t)).length, sortis: list.filter(x => !memberActive(x.m, t)).length };
  if (q) list = list.filter(x => memberText(x.m).includes(q));
  if (f === 'retard') list = list.filter(x => x.ob.total > 0 && memberActive(x.m, t)); else if (f === 'ajour') list = list.filter(x => !x.ob.total && memberActive(x.m, t)); else if (f === 'sortis') list = list.filter(x => !memberActive(x.m, t));
  list.sort((a, b) => callName(a.m).localeCompare(callName(b.m)));
  return head('Membres', $t`${counts.tous} membres · ${counts.retard} avec des impayés`, $t`<button class="btn sec" onclick="go('arbre')">${ic('tree')} Arbre familial</button><button class="btn sec" onclick="openReport('impayes')">${ic('file')} Rapport des impayés</button><button class="btn sec" onclick="openTour('tous')">${ic('send')} Envoyer à chacun sa page</button><button class="btn sec" onclick="openMany()">${ic('users')} Ajouter une liste</button><button class="btn pri" onclick="openMember()">${ic('plus')} Ajouter un membre</button>`) + $t`
  <div class="actions-row mob"><button class="btn pri" onclick="openMember()">${ic('plus')} Ajouter un membre</button><button class="btn sec" onclick="openMany()">${ic('users')} Ajouter une liste</button><button class="btn sec" onclick="openTour('tous')">${ic('send')} Envoyer à chacun sa page</button></div>
  <div class="filters"><input class="input grow" type="search" placeholder="Rechercher un nom, un surnom, un foyer, un téléphone…" value="${esc(window.mq || '')}" oninput="seek(this,v=>{window.mq=v})">
    <div class="tabs">${[['tous', 'Tous'], ['retard', 'Impayés'], ['ajour', 'À jour'], ['sortis', 'Sortis']].map(([k, l]) => $t`<button class="${f === k ? 'on' : ''}" onclick="window.mf='${k}';render()">${l} (${counts[k]})</button>`).join('')}</div></div>
  <div class="card flat-m"><div class="tbl-wrap"><table class="tbl cards slim"><thead><tr><th>Membre</th><th>Foyer</th><th>Inscription</th><th>Formule</th><th>Situation</th><th class="n"></th></tr></thead><tbody>
  ${list.map(({ m, ob }) => $t`<tr onclick="tapRow(event)&&openMemberCard('${m.id}')"><td class="main-cell" data-l="">${who(m, (m.nick ? m.name + ' · ' : '') + $x(m.role))}</td>
    <td data-l="Foyer">${esc(m.foyer || '—')}</td><td data-l="Inscription" class="nowrap">${fdate(m.joined)}</td>
    <td data-l="Formule">${m.exempt ? 'Exonéré' : m.plan === 'annuel' ? 'Annuelle' : 'Mensuelle'}</td><td data-l="Situation" class="s-end">${statusPill(m, ob)}</td>
    <td class="n" data-l=""><div class="row-act">${ob.total ? $t`<button class="icon-btn" title="Envoyer un rappel WhatsApp" onclick="remind('${m.id}')">${ic('msg')}</button>` : ''}${(ob.total || !m.exempt) && memberActive(m, t) ? $t`<button class="icon-btn" title="Encaisser" onclick="openPay('${m.id}')">${ic('coins')}</button>` : ''}<button class="icon-btn" title="Fiche du membre" onclick="openMemberCard('${m.id}')">${ic('file')}</button><button class="icon-btn" title="Modifier" onclick="openMember('${m.id}')">${ic('edit')}</button></div></td></tr>`).join('') || $t`<tr><td colspan="6"><div class="empty">Aucun membre${q ? ' ne correspond à la recherche' : ' : ajoutez le premier'}</div></td></tr>`}
  </tbody></table></div></div>`;
};

/* ---------- Fiche d'un membre ---------- */
function openMemberCard(id) {
  const m = mById(id), ob = obligations(m), cs = ob.cotis, pays = txOf('member', id).filter(t => t.type === 'in' && !isLoan(t)).sort(newest);
  const aides = aidesOf(id).sort((a, b) => b.date.localeCompare(a.date)), aideTot = aides.reduce((s, t) => s + t.amount, 0);
  sheet(esc(callName(m)), $t`<div style="margin:-4px 0 14px">${faceHead(m, $t`${m.nick ? m.name + ' · ' : ''}${m.role}${m.foyer ? $t` · ${m.foyer}` : ''}`)}</div>
   <div class="actions-row" style="margin:-4px 0 14px"><button class="btn sec sm" onclick="openMember('${id}')">${ic('edit')} Modifier</button>${faceBtn(m)}${memberActive(m, today()) ? $t`<button class="btn sec sm" onclick="openCard('${id}')">${ic('idcard')} Sa carte</button>` : ''}<button class="btn sec sm" onclick="seePage('${id}')">${ic('send')} Sa page à envoyer</button><button class="btn sec sm" onclick="closeModal();openReport('releve','${id}')">${ic('file')} Relevé</button></div>
   <div class="grid g3" style="gap:10px;margin-bottom:14px">
    <div class="card tile" style="padding:12px"><div class="l">Inscrit le</div><div class="v" style="font-size:calc(16px*var(--fb))">${fdate(m.joined)}</div><div class="d">${m.exempt ? 'Exonéré de cotisation' : m.plan === 'annuel' ? 'Formule annuelle' : 'Formule mensuelle'}</div></div>
    <div class="card tile" style="padding:12px"><div class="l">Cotisations</div><div class="v" style="font-size:calc(16px*var(--fb))">${m.exempt ? '—' : cs.paidUntil ? $t`Payé jusqu'à ${ymLabel(cs.paidUntil)}` : 'Rien payé'}</div><div class="d">${paidBefore(m) ? $t`Jusqu'à ${ymLabel(m.paidTo)} : repris du cahier` : $t`${ar(cs.paid)} versés depuis l'inscription`}</div></div>
    <div class="card tile" style="padding:12px"><div class="l">Reste dû</div><div class="v ${ob.total ? 'bad' : 'good'}" style="font-size:calc(16px*var(--fb))">${ar(ob.total)}</div><div class="d">${ob.total ? $t`${ob.items.length} obligation(s)` : 'À jour'}</div></div></div>
   ${ob.items.length ? $t`<div class="alert ko"><b>Obligations non remplies</b><ul>${ob.items.map(i => $t`<li>${esc(i.label)} : <b>${ar(i.amount)}</b></li>`).join('')}</ul>${remAgo(m) ? $t`<div class="small">${cap(remAgo(m))}</div>` : ''}</div>` : ''}
   ${memberDebts(id)}${familyLinks(m)}${evMine(id)}
   <h4 style="margin:16px 0 6px">Aides reçues (${ar(aideTot)})</h4>
   ${aides.length ? aides.map(t => $t`<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--line-2)"><span>${fdate(t.date)} · ${esc((S.settings.aides.find(a => a.id === t.aide) || {}).label || t.label)}</span><b class="num">${ar(t.amount)}</b></div>`).join('') : $t`<div class="muted small">Aucune aide reçue</div>`}
   <h4 style="margin:16px 0 6px">Derniers paiements</h4>
   ${pays.slice(0, 8).map(t => $t`<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--line-2)"><span><span class="ref">${t.ref}</span> ${fdate(t.date)} · ${esc(t.label)}</span><b class="num good">${ar(t.amount)}</b></div>`).join('') || $t`<div class="muted small">Aucun paiement</div>`}`,
   $t`${ob.total ? $t`<button class="btn sec" onclick="remind('${id}')">${ic('msg')} Rappel WhatsApp</button>` : ''}${(ob.total || !m.exempt) && memberActive(m, today()) ? $t`<button class="btn pri" onclick="openPay('${id}')">${ic('coins')} Encaisser</button>` : ''}`, 'stick');
}

/* ---------- Cotisations : grille annuelle ---------- */
Pages.cotisations = () => {
  const y = window.cy || today().slice(0, 4), fee = S.settings.fee, t = today();
  const list = members().filter(m => m.joined && m.joined.slice(0, 4) <= y && (!m.left || m.left.slice(0, 4) >= y)).sort((a, b) => callName(a).localeCompare(callName(b)));
  const end = y === t.slice(0, 4) ? t : `${y}-12-31`;
  const recu = S.tx.filter(x => x.cat === 'Cotisation' && x.date.startsWith(y)).reduce((s, x) => s + x.amount, 0);
  const late = list.filter(m => !m.exempt && cotisStatus(m, end).arrears > 0);
  const years = [...new Set(S.tx.map(x => x.date.slice(0, 4)).concat(t.slice(0, 4)))].sort();
  const lab = { paid: '✓', partial: '½', late: '!', todo: '', na: '–' }, tt = { paid: 'Payé', partial: 'Paiement partiel', late: 'En retard', todo: 'À venir', na: 'Non concerné' };
  return head($t`Cotisations ${y}`, hasRates(S.settings) ? $t`Tarif : ${ar(fee)} par mois · avant : ${ratesText(S.settings)}` : $t`Tarif fixe : ${ar(fee)} par mois, soit ${ar(fee * 12)} par an`, $t`<button class="btn sec" onclick="openReport('impayes')">${ic('file')} Rapport des impayés</button><button class="btn sec" onclick="openPaidTo()">${ic('book')} Reprendre un cahier</button><button class="btn sec" onclick="openGroup()">${ic('users')} Encaisser plusieurs</button><button class="btn pri" onclick="openCotis()">${ic('coins')} Encaisser</button>`) + $t`
  <div class="actions-row mob"><button class="btn pri" onclick="openGroup()">${ic('users')} Encaisser plusieurs</button><button class="btn sec" onclick="openPaidTo()">${ic('book')} Reprendre un cahier</button></div>
  <div class="filters"><div class="tabs">${years.map(k => $t`<button class="${k === y ? 'on' : ''}" onclick="window.cy='${k}';render()">${k}</button>`).join('')}</div></div>
  <div class="grid g3" style="margin-bottom:16px">
    <div class="card tile"><div class="l">Encaissé en ${y}</div><div class="v">${ar(recu)}</div></div>
    <div class="card tile"><div class="l">Membres en retard</div><div class="v">${late.length}</div><div class="d">${late.map(m => esc(callName(m))).slice(0, 4).join(', ')}${late.length > 4 ? '…' : ''}</div></div>
    <div class="card tile"><div class="l">Retard cumulé</div><div class="v bad">${ar(late.reduce((s, m) => s + cotisStatus(m, end).arrears, 0))}</div></div></div>
  <div class="card"><div class="card-h"><h3>Suivi mois par mois</h3><div class="legend">${['paid', 'partial', 'late', 'todo'].map(k => $t`<span><span class="dot ${k}">${lab[k]}</span>${tt[k]}</span>`).join('')}</div></div>
  <div class="tbl-wrap"><table class="tbl mgrid"><thead><tr><th>Membre</th>${Array.from({ length: 12 }, (_, i) => $t`<th style="text-align:center">${dloc(toDate(`${y}-${pad(i + 1)}-01`), { month: 'narrow' })}</th>`).join('')}<th class="n">Situation</th></tr></thead><tbody>
  ${list.map(m => { const st = cotisStatus(m, end); return $t`<tr><td style="white-space:nowrap"><b>${esc(callName(m))}</b><div class="small muted">${m.exempt ? 'Exonéré' : m.plan === 'annuel' ? 'Annuelle' : 'Mensuelle'}</div></td>
    ${Array.from({ length: 12 }, (_, i) => { const k = monthState(m, `${y}-${pad(i + 1)}`, cotisStatus(m)); return $t`<td class="m"><span class="dot ${k}" title="${tt[k]}">${lab[k]}</span></td>`; }).join('')}
    <td class="n">${m.exempt ? $t`<span class="pill ne">Exonéré</span>` : st.arrears ? $t`<button class="btn danger sm" onclick="openCotis('${m.id}')">${ar(st.arrears)}</button>` : $t`<span class="pill ok">À jour</span>`}</td></tr>`; }).join('') || $t`<tr><td colspan="14"><div class="empty">Aucun membre cette année</div></td></tr>`}
  </tbody></table></div></div>`;
};
