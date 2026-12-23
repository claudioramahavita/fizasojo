/* ===== Activités mensuelles obligatoires : création, suivi mois par mois, encaissement ===== */
'use strict';
const recActive = r => !r.end || r.end >= ymOf(today());
// Qui a payé un mois donné
function recMonth(r, ym = ymOf(today())) {
  const ms = recMembers(r).filter(m => recStart(r, m) <= ym && (!recEnd(r, m) || recEnd(r, m) >= ym));
  return { ms, ok: ms.filter(m => recCell(r, m, ym, recStatus(r, m)) === 'paid').length };
}
const recLate = (r, date = today()) => recMembers(r).filter(m => memberActive(m, date)).map(m => ({ m, st: recStatus(r, m, date) })).filter(x => x.st.arrears > 0);
function recurringSection() {
  const list = (S.recurring || []).slice().sort((a, b) => recActive(b) - recActive(a) || a.title.localeCompare(b.title));
  return $t`<div class="card-h" style="margin:2px 0 12px"><div><h3 style="font-size:calc(16px*var(--fs))">Activités mensuelles obligatoires</h3><div class="sub">Participation réclamée automatiquement chaque mois aux membres concernés</div></div><button class="btn sec sm" onclick="openRecurring()">${ic('plus')} Activité mensuelle</button></div>
  <div class="grid g3 acts" style="margin-bottom:24px">${list.map(recCard).join('') || $t`<div class="card" style="grid-column:1/-1"><div class="empty">Aucune activité mensuelle. Exemples : réunion mensuelle, culte familial, caisse d'entraide…</div></div>`}</div>`;
}
function recCard(r) {
  const mo = recMonth(r), late = recLate(r), tot = late.reduce((s, x) => s + x.st.arrears, 0);
  return $t`<div class="card" style="cursor:pointer" onclick="openRecurDetail('${r.id}')"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><b style="font-size:calc(15px*var(--fs))">${esc(r.title)}</b>${recActive(r) ? $t`<span class="pill go">Chaque mois</span>` : $t`<span class="pill ne">Arrêtée</span>`}</div>
    <div class="small muted" style="margin:4px 0 12px">${ar(r.amount)} par membre et par mois · depuis ${ymLabel(r.start, true)}${r.end ? $t` jusqu'à ${ymLabel(r.end, true)}` : ''}</div>
    <div class="prog g"><i style="width:${mo.ms.length ? mo.ok / mo.ms.length * 100 : 0}%"></i></div>
    <div style="display:flex;justify-content:space-between;gap:8px;margin-top:8px;font-size:calc(13px*var(--fs))"><span><b>${mo.ok}</b>/${mo.ms.length} ont payé ${ymLabel(ymOf(today()))}</span>${tot ? $t`<b class="bad num nowrap">${ar(tot)} en retard</b>` : $t`<span class="good">Personne en retard</span>`}</div>${late.length ? $t`<div class="small" style="margin-top:8px;line-height:1.45"><b class="bad">Pas à jour :</b> ${late.map(x => esc(callName(x.m))).join(', ')}</div>` : ''}</div>`;
}
function recDashLine(r) {
  const mo = recMonth(r);
  return $t`<div style="padding:9px 0;border-bottom:1px solid var(--line-2);cursor:pointer" onclick="openRecurDetail('${r.id}')"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(r.title)}</b><span class="muted small nowrap">${mo.ok}/${mo.ms.length} ce mois</span></div><div class="prog g" style="margin:7px 0 4px"><i style="width:${mo.ms.length ? mo.ok / mo.ms.length * 100 : 0}%"></i></div><div class="small muted">Activité mensuelle · ${ar(r.amount)} par membre</div></div>`;
}

/* ---------- Création / modification ---------- */
function openRecurring(id) {
  const r = id ? rById(id) : { title: '', amount: 0, start: ymOf(today()), end: '', scope: 'all', members: [], note: '' };
  sheet(id ? 'Modifier l\'activité mensuelle' : 'Nouvelle activité mensuelle', $t`
    <div class="field"><label for="r_t">Intitulé *</label><input class="input" id="r_t" value="${esc($x(r.title))}" placeholder="Ex : Réunion mensuelle, culte familial, caisse d'entraide"></div>
    <div class="f2">${amountField('r_amt', r.amount, 'Participation par membre et par mois (Ar) *')}<div class="field"><label for="r_s">Réclamée à partir de *</label><input class="input" type="month" id="r_s" value="${r.start}" placeholder="AAAA-MM"></div></div>${id && r.start <= ymOf(today()) ? rateField('r_amt', r) : ''}
    <div class="field"><label>Membres concernés</label><div class="chips" id="r_scope"><button type="button" class="${r.scope !== 'select' ? 'on' : ''}" onclick="pickChip(this);$('#r_list').style.display='none'">Tous les membres</button><button type="button" class="${r.scope === 'select' ? 'on' : ''}" onclick="pickChip(this);$('#r_list').style.display=''">Une sélection</button></div></div>
    <div id="r_list" style="${r.scope === 'select' ? '' : 'display:none'};max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:6px 10px;margin-bottom:12px">
      ${members().filter(m => memberActive(m, today())).map(m => $t`<label class="check"><input type="checkbox" value="${m.id}" ${(r.members || []).includes(m.id) ? 'checked' : ''}> ${esc(optName(m))}</label>`).join('')}</div>
    <div class="f2"><div class="field"><label for="r_e">Arrêter après le mois de</label><input class="input" type="month" id="r_e" value="${r.end || ''}" placeholder="AAAA-MM"><div class="hint">Laissez vide si l'activité continue</div></div><div class="field"><label for="r_n">Description</label><input class="input" id="r_n" value="${esc($x(r.note || ''))}"></div></div>
    <label class="check"><input type="checkbox" id="r_prive" ${r.prive ? 'checked' : ''}> Cacher aux visiteurs (page publique)</label>
    <div class="hint">Un nouveau membre participe à partir de son mois d'inscription. Les membres exonérés des contributions aux activités ne sont pas concernés.</div>`,
    $t`${id ? $t`<button class="btn danger" style="margin-right:auto" onclick="delRecurring('${id}')">${ic('trash')} Supprimer</button>` : ''}<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveRecurring('${id || ''}')">Enregistrer</button>`);
  rateWire('r_amt', r.amount);
}
function saveRecurring(id) {
  const was = id ? rById(id) : {}, o = { title: vt('r_t', was.title), amount: parseAmt(v('r_amt')), start: v('r_s').trim(), end: v('r_e').trim(), note: vt('r_n', was.note), prive: $('#r_prive').checked || undefined, scope: chipVal('r_scope') === 'Une sélection' ? 'select' : 'all', members: [...document.querySelectorAll('#r_list input:checked')].map(i => i.value) };
  if (!o.title || !o.amount || !/^\d{4}-\d{2}$/.test(o.start)) return toast('Intitulé, montant et mois de départ (AAAA-MM) sont obligatoires');
  if (o.end && (!/^\d{4}-\d{2}$/.test(o.end) || o.end < o.start)) return toast('Le mois d\'arrêt doit être au format AAAA-MM et après le départ');
  if (o.scope === 'select' && !o.members.length) return toast('Cochez au moins un membre');
  if (id) { const r = rById(id), n = o.amount; delete o.amount; Object.assign(r, o); setRate(r, n, v('r_amt_from')); } else S.recurring.push(Object.assign({ id: uid() }, o));
  save(); closeModal(); render(); toast('Activité mensuelle enregistrée');
}
function delRecurring(id) {
  if (S.tx.some(t => t.recur === id) || S.debts.some(d => d.recur === id)) return toast('Des paiements existent : utilisez plutôt « Arrêter après le mois de »');
  if (!confirm($x('Supprimer cette activité mensuelle ?'))) return;
  withUndo('Activité mensuelle supprimée', () => { S.recurring = S.recurring.filter(r => r.id !== id); });
}

/* ---------- Suivi mois par mois ---------- */
function openRecurDetail(id) {
  const r = rById(id), y = window.ry || today().slice(0, 4), t = today(), rows = recMembers(r).sort((a, b) => callName(a).localeCompare(callName(b)));
  const lab = { paid: '✓', partial: '½', late: '!', todo: '', na: '–' }, mo = recMonth(r), late = recLate(r);
  const got = txOf('recur', id).reduce((s, x) => s + (x.type === 'in' ? x.amount : 0), 0);
  sheet(esc(r.title), $t`<div class="grid g3" style="gap:10px;margin-bottom:14px">
      <div class="card tile" style="padding:12px"><div class="l">${cap(ymLabel(ymOf(t), true))}</div><div class="v" style="font-size:calc(17px*var(--fb))">${mo.ok} / ${mo.ms.length} ont payé</div></div>
      <div class="card tile" style="padding:12px"><div class="l">Encaissé depuis le début</div><div class="v good" style="font-size:calc(17px*var(--fb))">${ar(got)}</div></div>
      <div class="card tile" style="padding:12px"><div class="l">Retard cumulé</div><div class="v ${late.length ? 'bad' : ''}" style="font-size:calc(17px*var(--fb))">${ar(late.reduce((s, x) => s + x.st.arrears, 0))}</div></div></div>
    <p class="small muted" style="margin-bottom:10px">${ar(r.amount)} par membre chaque mois depuis ${ymLabel(r.start, true)}${r.note ? $t` · ${esc(r.note)}` : ''}</p>
    <div class="tbl-wrap"><table class="tbl mgrid"><thead><tr><th>Membre ${y}</th>${Array.from({ length: 12 }, (_, i) => $t`<th style="text-align:center">${dloc(toDate(`${y}-${pad(i + 1)}-01`), { month: 'narrow' })}</th>`).join('')}<th class="n">Retard</th><th></th></tr></thead><tbody>
    ${rows.map(m => { const st = recStatus(r, m, t); return $t`<tr><td class="nowrap"><b>${esc(callName(m))}</b></td>${Array.from({ length: 12 }, (_, i) => { const k = recCell(r, m, `${y}-${pad(i + 1)}`, st); return $t`<td class="m"><span class="dot ${k}">${lab[k]}</span></td>`; }).join('')}
      <td class="n">${st.arrears ? $t`<b class="bad">${ar(st.arrears)}</b>` : $t`<span class="pill ok">À jour</span>`}</td><td class="n"><div class="row-act">${st.arrears ? $t`<button class="icon-btn" title="Rappel WhatsApp" onclick="remind('${m.id}')">${ic('msg')}</button>` : ''}${memberActive(m, t) ? $t`<button class="btn gold sm" onclick="openRecurPay('${id}','${m.id}')">Encaisser</button>` : ''}</div></td></tr>`; }).join('') || $t`<tr><td colspan="15"><div class="empty">Aucun membre concerné</div></td></tr>`}
    </tbody></table></div>`,
    $t`<button class="btn sec" style="margin-right:auto" onclick="openRecurring('${id}')">${ic('edit')} Modifier</button><button class="btn sec" onclick="shareText(recText('${id}'),'Activité mensuelle')">${ic('share')} Partager</button><button class="btn sec" onclick="closeModal();openReport('mensuelles','${id}')">${ic('file')} Rapport</button>${recActive(r) && rows.length ? $t`<button class="btn pri" onclick="openGroup('r:${id}')">${ic('users')} Encaisser plusieurs</button>` : ''}`, true);
}
function recText(id) {
  const r = rById(id), mo = recMonth(r), late = recLate(r);
  return $t`*${S.settings.name}* — ${r.title}\nParticipation : ${ar(r.amount)} par membre et par mois\n${cap(ymLabel(ymOf(today()), true))} : ${mo.ok}/${mo.ms.length} membres ont payé\n\n${late.length ? $t`En retard :\n${late.map(x => $t`• ${callName(x.m)} : ${x.st.monthsLate} mois (${ar(x.st.arrears)})`).join('\n')}` : 'Tout le monde est à jour, merci !'}`;
}

/* ---------- Encaissement ---------- */
function openRecurPay(rid, mid) {
  const list = (S.recurring || []).filter(recActive);
  if (!list.length) { toast('Créez d\'abord une activité mensuelle'); return go('collectes'); }
  const r0 = rById(rid) || list[0];
  sheet('Participation à une activité mensuelle', $t`
    <div class="field"><label for="q_rec">Activité</label><select class="select" id="q_rec" onchange="recPayUpdate(true)">${list.map(r => opt(r.id, $t`${r.title} — ${ar(r.amount)} / mois`, r.id === r0.id)).join('')}</select></div>
    <div class="field"><label for="q_mem">Membre</label><select class="select" id="q_mem" onchange="recPayUpdate(false)"></select><div class="hint" id="q_state"></div></div>
    <div class="field"><label>Nombre de mois payés</label><div class="chips" id="q_n">${[1, 2, 3, 6, 12].map(n => $t`<button type="button" onclick="pickChip(this);recPayAmt()">${n} mois</button>`).join('')}</div></div>
    ${amountField('q_amt', 0)}<div class="alert ok" id="q_cover" style="margin-top:-4px"></div>
    ${modeChips('Espèces')}
    <div class="f2">${accountSelect('caisse')}<div class="field"><label for="q_date">Date</label><input class="input" type="date" id="q_date" value="${today()}"></div></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveRecurPay()">${ic('receipt')} Encaisser et éditer le reçu</button>`);
  $('#q_amt').addEventListener('amount', recPayCover);
  recPayUpdate(true, mid);
}
function recPayUpdate(recChanged, mid) {
  const r = rById(v('q_rec'));
  if (recChanged) { const ms = recMembers(r).filter(m => memberActive(m, today())), late = ms.filter(m => recStatus(r, m).arrears > 0); $('#q_mem').innerHTML = memberOptions(mid || (late[0] || ms[0] || {}).id, ms); }
  const m = mById(v('q_mem')); if (!m) return;
  const st = recStatus(r, m), n = Math.max(1, Math.min(12, st.monthsLate || 1)), want = [1, 2, 3, 6, 12].reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a);
  document.querySelectorAll('#q_n button').forEach(b => b.classList.toggle('on', parseInt(b.textContent) === want));
  $('#q_state').innerHTML = st.arrears ? $t`<span class="bad">${st.monthsLate} mois de retard (${ar(st.arrears)})</span>` : st.paidUntil ? $t`<span class="good">Payé jusqu'à ${ymLabel(st.paidUntil, true)}</span>` : $x('Aucun paiement pour l\'instant');
  recPayAmt();
}
function recPayAmt() { const r = rById(v('q_rec')), m = mById(v('q_mem')); if (!m) return; $('#q_amt').value = num(monthsCost(r, recStart(r, m), recStatus(r, m), parseInt(chipVal('q_n')) || 1)); fmtAmt($('#q_amt')); }
function recPayCover() {
  const r = rById(v('q_rec')), m = mById(v('q_mem')), amt = parseAmt(v('q_amt')), el = $('#q_cover');
  if (!m || !amt) { el.style.display = 'none'; return; }
  el.style.display = ''; el.textContent = coverText(recNext(r, m, amt, v('q_date') || today()));
}
function saveRecurPay() {
  const r = rById(v('q_rec')), m = mById(v('q_mem')), amt = parseAmt(v('q_amt'));
  if (!m || !amt) return toast('Choisissez un membre et un montant');
  const date = v('q_date') || today(), p = recParts(r, m, amt, date);
  const t = addTx({ type: 'in', amount: amt, cat: 'Activité mensuelle', label: p.label, date, member: m.id, recur: r.id, months: p.months, mode: chipVal('f_mode'), account: v('f_acc') });
  render(); showReceipt(t.id); toast('Participation encaissée');
}
