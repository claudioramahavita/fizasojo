/* ===== Formulaires : membres, collectes, agenda, démarrage, paramètres, sauvegarde ===== */
'use strict';

/* Membres et personnes de la famille : voir people.js */

/* ---------- Activité / collecte ---------- */
function openCollecte(id) {
  const c = id ? cById(id) : { title: '', amount: 0, date: today(), scope: 'all', members: [], note: '', closed: false };
  sheet(id ? 'Modifier l\'activité' : 'Nouvelle activité ou collecte', $t`
    <div class="field"><label for="o_title">Intitulé *</label><input class="input" id="o_title" value="${esc($x(c.title))}" placeholder="Ex : Famadihana 2027, mariage de Fanja, fête de Noël…"></div>
    <div class="f2">${amountField('o_amt', c.amount, 'Contribution par membre (Ar) *')}<div class="field"><label for="o_date">Date limite de paiement *</label><input class="input" type="date" id="o_date" value="${c.date}"></div></div>
    <div class="field"><label>Membres concernés</label><div class="chips" id="o_scope"><button type="button" class="${c.scope !== 'select' ? 'on' : ''}" onclick="pickChip(this);$('#o_list').style.display='none'">Tous les membres actifs</button><button type="button" class="${c.scope === 'select' ? 'on' : ''}" onclick="pickChip(this);$('#o_list').style.display=''">Une sélection</button></div></div>
    <div id="o_list" style="${c.scope === 'select' ? '' : 'display:none'};max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:6px 10px;margin-bottom:12px">
      ${S.members.filter(m => memberActive(m, today())).map(m => $t`<label class="check"><input type="checkbox" value="${m.id}" ${(c.members || []).includes(m.id) ? 'checked' : ''}> ${esc(optName(m))}</label>`).join('')}</div>
    <div class="field"><label for="o_note">Description</label><input class="input" id="o_note" value="${esc($x(c.note || ''))}"></div>
    <label class="check"><input type="checkbox" id="o_prive" ${c.prive ? 'checked' : ''}> Cacher aux visiteurs (page publique)</label>
    ${id ? $t`<label class="check"><input type="checkbox" id="o_closed" ${c.closed ? 'checked' : ''}> Collecte clôturée (plus de paiement attendu)</label>` : ''}`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveCollecte('${id || ''}')">Enregistrer</button>`);
}
function saveCollecte(id) {
  const was = id ? cById(id) : {}, o = { title: vt('o_title', was.title), amount: parseAmt(v('o_amt')), date: v('o_date'), scope: chipVal('o_scope') === 'Une sélection' ? 'select' : 'all', note: vt('o_note', was.note),
    members: [...document.querySelectorAll('#o_list input:checked')].map(i => i.value), closed: !!($('#o_closed') || {}).checked, prive: $('#o_prive').checked || undefined };
  if (!o.title || !o.amount || !o.date) return toast('Intitulé, montant et date sont obligatoires');
  if (o.scope === 'select' && !o.members.length) return toast('Cochez au moins un membre');
  if (id) Object.assign(cById(id), o); else S.collectes.push(Object.assign({ id: uid() }, o));
  save(); closeModal(); render(); toast('Activité enregistrée');
}

/* ---------- Agenda ---------- */
function openEvent(id) {
  const e = id ? S.events.find(x => x.id === id) : { title: '', date: today(), place: '', note: '' };
  sheet(id ? 'Modifier l\'événement' : 'Nouvel événement', $t`
    <div class="field"><label for="e_t">Titre *</label><input class="input" id="e_t" value="${esc($x(e.title))}" placeholder="Ex : Réunion du bureau"></div>
    <div class="f2"><div class="field"><label for="e_d">Date</label><input class="input" type="date" id="e_d" value="${e.date}"></div><div class="field"><label for="e_p">Lieu</label><input class="input" id="e_p" value="${esc($x(e.place))}"></div></div>
    <div class="field"><label for="e_n">Note</label><input class="input" id="e_n" value="${esc($x(e.note || ''))}"></div>
    <label class="check"><input type="checkbox" id="e_prive" ${e.prive ? 'checked' : ''}> Cacher aux visiteurs (page publique)</label>`,
    $t`${id ? $t`<button class="btn danger" style="margin-right:auto" onclick="delEvent('${id}')">${ic('trash')} Supprimer</button>` : ''}<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveEvent('${id || ''}')">Enregistrer</button>`);
}
function saveEvent(id) {
  const was = id ? S.events.find(x => x.id === id) : {}, o = { title: vt('e_t', was.title), date: v('e_d'), place: vt('e_p', was.place), note: vt('e_n', was.note), prive: $('#e_prive').checked || undefined };
  if (!o.title) return toast('Le titre est obligatoire');
  if (id) Object.assign(S.events.find(x => x.id === id), o); else S.events.push(Object.assign({ id: uid() }, o));
  save(); closeModal(); render(); toast('Événement enregistré');
}
function delEvent(id) { if (!confirm($x('Supprimer cet événement ?'))) return; S.events = S.events.filter(e => e.id !== id); save(); closeModal(); render(); }

/* ---------- Démarrage avec les vraies données ---------- */
const freshStart = () => S.settings.demo && !inExample() && !(S.log || []).length; // depuis la page d'accueil, et rien n'a été saisi dans l'exemple : aucun avertissement utile
function openSetup() {
  const s = S.settings;
  sheet('Démarrer avec nos données', $t`
    ${freshStart() ? '' : $t`<div class="alert wa">Les données de démonstration seront effacées. Faites une sauvegarde avant si vous voulez les garder.</div>`}
    <div class="f2"><div class="field"><label for="w_name">Nom de l'association *</label><input class="input" id="w_name" value="${esc(s.name)}"></div><div class="field"><label for="w_siege">Siège / ville</label><input class="input" id="w_siege" value="${esc(s.siege)}"></div></div>
    <div class="field"><label for="w_full">Nom complet (affiché sur les documents)</label><input class="input" id="w_full" value="${esc(s.fullName)}"></div>
    <div class="f2"><div class="field"><label for="w_bank">Banque</label><input class="input" id="w_bank" value="Caisse d'Épargne"></div><div class="field"><label for="w_acc">N° de compte (affiché sur les documents)</label><input class="input" id="w_acc" placeholder="Ex : •••• 4821"></div></div>
    <div class="f2">${amountField('w_fee', 10000, 'Cotisation mensuelle (Ar) *')}<div class="field"><label for="w_date">Date de démarrage</label><input class="input" type="date" id="w_date" value="${today()}"></div></div>
    <div class="field"><label>Argent déjà disponible à cette date</label></div>
    <div class="grid g3" style="gap:10px">${amountField('w_b', 0, 'Sur le compte bancaire')}${amountField('w_c', 0, 'En espèces')}${amountField('w_m', 0, 'Sur Mobile Money')}</div>
    <div class="f2"><div class="field"><label for="w_pres">Président(e)</label><input class="input" id="w_pres"></div><div class="field"><label for="w_tres">Trésorier(e)</label><input class="input" id="w_tres"></div></div>`,
    $t`${freshStart() ? $t`<button class="btn sec" onclick="closeModal()">Annuler</button>` : $t`<button class="btn sec" onclick="exportBackup()">${ic('save')} Sauvegarder la démo</button>`}<button class="btn pri" onclick="doSetup()">Démarrer</button>`, true);
}
function doSetup() {
  const name = v('w_name').trim(); if (!name) return toast('Indiquez le nom de l\'association');
  if (!freshStart() && !confirm($x('Effacer les données de démonstration et démarrer ?'))) return;
  const date = v('w_date') || today(), st = Object.assign(defaultSettings(), { name, fullName: v('w_full').trim(), siege: v('w_siege').trim(), bank: v('w_bank').trim() || 'Banque', accountNo: v('w_acc').trim(), fee: parseAmt(v('w_fee')), president: v('w_pres').trim(), tresorier: v('w_tres').trim(), demo: false });
  S = { settings: st, members: [], tx: [], debts: [], collectes: [], events: [], recurring: [] };
  [['w_b', 'banque', 'Virement bancaire'], ['w_c', 'caisse', 'Espèces'], ['w_m', 'mobile', 'MVola']].forEach(([f, acc, mode]) => { const a = parseAmt(v(f)); if (a) addTx({ type: 'in', amount: a, cat: 'Solde d\'ouverture', label: 'Solde d\'ouverture — ' + accName(acc), date, account: acc, mode, opening: true }); });
  save(); closeModal(); go('dashboard'); toast('Association créée : protégez-la maintenant avec votre code PIN'); openUser();
}

/* ---------- Paramètres & statuts ---------- */
function saveSettings() {
  const s = S.settings;
  Object.assign(s, { name: v('p_name').trim() || s.name, fullName: v('p_full').trim(), siege: vt('p_siege', s.siege), phone: v('p_phone').trim(), bank: vt('p_bank', s.bank) || 'Banque', accountNo: v('p_acc').trim(), president: v('p_pres').trim(), tresorier: v('p_tres').trim() });
  setRate(s, parseAmt(v('p_fee')), v('p_fee_from'));
  s.rules = { requireUpToDate: $('#r_up').checked, minMonths: parseInt(v('r_min')) || 0, yearCap: parseAmt(v('r_cap')) };
  s.aides = [...document.querySelectorAll('#aides-tbl tbody tr')].map(tr => ({ id: tr.dataset.id, label: $fr(tr.querySelector('.a-l').value.trim()), amount: parseAmt(tr.querySelector('.a-m').value) })).filter(a => a.label);
  save(); render(); toast('Paramètres enregistrés');
}
// Un montant mensuel qui change (cotisation ou activité) : à partir de quel mois ?
function rateField(id, o) {
  const cur = ymOf(today()), L = Array.from({ length: 25 }, (_, i) => ymAdd(cur, i - 12));
  return $t`<div class="field" id="${id}_fromf" hidden><label for="${id}_from">Nouveau montant à partir de</label><select class="select" id="${id}_from"><option value="">Depuis le début (corriger une erreur)</option>${L.map(ym => opt(ym, cap(ymLabel(ym, true)), ym === ymAdd(cur, 1))).join('')}</select><div class="hint">Les mois d'avant gardent l'ancien montant (${ar(rateNow(o))}). Ce qui est déjà payé d'avance reste payé.</div></div>`;
}
function rateWire(id, was) { const a = $('#' + id), f = $(`#${id}_fromf`); if (a && f) a.addEventListener('amount', () => { f.hidden = parseAmt(a.value) === was; }); }
const ratesText = o => (o.rates || []).map(r => $t`${ar(r.amount)} jusqu'à ${ymLabel(r.to, true)}`).join(' · ');
function addAideRow() {
  const tb = $('#aides-tbl tbody'), tr = document.createElement('tr'); tr.dataset.id = 'x' + uid();
  tr.innerHTML = aideRow({ label: '', amount: 0 }); tb.appendChild(tr); tr.querySelector('.a-l').focus();
}
const aideRow = a => $t`<td class="main-cell" data-l="Événement"><input class="input a-l" value="${esc($x(a.label))}" placeholder="Ex : Incendie de la maison"></td><td data-l="Montant (Ar)"><input class="input a-m" inputmode="numeric" value="${a.amount ? num(a.amount) : ''}" placeholder="Montant libre" oninput="this.value=parseAmt(this.value)?num(parseAmt(this.value)):''" style="text-align:right;max-width:170px"></td><td class="n"><button class="icon-btn" title="Retirer" onclick="this.closest('tr').remove()">${ic('trash')}</button></td>`;

/* ---------- Sauvegarde ---------- */
function download(name, data, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
function exportBackup() { S.settings.lastBackup = today(); save(); download(`sauvegarde-${S.settings.name.replace(/\W+/g, '-').toLowerCase()}-${today()}.json`, JSON.stringify(S, null, 1), 'application/json'); renderNav(); toast('Sauvegarde téléchargée : gardez ce fichier en lieu sûr'); }
function importBackup(inp) {
  const f = inp.files[0]; inp.value = ''; if (!f) return;
  f.text().then(t => { try { const d = JSON.parse(t); if (!d.members || !d.tx || !d.settings) throw 0; if (!confirm($t`Restaurer la sauvegarde de « ${d.settings.name} » ? Les données actuelles seront remplacées.`)) return; S = d; save(); load(); closeModal(); render(); toast('Données restaurées'); } catch { toast('Ce fichier n\'est pas une sauvegarde valide'); } });
}
