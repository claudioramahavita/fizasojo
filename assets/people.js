/* ===== Personnes de la famille : fiche, liens familiaux, adhésion (membre ou non) ===== */
'use strict';
let PF = null; // état du formulaire en cours (conjoints, contexte)
function openMember(id) { openPerson(id, { member: true }); }
function delMember(id) { delPerson(id); }

function openPerson(id, ctx = {}) {
  const p = id ? mById(id) : { name: '', nick: '', gender: '', birth: '', death: '', deceased: false, father: '', mother: '', spouses: [], phone: '', foyer: '', role: 'Membre', joined: today(), plan: 'mensuel', exempt: false, exemptCollectes: false, left: '', note: '' };
  if (!id && ctx.childOf) { const par = mById(ctx.childOf); par.gender === 'F' ? p.mother = par.id : p.father = par.id; const sp = spousesOf(par); if (sp.length === 1) sp[0].gender === 'F' ? p.mother = sp[0].id : sp[0].gender === 'M' ? p.father = sp[0].id : 0; p.foyer = par.foyer || ''; }
  if (!id && ctx.spouseOf) { p.spouses = [ctx.spouseOf]; p.foyer = mById(ctx.spouseOf).foyer || ''; }
  const isM = id ? isMember(p) && !!p.joined : !!ctx.member;
  PF = { id, ctx, spouses: [...(p.spouses || [])] };
  const banned = id ? new Set([...descendantsOf(id), id]) : new Set();
  const others = S.members.filter(x => x.id !== id).sort((a, b) => callName(a).localeCompare(callName(b)));
  const parentOpts = (sel, g) => $t`<option value="">— Inconnu —</option>` + others.filter(x => !banned.has(x.id) && (!x.gender || x.gender === g)).map(x => opt(x.id, optName(x) + (x.birth ? ` (${x.birth.slice(0, 4)})` : ''), x.id === sel)).join('');
  const foyers = [...new Set(S.members.map(x => x.foyer).filter(Boolean))];
  const title = id ? $t`Modifier : ${esc(callName(p))}` : ctx.childOf ? 'Ajouter un enfant' : ctx.spouseOf ? 'Ajouter un conjoint' : ctx.parentOf ? 'Ajouter un parent' : ctx.member ? 'Nouveau membre' : 'Nouvelle personne de la famille';
  sheet(title, $t`
    <div class="f2"><div class="field"><label for="p_n">Nom officiel *</label><input class="input" id="p_n" value="${esc($x(p.name))}" placeholder="Ex : Rasoa Marie"></div>
    <div class="field"><label for="p_nick">Surnom / nom d'usage</label><input class="input" id="p_nick" value="${esc($x(p.nick || ''))}" placeholder="Ex : Mère de Gabriel"></div></div>
    <div class="field"><label>Sexe${ctx.parentOf ? ' *' : ''}</label><div class="chips" id="p_g">${[['M', 'Homme'], ['F', 'Femme']].map(([k, l]) => $t`<button type="button" class="${p.gender === k ? 'on' : ''}" data-v="${k}" onclick="pickChip(this)">${l}</button>`).join('')}</div></div>
    <label class="check"><input type="checkbox" id="p_mem" ${isM ? 'checked' : ''} onchange="$('#p_memf').style.display=this.checked?'':'none'"><span>Membre de l'association <span class="muted">(cotisations et activités)</span></span></label>
    <div class="hint small muted" style="margin-bottom:10px">Être dans l'arbre ne rend pas membre : seules les personnes cochées ont des obligations.</div>
    <div id="p_memf" style="${isM ? '' : 'display:none'}">
      <div class="f2"><div class="field"><label for="p_phone">Téléphone (WhatsApp)</label><input class="input" id="p_phone" type="tel" value="${esc(p.phone || '')}" placeholder="034 00 000 00"></div>
      <div class="field"><label for="p_joined">Date d'inscription *</label><input class="input" type="date" id="p_joined" value="${p.joined || today()}" onchange="paidToFill('p_paid',this.value)"><div class="hint">Les obligations commencent ce mois-ci</div></div></div>
      <div class="f2"><div class="field"><label>Formule de cotisation (${ar(S.settings.fee)} / mois)</label><div class="chips" id="p_plan"><button type="button" class="${p.plan !== 'annuel' ? 'on' : ''}" onclick="pickChip(this)">Mensuelle</button><button type="button" class="${p.plan === 'annuel' ? 'on' : ''}" onclick="pickChip(this)">Annuelle</button></div></div>
      <div class="field"><label for="p_paid">Déjà payé avant l'application, jusqu'à</label><select class="select" id="p_paid">${paidToOptions(p.joined || today(), p.paidTo)}</select><div class="hint">Repris de votre cahier : cet argent n'est pas ajouté aux caisses</div></div></div>
      <details class="fold" ${(p.role && p.role !== 'Membre') || p.exempt || p.exemptCollectes || p.left ? 'open' : ''}><summary>Rôle, numéro, exonération, sortie</summary>
        <div class="f2"><div class="field"><label for="p_role">Rôle</label><select class="select" id="p_role">${ROLES.map(r => opt(r, r, r === (p.role || 'Membre'))).join('')}</select></div>
        <div class="field"><label for="p_no">Numéro de membre</label><input class="input" id="p_no" inputmode="numeric" maxlength="6" value="${p.no || ''}" placeholder="${1 + Math.max(0, ...S.members.map(m => m.no || 0))}"><div class="hint">Écrit sur sa carte. Laissez vide si vous n'en donnez pas.</div></div></div>
        <div class="field"><label for="p_left">Date de sortie de l'association</label><input class="input" type="date" id="p_left" value="${p.left || ''}"></div>
        <label class="check"><input type="checkbox" id="p_ex" ${p.exempt ? 'checked' : ''}> Exonéré de cotisation (étudiant, personne âgée…)</label>
        <label class="check"><input type="checkbox" id="p_exc" ${p.exemptCollectes ? 'checked' : ''}> Exonéré des contributions aux activités (ponctuelles et mensuelles)</label></details></div>
    <details class="fold" id="p_fam" ${ctx.member ? '' : 'open'}><summary>Famille, naissance, note</summary>
    <div class="f2"><div class="field"><label for="p_birth">Naissance</label><input class="input" id="p_birth" value="${esc(lifeInput(p.birth))}" placeholder="1955 ou 12/03/1955"><div class="hint">L'année seule suffit</div></div>
    <div class="field"><label for="p_foyer">Foyer / branche</label><input class="input" id="p_foyer" list="foyers" value="${esc($x(p.foyer || ''))}" placeholder="Ex : Foyer Rakoto"><datalist id="foyers">${foyers.map(f => $t`<option value="${esc($x(f))}">`).join('')}</datalist></div></div>
    <label class="check"><input type="checkbox" id="p_dec" ${deceased(p) ? 'checked' : ''} onchange="$('#p_deathf').style.display=this.checked?'':'none'"> Personne décédée</label>
    <div class="field" id="p_deathf" style="${deceased(p) ? '' : 'display:none'};margin-top:8px"><label for="p_death">Décès</label><input class="input" id="p_death" value="${esc(lifeInput(p.death))}" placeholder="1999 ou 05/08/1999"><div class="hint">Un membre décédé n'a plus d'obligation à partir de cette date</div></div>
    <div class="f2"><div class="field"><label for="p_f">Père</label><select class="select" id="p_f">${parentOpts(p.father, 'M')}</select></div><div class="field"><label for="p_m">Mère</label><select class="select" id="p_m">${parentOpts(p.mother, 'F')}</select></div></div>
    <div class="field"><label>Conjoint(s)</label><div class="chips" id="p_sp"></div>
      <select class="select" style="margin-top:8px" onchange="if(this.value){PF.spouses.push(this.value);this.value='';drawSpouses()}"><option value="">+ Ajouter un conjoint existant…</option>${others.filter(x => !banned.has(x.id) || true).map(x => opt(x.id, optName(x))).join('')}</select></div>
    ${id && childrenOf(p).length ? $t`<div class="hint">Enfants : ${childrenOf(p).map(c => esc(callName(c))).join(', ')}</div>` : ''}
    <div class="field" style="margin-top:12px"><label for="p_note">Note</label><input class="input" id="p_note" value="${esc($x(p.note || ''))}" placeholder="Ex : vit à La Réunion, lieu de naissance…"></div>
    <label class="check"><input type="checkbox" id="p_prive" ${p.prive ? 'checked' : ''}> Cacher son nom dans l'arbre partagé (visiteurs et membres)</label></details>`,
    $t`${id ? $t`<button class="btn danger" style="margin-right:auto" onclick="delPerson('${id}')">${ic('trash')} Retirer</button>` : ''}<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="savePerson()">Enregistrer</button>`, true);
  drawSpouses();
}
function drawSpouses() {
  PF.spouses = [...new Set(PF.spouses)].filter(x => x !== PF.id && mById(x));
  $('#p_sp').innerHTML = PF.spouses.map(sid => $t`<button type="button" class="on" onclick="PF.spouses=PF.spouses.filter(x=>x!=='${sid}');drawSpouses()" title="Retirer ce lien">${esc(callName(mById(sid)))} ✕</button>`).join('') || $t`<span class="muted small">Aucun conjoint enregistré</span>`;
}
function savePerson() {
  const id = PF.id, ctx = PF.ctx, was = id ? mById(id) : {}, name = vt('p_n', was.name), foy = v('p_foyer').trim();
  if (!name) return toast('Le nom officiel est obligatoire');
  const gender = ($('#p_g button.on') || {}).dataset?.v || '';
  if (ctx.parentOf && !gender) return toast('Indiquez s\'il s\'agit du père ou de la mère (Homme / Femme)');
  const dec = $('#p_dec').checked, birth = parseLife(v('p_birth')), death = dec ? parseLife(v('p_death')) : '';
  if (birth === null || death === null) { $('#p_fam').open = true; return toast('Date non reconnue : écrivez par exemple 1955 ou 12/03/1955'); }
  const father = v('p_f'), mother = v('p_m');
  if (id && (descendantsOf(id).has(father) || descendantsOf(id).has(mother))) return toast('Un descendant ne peut pas être aussi un parent');
  const isM = $('#p_mem').checked;
  const o = { name, nick: vt('p_nick', was.nick), gender, birth, death, deceased: dec, father, mother, foyer: (S.members.find(m => m.foyer && $x(m.foyer) === foy) || {}).foyer || foy, note: vt('p_note', was.note), member: isM, phone: v('p_phone').trim(), prive: $('#p_prive').checked || undefined };
  if (isM) {
    Object.assign(o, { role: v('p_role'), joined: v('p_joined'), plan: chipVal('p_plan') === 'Annuelle' ? 'annuel' : 'mensuel', exempt: $('#p_ex').checked, exemptCollectes: $('#p_exc').checked, left: v('p_left'), paidTo: v('p_paid') || undefined });
    if (!o.joined) return toast('La date d\'inscription est obligatoire');
    o.no = +v('p_no').replace(/\D/g, '') || undefined; const twin = o.no && S.members.find(m => m.id !== id && m.no === o.no); if (twin) return toast($t`Le numéro ${o.no} est déjà celui de ${callName(twin)}`);
  }
  let p, before = [];
  if (id) { p = mById(id); before = [...(p.spouses || [])]; Object.assign(p, o); } else { p = Object.assign({ id: uid(), role: 'Membre' }, o); S.members.push(p); }
  p.spouses = PF.spouses.filter(x => x !== p.id);
  for (const sid of before) if (!p.spouses.includes(sid)) { const s = mById(sid); if (s) s.spouses = (s.spouses || []).filter(x => x !== p.id); }
  for (const sid of p.spouses) { const s = mById(sid); s.spouses = [...new Set([...(s.spouses || []), p.id])]; }
  if (!id && ctx.parentOf) { const c = mById(ctx.parentOf); gender === 'F' ? c.mother = p.id : c.father = p.id; }
  save(); closeModal(); render(); toast(id ? 'Fiche mise à jour' : $t`${callName(p)} ajouté${gender === 'F' ? 'e' : ''} à la famille`);
}
function delPerson(id) {
  const p = mById(id), used = S.tx.some(t => t.member === id) || S.debts.some(d => d.member === id);
  if (used) {
    if (isMember(p) && !memberEnd(p) && confirm($t`${callName(p)} a des opérations enregistrées : on ne peut pas l'effacer sans fausser les comptes.\n\nLe marquer comme sorti de l'association aujourd'hui ? (il reste dans l'arbre, sans nouvelle obligation)`)) { p.left = today(); save(); closeModal(); render(); toast('Membre marqué comme sorti'); }
    else if (!isMember(p) || memberEnd(p)) toast('Cette personne a des opérations enregistrées : elle reste dans l\'historique');
    return;
  }
  if (!confirm($t`Retirer ${callName(p)} de l'arbre et de l'association ? Vous pourrez encore annuler juste après.`)) return;
  withUndo('Personne retirée', () => {
    S.members = S.members.filter(x => x.id !== id);
    for (const x of S.members) { if (x.father === id) x.father = ''; if (x.mother === id) x.mother = ''; if (x.spouses) x.spouses = x.spouses.filter(s => s !== id); }
    for (const c of [...S.collectes, ...(S.recurring || [])]) if (c.members) c.members = c.members.filter(m => m !== id);
  });
}

/* ---------- Liens familiaux affichés dans les fiches ---------- */
function familyLinks(p) {
  const chip = x => $t`<button class="fchip ${deceased(x) ? 'dead' : ''}" onclick="openPersonCard('${x.id}')">${esc(callName(x))}${deceased(x) ? ' †' : ''}</button>`;
  const row = (l, list) => list.length ? $t`<div class="frow"><span>${l}</span><div>${list.map(chip).join('')}</div></div>` : '';
  const gp = [...new Set(parentsOf(p).flatMap(parentsOf))];
  const html = row('Parents', parentsOf(p)) + row('Grands-parents', gp) + row('Conjoint(s)', spousesOf(p)) + row('Enfants', childrenOf(p)) + row('Frères et sœurs', siblingsOf(p));
  return $t`<h4 style="margin:16px 0 6px">Famille</h4>${html || $t`<div class="muted small">Aucun lien familial enregistré</div>`}
   <div class="actions-row" style="margin-top:10px">${kinBtns(p.id)}</div><div class="actions-row" style="margin-top:8px"><button class="btn sec sm" onclick="openPerson(null,{childOf:'${p.id}'})">${ic('plus')} Enfant</button><button class="btn sec sm" onclick="openPerson(null,{spouseOf:'${p.id}'})">${ic('plus')} Conjoint</button>${parentsOf(p).length < 2 ? $t`<button class="btn sec sm" onclick="openPerson(null,{parentOf:'${p.id}'})">${ic('plus')} Parent</button>` : ''}<button class="btn ghost sm" onclick="closeModal();window.troot=rootOf('${p.id}');window.tview='arbre';go('arbre')">${ic('tree')} Voir dans l'arbre</button></div>`;
}
function openPersonCard(id) {
  const p = mById(id); if (!p) return;
  if (isMember(p) && p.joined) return openMemberCard(id);
  sheet(esc(callName(p)), $t`<div style="margin:-4px 0 12px">${faceHead(p, [p.nick ? p.name : '', lifeSpan(p), $x(p.foyer)].filter(Boolean).join(' · '))}</div>
    <div class="actions-row" style="margin-bottom:6px">${faceBtn(p)}${deceased(p) ? $t`<span class="pill ne">${p.gender === 'F' ? 'Décédée' : 'Décédé'}${p.death ? ' · ' + esc(fmtLife(p.death)) : ''}</span>` : ''}<span class="pill ne">Non membre : aucune obligation</span></div>
    ${p.birth ? $t`<p class="small muted">${p.gender === 'F' ? 'Née' : 'Né'} : ${esc(fmtLife(p.birth))}</p>` : ''}${p.note ? $t`<p class="small" style="margin-top:6px">${esc(p.note)}</p>` : ''}
    ${familyLinks(p)}`,
    $t`<button class="btn sec" onclick="openPerson('${id}')">${ic('edit')} Modifier</button>${!deceased(p) ? $t`<button class="btn pri" onclick="openPerson('${id}');setTimeout(()=>{const c=$('#p_mem');c.checked=true;c.onchange()},80)">Inscrire comme membre</button>` : ''}`, true);
}
// Ancêtre le plus ancien d'une personne (pour afficher la bonne branche de l'arbre)
function rootOf(id) { let cur = mById(id), guard = 0; while (cur && guard++ < 50) { const up = parentsOf(cur).sort(byBirth)[0]; if (!up) break; cur = up; } return cur ? cur.id : id; }
