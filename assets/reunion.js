/* ===== Réunions et rendez-vous : invitation, ordre du jour, présents, décisions, compte rendu, anniversaires ===== */
'use strict';
Object.assign(IC, { pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>' });

// Une fiche : { id, title, date, time, place, note, prive, only ('bureau'), todo : ordre du jour, dec : décisions (une par ligne), roll : présences notées, here : présents, exc : excusés }
const evById = id => S.events.find(e => e.id === id);
const evLines = s => String(s || '').split('\n').map(x => x.trim().replace(/^[-•*]\s+/, '')).filter(Boolean);
const evState = (e, id) => (e.here || []).includes(id) ? 'p' : (e.exc || []).includes(id) ? 'x' : 'a';
// Personnes attendues : les membres de ce jour-là (ou seulement le bureau), et toute personne déjà notée
const evPeople = e => S.members.filter(m => isMember(m) && memberActive(m, e.date) && (e.only !== 'bureau' || m.role !== 'Membre') || evState(e, m.id) !== 'a').sort(byCall);
const evCount = e => { const L = evPeople(e), n = { p: 0, x: 0, a: 0, L }; L.forEach(m => n[evState(e, m.id)]++); return n; };
const evDate = e => cap(dloc(toDate(e.date), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
const evWhere = e => [e.time, e.place && $x(e.place)].filter(Boolean).join(' · ');
const evDay = d => $t`<div class="ev-d"><b>${d.getDate()}</b><small>${dloc(d, { month: 'short' })} ${String(d.getFullYear()).slice(2)}</small></div>`;
const evPill = e => { if (!e.roll) return ''; const n = evCount(e); return $t`<span class="pill ok">${n.p} présent(s) sur ${n.L.length}</span>`; };
const evItem = e => $t`<div class="ev" onclick="showEvent('${e.id}')">${evDay(toDate(e.date))}<div><b>${esc($x(e.title))}</b><small>${esc([evWhere(e), $x(e.note || '')].filter(Boolean).join(' · '))}</small>${evPill(e)}</div></div>`;

/* ---------- Fiche d'un rendez-vous : ce qu'il reste à faire, dans l'ordre ---------- */
function showEvent(id) {
  const e = evById(id); if (!e) return; const now = e.date <= today(), n = evCount(e), todo = evLines(e.todo), dec = evLines(e.dec), fine = S.collectes.find(c => c.event === id), names = k => n.L.filter(m => evState(e, m.id) === k).map(m => esc(callName(m))).join(', ');
  const step = (ok, t, d, act, b) => $t`<div class="st ${ok ? 'ok' : ''}"><i>${ok ? ic('check') : ''}</i><div><b>${t}</b><small>${d}</small></div><button class="btn sec sm" onclick="${act}">${b}</button></div>`;
  sheet(esc($x(e.title)), $t`<div class="ev" style="padding:0 0 12px;cursor:default">${evDay(toDate(e.date))}<div><b>${evDate(e)}</b><small>${esc(evWhere(e))}</small>${e.only === 'bureau' ? $t`<span class="pill go">Bureau seulement</span>` : ''}</div></div>
    ${e.note ? $t`<p class="small muted" style="margin-bottom:10px">${esc($x(e.note))}</p>` : ''}
    ${todo.length ? $t`<h4>Ordre du jour</h4><ol class="ev-l">${todo.map(x => $t`<li>${esc($x(x))}</li>`).join('')}</ol>` : ''}
    ${dec.length ? $t`<h4>Décisions</h4><ol class="ev-l">${dec.map(x => $t`<li>${esc($x(x))}</li>`).join('')}</ol>` : ''}
    ${(e.votes || []).length ? $t`<h4>Votes</h4><div class="pick" style="margin:0 0 6px">${e.votes.map(x => $t`<div class="prow tap vt" onclick="openBallot('${id}','${x.id}')"><span><b>${esc(x.q)}</b><small>${esc(voteLine(x))}</small></span><span class="p-end">${votePill(x)}</span></div>`).join('')}</div>` : ''}
    ${e.roll ? $t`<h4>Présences</h4><p class="ev-n"><b class="good">Présents (${n.p}) :</b> ${names('p') || '—'}</p>${n.x ? $t`<p class="ev-n"><b>Excusés (${n.x}) :</b> ${names('x')}</p>` : ''}${n.a ? $t`<p class="ev-n"><b class="bad">Absents (${n.a}) :</b> ${names('a')}</p>` : ''}` : ''}
    <div style="margin-top:12px">${isAG(e) ? step(false, 'Préparer l\'assemblée', 'Bilan à l\'écran, votes, compte rendu', `closeModal();window.agy=${e.ag || +e.date.slice(0, 4) - (+e.date.slice(5, 7) <= 9 ? 1 : 0)};go('assemblee')`, 'Ouvrir') : ''}${now ? '' : step(false, 'Inviter', 'Le jour, l\'heure, le lieu et l\'ordre du jour', `evInvite('${id}')`, 'Envoyer')}
    ${evNews(e, step)}${step(!!e.roll, 'Noter les présents', now ? 'Cochez ceux qui sont là' : 'À faire le jour même', `openRoll('${id}')`, e.roll ? 'Changer' : 'Noter')}
    ${now ? $t`${e.roll && n.p ? step(false, 'Encaisser les présents', 'Cotisations et activités, en une fois', `openGroup('',evById('${id}').here)`, 'Encaisser') : ''}
      ${step((e.votes || []).some(voteSum), 'Faire voter', 'Pour ou contre, ou choisir entre plusieurs', `openVotes('${id}')`, (e.votes || []).length ? 'Voir' : 'Voter')}
      ${step(dec.length > 0, 'Noter les décisions', 'Une décision par ligne', `openDec('${id}')`, dec.length ? 'Changer' : 'Noter')}
      ${e.roll && n.a ? (fine ? step(true, 'Amende d\'absence', $t`${ar(fine.amount)} par absent`, `openCollecteDetail('${fine.id}')`, 'Voir') : step(false, 'Amende d\'absence', 'Seulement si votre règlement le prévoit', `openFine('${id}')`, 'Demander')) : ''}
      ${step(false, 'Prévoir la suivante', $t`Proposée : ${fdate(evAfter(e))}`, `evNext('${id}')`, 'Prévoir')}` : ''}</div>`,
    $t`<button class="btn sec" style="margin-right:auto" onclick="openEvent('${id}')">${ic('edit')} Modifier</button>${now && (e.roll || dec.length) ? $t`<button class="btn sec" onclick="printHtml(evDoc(evById('${id}')))">${ic('print')} Imprimer</button><button class="btn pri" onclick="shareText(evText(evById('${id}')),'Compte rendu')">${ic('share')} Envoyer le compte rendu</button>`
      : $t`<button class="btn sec" onclick="printHtml(evSheet(evById('${id}')))">${ic('print')} Feuille de présence</button>`}`, 'stick');
}
let evAG = 0; // année du bilan, quand le rendez-vous vient de la page « Assemblée générale »
function openEvent(id, pre) {
  evAG = !id && pre && pre.ag || 0;
  const e = id ? evById(id) : Object.assign({ title: '', date: today(), place: '', note: '' }, pre);
  sheet(id ? 'Modifier le rendez-vous' : 'Nouveau rendez-vous', $t`
    <div class="field"><label for="e_t">Titre *</label><input class="input" id="e_t" value="${esc($x(e.title))}" placeholder="Ex : Réunion mensuelle"></div>
    <div class="f2"><div class="field"><label for="e_d">Date</label><input class="input" type="date" id="e_d" value="${e.date}"></div><div class="field"><label for="e_h">Heure</label><input class="input" type="time" id="e_h" value="${e.time || ''}"></div></div>
    <div class="field"><label for="e_p">Lieu</label><input class="input" id="e_p" value="${esc($x(e.place))}"></div>
    <div class="field"><label>Qui est attendu ?</label><div class="chips" id="e_w"><button type="button" class="${e.only ? '' : 'on'}" data-v="" onclick="pickChip(this)">Tous les membres</button><button type="button" class="${e.only ? 'on' : ''}" data-v="bureau" onclick="pickChip(this)">Le bureau seulement</button></div></div>
    <div class="field"><label for="e_o">Ordre du jour (un sujet par ligne)</label><textarea class="input" id="e_o" rows="3">${esc(evLines(e.todo).map($x).join('\n'))}</textarea></div>
    <div class="field"><label for="e_n">Note</label><input class="input" id="e_n" value="${esc($x(e.note || ''))}"></div>
    <label class="check"><input type="checkbox" id="e_prive" ${e.prive ? 'checked' : ''}> Cacher aux visiteurs (page publique)</label>`,
    $t`${id ? $t`<button class="btn danger" style="margin-right:auto" onclick="delEvent('${id}')">${ic('trash')} Supprimer</button>` : ''}<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveEvent('${id || ''}')">Enregistrer</button>`);
}
// Texte sur plusieurs lignes : une ligne laissée telle quelle garde sa forme d'origine (l'écran la montre peut-être traduite)
const evRead = (id, was) => { const old = new Map(evLines(was).map(x => [$x(x), x])); return evLines(v(id)).map(x => old.get(x) || x).join('\n') || undefined; };
function saveEvent(id) {
  const was = id ? evById(id) : {}, o = { title: vt('e_t', was.title), date: v('e_d'), time: v('e_h') || undefined, place: vt('e_p', was.place), only: dv('e_w') || undefined, todo: evRead('e_o', was.todo), note: vt('e_n', was.note), prive: $('#e_prive').checked || undefined };
  if (!o.title) return toast('Le titre est obligatoire'); if (!o.date) return toast('Indiquez la date');
  const nid = id || uid(); if (id) Object.assign(was, o); else S.events.push(Object.assign({ id: nid }, evAG && { ag: evAG }, o));
  save(); render(); showEvent(nid); toast('Rendez-vous enregistré');
}
function delEvent(id) { if (confirm($x('Supprimer ce rendez-vous ?'))) withUndo('Rendez-vous supprimé', () => { S.events = S.events.filter(e => e.id !== id); }); }
// Le mois suivant, le même jour de la semaine et au même rang (2e dimanche → 2e dimanche ; le 5e devient le dernier)
function sameNext(iso) {
  const d = toDate(iso), y = d.getFullYear(), m = d.getMonth() + 1, k = Math.floor((d.getDate() - 1) / 7), first = new Date(y, m, 1), last = new Date(y, m + 1, 0).getDate(); let n = 1 + (d.getDay() - first.getDay() + 7) % 7 + k * 7; if (n > last) n -= 7;
  return `${first.getFullYear()}-${pad(first.getMonth() + 1)}-${pad(n)}`;
}
const evAfter = e => isAG(e) ? yearLater(e.date) : sameNext(e.date); // une assemblée revient l'année suivante
function evNext(id) { const e = evById(id), { title, time, place, only, prive } = e; let d = evAfter(e); while (d < today()) d = sameNext(d); openEvent('', { title, time, place, only, prive, date: d }); }

/* ---------- L'appel : on touche ceux qui sont là ---------- */
let ROLL = null; // { id, s : présent (p), excusé (x) ou absent (a) pour chaque personne }
function openRoll(id) {
  const e = evById(id), L = evPeople(e); if (!L.length) return toast('Ajoutez d\'abord un membre'); const no = e.roll ? new Set() : evNo(id); ROLL = { id, s: new Map(L.map(m => [m.id, no.has(m.id) ? 'x' : evState(e, m.id)])) }; // « Je ne peux pas » dans les actualités : proposé comme excusé
  sheet('Noter les présents', $t`<p class="small muted" style="margin:-4px 0 10px">Touchez ceux qui sont là. « Excusé » : la personne a prévenu. Les autres sont absents.</p>
    <div class="actions-row" style="margin-bottom:10px"><button type="button" class="btn sec sm" onclick="rollAll()">${ic('check')} Tout le monde est là</button></div>
    ${L.length > 8 ? $t`<input class="input" type="search" style="margin-bottom:10px" placeholder="Rechercher un nom…" oninput="rowFilter('r_list',this.value)">` : ''}
    <div class="pick" id="r_list">${L.map(m => $t`<div class="prow roll" data-id="${m.id}" data-n="${esc(flat(memberText(m)))}"><label><input type="checkbox" onchange="rollSet('${m.id}',this.checked?'p':'a')"><span><b>${esc(callName(m))}</b><small>${esc(m.nick ? m.name : $x(m.role))}</small></span></label><button type="button" class="btn sec sm" onclick="rollSet('${m.id}','x')">Excusé</button></div>`).join('')}</div>`,
    $t`<div class="g-sum" id="r_sum"></div><button class="btn pri" onclick="saveRoll()">${ic('check')} Enregistrer</button>`, 'stick');
  rollDraw();
}
function rollSet(id, k) { ROLL.s.set(id, k === 'x' && ROLL.s.get(id) === 'x' ? 'a' : k); sheetDirty = true; rollDraw(); }
function rollAll() { for (const id of ROLL.s.keys()) if (ROLL.s.get(id) !== 'x') ROLL.s.set(id, 'p'); sheetDirty = true; rollDraw(); }
function rollDraw() {
  const n = { p: 0, x: 0, a: 0 };
  for (const [id, k] of ROLL.s) { n[k]++; const r = document.querySelector(`#r_list [data-id="${id}"]`); r.classList.toggle('on', k === 'p'); r.classList.toggle('exc', k === 'x'); r.querySelector('input').checked = k === 'p'; }
  $('#r_sum').innerHTML = $t`<b>${n.p} présent(s)</b><span>${n.x} excusé(s) · ${n.a} absent(s)</span>`;
}
function saveRoll() {
  if (!$('#r_list') || !ROLL) return; const e = evById(ROLL.id), pick = k => [...ROLL.s].filter(x => x[1] === k).map(x => x[0]);
  Object.assign(e, { roll: true, here: pick('p'), exc: pick('x') }); ROLL = null; save(); render(); showEvent(e.id); toast('Présences enregistrées');
}
function openDec(id) {
  const e = evById(id);
  sheet('Décisions prises', $t`<div class="field"><label for="d_t">Une décision par ligne</label><textarea class="input" id="d_t" rows="7" placeholder="Ex : La fête aura lieu le 20 août&#10;Chaque foyer apporte du riz">${esc(evLines(e.dec).map($x).join('\n'))}</textarea></div>`,
    $t`<button class="btn sec" onclick="showEvent('${id}')">Retour</button><button class="btn pri" onclick="saveDec('${id}')">Enregistrer</button>`);
}
function saveDec(id) { const e = evById(id); if (!$('#d_t')) return; e.dec = evRead('d_t', e.dec); save(); render(); showEvent(id); toast('Décisions enregistrées'); }
// Une amende est une collecte demandée aux absents, avec le montant de la dernière fois
function openFine(id) {
  const e = evById(id), last = S.collectes.filter(c => c.event).pop();
  openCollecte('', { event: id, title: `Amende d'absence — ${e.title} du ${fdate(e.date)}`, amount: last ? last.amount : 0, date: dayAdd(today(), 30), scope: 'select', members: evPeople(e).filter(m => isMember(m) && evState(e, m.id) === 'a').map(m => m.id), prive: true });
}

/* ---------- À envoyer et à imprimer ---------- */
function evInvite(id) {
  const e = evById(id), L = evLines(e.todo);
  shareText($t`*${S.settings.name}* — Invitation\n*${e.title}*${e.only === 'bureau' ? $t` (bureau seulement)` : ''}\n${evDate(e)}${e.time ? $t`, à ${e.time}` : ''}` + (e.place ? $t`\nLieu : ${e.place}` : '') + (L.length ? $t`\n\nOrdre du jour :\n${L.map(x => '• ' + $x(x)).join('\n')}` : '') + (e.note ? '\n\n' + $x(e.note) : '') + $t`\n\nSi vous ne pouvez pas venir, prévenez-nous. À bientôt !`, 'Invitation');
}
const evMoney = e => S.tx.filter(t => t.date === e.date && t.type === 'in' && !t.opening && !isLoan(t));
function evText(e) {
  const n = evCount(e), L = evLines(e.dec), T = evMoney(e), names = k => n.L.filter(m => evState(e, m.id) === k).map(callName).join(', ');
  return $t`*${S.settings.name}* — Compte rendu\n*${e.title}*\n${evDate(e)}` + (evWhere(e) ? '\n' + evWhere(e) : '') + (e.roll ? $t`\n\nPrésents (${n.p}) : ${names('p') || '—'}` + (n.x ? $t`\nExcusés (${n.x}) : ${names('x')}` : '') + (n.a ? $t`\nAbsents : ${n.a}` : '') : '')
    + (L.length ? $t`\n\nDécisions :\n${L.map((x, i) => `${i + 1}. ${$x(x)}`).join('\n')}` : '') + voteText((e.votes || []).filter(voteSum)) + (T.length ? $t`\n\nArgent reçu ce jour-là : *${ar(sum(T))}*` : '');
}
function evDoc(e) {
  const s = S.settings, n = evCount(e), todo = evLines(e.todo), dec = evLines(e.dec), T = evMoney(e), sec = members().find(m => m.role === 'Secrétaire' && memberActive(m, today()));
  const names = k => n.L.filter(m => evState(e, m.id) === k).map(m => esc(offName(m))).join(', ') || '—', row = (l, x) => x ? $t`<tr><td style="width:32%">${l}</td><td>${x}</td></tr>` : '', list = L => $t`<ol style="margin:0 0 0 20px">${L.map(x => $t`<li style="padding:3px 0">${esc($x(x))}</li>`).join('')}</ol>`;
  return $t`<div class="doc">${docHead('Compte rendu', esc($x(e.title)))}
    <table><tbody>${row('Date', evDate(e))}${row('Heure', e.time || '')}${row('Lieu', esc($x(e.place || '')))}${row('Personnes attendues', $t`${n.L.length} (${e.only === 'bureau' ? 'Le bureau seulement' : 'Tous les membres'})`)}</tbody></table>
    ${todo.length ? $t`<h4>Ordre du jour</h4>${list(todo)}` : ''}
    ${e.roll ? $t`<h4>Présences</h4>${htbl(['', 'Nombre·', 'Noms'], [['Présents', n.p, names('p')], ['Excusés', n.x, names('x')], ['Absents', n.a, names('a')]])}` : ''}
    <h4>Décisions</h4>${dec.length ? list(dec) : $t`<p>………………………………………………………………………………………………………</p><p>………………………………………………………………………………………………………</p>`}
    ${(e.votes || []).length ? $t`<h4>Votes</h4>${voteTable(e.votes)}` : ''}
    ${T.length ? $t`<h4>Argent reçu ce jour-là</h4><p>${T.length} paiement(s) : <b>${ar(sum(T))}</b></p>` : ''}
    <div class="sign" style="grid-template-columns:repeat(2,1fr)"><div>Le Secrétaire<br><b>${esc(sec ? sec.name : '')}</b></div><div>Le Président<br><b>${esc(s.president)}</b></div></div></div>`;
}
// Feuille à faire signer sur place, avec quelques lignes libres
const evSheet = e => $t`<div class="doc roll">${docHead('Feuille de présence', $t`${esc($x(e.title))} · ${evDate(e)}${evWhere(e) ? ' · ' + esc(evWhere(e)) : ''}`)}${htbl(['N°·', 'Nom', 'Signature'], [...evPeople(e).map(m => esc(offName(m))), '', '', '', ''].map((n, i) => [i + 1, n, '']))}</div>`;

/* ---------- Présence d'un membre, rapport, accueil ---------- */
const evOf = id => S.events.filter(e => e.roll && evPeople(e).some(m => m.id === id));
function evMine(id) {
  const L = evOf(id); if (!L.length) return ''; const p = L.filter(e => evState(e, id) === 'p').length, x = L.filter(e => evState(e, id) === 'x').length, last = L.slice().sort((a, b) => cmp(b.date, a.date))[0];
  return $t`<h4 style="margin:16px 0 6px">Réunions</h4><div class="small">Présent à ${p} réunion(s) sur ${L.length}${x ? $t` · excusé ${x} fois` : ''} · dernière : ${fdate(last.date)} (${{ p: 'présent', x: 'excusé', a: 'absent' }[evState(last, id)]})</div>`;
}
REPORTS.splice(-1, 0, ['presences', 'Présences aux réunions', 'Qui vient, qui s\'excuse', 'cal']);
Rep.presences = p => {
  const E = S.events.filter(e => e.roll && e.date >= p.from && e.date <= p.to).sort((a, b) => cmp(a.date, b.date)), N = E.map(evCount), M = new Map(), pct = (a, b) => b ? Math.round(a / b * 100) + ' %' : '—';
  E.forEach((e, i) => N[i].L.forEach(m => { const o = M.get(m.id) || { m, p: 0, x: 0, a: 0, n: 0 }; o[evState(e, m.id)]++; o.n++; M.set(m.id, o); }));
  const L = [...M.values()].sort((a, b) => byCall(a.m, b.m)), all = N.reduce((s, n) => s + n.L.length, 0), pre = N.reduce((s, n) => s + n.p, 0);
  const body = kpis([['Réunions', E.length], ['Présence moyenne', pct(pre, all)], ['Membres attendus', L.length]]) + (E.length ? $t`<h4>Par réunion</h4>${htbl(['Date', 'Réunion', 'Présents·', 'Excusés·', 'Absents·', 'Présence·'], E.map((e, i) => [fdate(e.date), esc($x(e.title)), N[i].p, N[i].x, N[i].a, pct(N[i].p, N[i].L.length)]))}
    <h4>Par membre</h4>${htbl(['Membre', 'Attendu·', 'Présent·', 'Excusé·', 'Absent·', 'Présence·'], L.map(o => [esc(offName(o.m)), o.n, o.p, o.x, o.a, pct(o.p, o.n)]))}` : $t`<p>Aucune présence notée sur cette période. Ouvrez une réunion dans l'agenda, puis « Noter les présents ».</p>`);
  const rows = [...xhead('Présences aux réunions', p), H(['Membre', 'Surnom', 'Attendu', 'Présent', 'Excusé', 'Absent']), ...L.map(o => [o.m.name, o.m.nick || '', o.n, o.p, o.x, o.a])];
  const text = $t`*${S.settings.name} — Présences aux réunions*\nPériode ${p.label}\n\n${E.map((e, i) => $t`• ${fdate(e.date)} ${$x(e.title)} : ${N[i].p} présent(s) sur ${N[i].L.length}`).join('\n') || '—'}`;
  return { title: 'Présences aux réunions', sub: $t`Période ${p.label}`, body, sheets: [{ name: 'Présences', cols: [26, 20, 10, 10, 10, 10], rows }], text, sign: true };
};
// Anniversaires des vivants dont le jour de naissance est connu
function bdays(days) {
  const t = today(), y = +t.slice(0, 4), out = [];
  for (const p of S.members) if (!deceased(p) && (p.birth || '').length === 10) { let d = y + p.birth.slice(4); if (d < t) d = y + 1 + p.birth.slice(4); const n = dayDiff(t, d); if (n <= days) out.push({ p, d, n, age: +d.slice(0, 4) - +p.birth.slice(0, 4) }); }
  return out.sort((a, b) => a.n - b.n);
}
const bdItem = b => $t`<div class="ev" onclick="openPersonCard('${b.p.id}')">${evDay(toDate(b.d))}<div><b>${esc(callName(b.p))}</b><small>${b.n ? $t`Anniversaire : ${b.age} ans` : $t`Aujourd'hui : ${b.age} ans`}</small></div><button class="icon-btn" title="Envoyer un message" onclick="event.stopPropagation();bdSend('${b.p.id}')">${ic('msg')}</button></div>`;
function bdSend(id) { const p = mById(id); shareText($t`Joyeux anniversaire, ${callName(p)} ! Toute la famille ${S.settings.name} vous souhaite santé et bonheur.`, 'Anniversaire', p.phone); }
const eventAlert = () => S.events.filter(e => e.date === today() && !e.roll).map(e => $t`<div class="banner"><span>${ic('cal')} <b>Aujourd'hui :</b> ${esc([$x(e.title), evWhere(e)].filter(Boolean).join(' · '))}</span><button class="btn gold sm" onclick="showEvent('${e.id}')">Ouvrir</button></div>`).join('');

/* ---------- Agenda ---------- */
Pages.agenda = () => {
  const t = today(), ev = S.events.slice().sort((a, b) => cmp(a.date, b.date) || cmp(a.time || '', b.time || '')), up = ev.filter(e => e.date >= t), past = ev.filter(e => e.date < t).reverse(), lim = window.alim || 20, B = bdays(45);
  return head('Agenda familial', 'Assemblées, réunions, fêtes et rendez-vous', $t`<button class="btn sec" onclick="openReport('presences')">${ic('file')} Présences</button><button class="btn pri" onclick="openEvent()">${ic('plus')} Nouveau rendez-vous</button>`) + $t`
  <div class="actions-row mob"><button class="btn pri" onclick="openEvent()">${ic('plus')} Nouveau rendez-vous</button><button class="btn sec" onclick="openReport('presences')">${ic('file')} Présences</button></div>` + debtDates() + $t`
  <div class="grid g2"><div class="card"><div class="card-h"><h3>À venir</h3></div>${up.map(evItem).join('') || $t`<div class="empty">Rien de prévu</div>`}</div>
  <div class="card"><div class="card-h"><h3>Passés</h3></div>${past.slice(0, lim).map(evItem).join('') || $t`<div class="empty">Aucun</div>`}${past.length > lim ? $t`<button class="btn sec block" style="margin-top:10px" onclick="window.alim=${lim + 40};render()">Afficher plus (${past.length - lim} restantes)</button>` : ''}</div>
  ${B.length ? $t`<div class="card"><div class="card-h"><div><h3>Anniversaires</h3><div class="sub">Dans les prochaines semaines</div></div></div>${B.map(bdItem).join('')}</div>` : ''}</div>`;
};
