/* ===== Assemblée générale : préparer, présenter le bilan à l'écran, voter, garder les résultats, rapport de l'année =====
   Les votes sont rangés avec le rendez-vous : e.votes = [{ id, q, o, r }]
     o : propositions ou candidats ; sans o, on vote pour / contre / abstention        r : nombre de voix, dans le même ordre
   e.word : le mot du bureau (rapport de l'année)      e.ag : l'année dont on fait le bilan */
'use strict';
Object.assign(IC, {
  podium: '<path d="M4 20.5h16M6.5 20.5V12h11v8.5"/><path d="M9 12V9.5h6V12"/><circle cx="12" cy="5.5" r="2.2"/>',
  play: '<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="m10.3 7.7 4.4 2.6-4.4 2.6z"/><path d="M12 16.5v4M8.5 20.5h7"/>',
  vote: '<path d="M5 12.5 3.5 20h17L19 12.5"/><path d="M8 14.5h8"/><path d="m9 11.5 6-7.5 3 2.4-4 5.1"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'
});
PAGES.splice(PAGES.findIndex(p => p[0] === 'agenda'), 0, ['assemblee', 'Assemblée générale', 'podium']);

/* ---------- L'année et son assemblée ---------- */
// Jusqu'à juin, on prépare le bilan de l'année d'avant
const agY = () => window.agy || +today().slice(0, 4) - (+today().slice(5, 7) <= 6 ? 1 : 0);
const isAG = e => !!e.ag || /assembl|fivoriambe/i.test(e.title || '');
function agEvent(Y) { const L = S.events.filter(isAG); return L.find(e => e.ag === Y) || L.filter(e => !e.ag && e.date >= `${Y}-10-01` && e.date <= `${Y + 1}-09-30`).sort((a, b) => cmp(b.date, a.date))[0]; }
const agYears = () => { const now = +today().slice(0, 4), first = +S.tx.reduce((m, t) => t.date < m ? t.date : m, today()).slice(0, 4), n = Math.min(5, now - first + 1); return Array.from({ length: n }, (_, i) => now - n + 1 + i); };
function yearLater(iso) { let d = iso; for (let i = 0; i < 12; i++) d = sameNext(d); return d; }
function yearData(Y) {
  const memo = idx().ob, key = `y|${Y}|${today()}`; if (memo.has(key)) return memo.get(key);
  const from = `${Y}-01-01`, end = `${Y}-12-31`, to = minD(end, today()), inY = d => !!d && d >= from && d <= to, L = S.tx.filter(t => inY(t.date));
  const rec = L.filter(t => t.type === 'in' && !t.opening && !isLoan(t)), dep = L.filter(t => t.type === 'out' && !isLoan(t)), A = {};
  for (const t of dep) if (t.cat === 'Aide de solidarité') { const x = (A[t.aide || ''] ||= { l: (S.settings.aides.find(a => a.id === t.aide) || {}).label || 'Autre aide', n: 0, a: 0 }); x.n++; x.a += t.amount; }
  const act = members().filter(m => memberActive(m, to)), pay = act.filter(m => !m.exempt), owes = act.map(m => obligations(m, to).total);
  const recs = S.recurring.filter(r => r.start <= ymOf(to) && (!r.end || r.end >= ymOf(from))).map(r => ({ t: r.title, m: 1, a: r.amount, got: sum(rec.filter(t => t.recur === r.id)), spent: sum(dep.filter(t => t.recur === r.id)) }));
  const cols = S.collectes.filter(c => inY(c.date) || L.some(t => t.collecte === c.id)).map(c => { const s = collecteStatus(c); return { t: c.title, a: c.amount, got: s.received, exp: s.expected, n: s.payers, of: s.members.length, spent: sum(txOf('collecte', c.id).filter(t => t.type === 'out')) }; });
  const D = { Y, from, to, over: to === end, rec, dep, R: sum(rec), D: sum(dep), start: balanceAt(dayBefore(from)) + sum(L.filter(isOpening)), fin: balanceAt(to), rc: catTotals(rec), dc: catTotals(dep), aids: Object.values(A).sort((a, b) => b.a - a.a), act, pay, upd: owes.filter(x => !x).length, cot: pay.filter(m => !cotisStatus(m, to).arrears).length, dues: sum(owes, x => x),
    came: members().filter(m => inY(m.joined)), gone: members().filter(m => inY(fullDate(m.left)) && !deceased(m)), dead: S.members.filter(m => deceased(m) && (m.death || '').slice(0, 4) === String(Y)), born: S.members.filter(m => (m.birth || '').slice(0, 4) === String(Y) && !m.prive),
    loans: loanMoves(L), owed: owedTotal(to), lent: lentTotal(to), acts: [...recs, ...cols], meets: S.events.filter(e => inY(e.date) && (evLines(e.dec).length || (e.votes || []).some(voteSum))).sort((a, b) => cmp(a.date, b.date)) };
  memo.set(key, D); return D;
}
const hadYear = y => y.rec.length + y.dep.length > 0;
const evo = (a, b) => !b ? '—' : a >= 3 * b ? `× ${(a / b).toLocaleString('fr-FR', { maximumFractionDigits: a < 10 * b ? 1 : 0 })}` : Math.abs(a - b) < b * .005 ? '=' : `${a > b ? '+' : '−'}${Math.round(Math.abs(a - b) / b * 100)}\u00a0%`;
const yDay = y => y.over ? $t`au 31 décembre ${y.Y}` : $t`à ce jour (${fdateL(y.to)})`;

/* ---------- La page : avant, pendant, après ---------- */
Pages.assemblee = () => {
  const Y = agY(), y = yearData(Y), e = agEvent(Y), V = e && e.votes || [], np = y.dep.filter(noProof).length, gaps = S.counts.filter(c => c.date >= y.from && c.date <= y.to && gapOpen(c)).length, shut = !!S.settings.shut && S.settings.shut.to >= `${Y}-12-31`, now = e && e.date <= today(), dec = e ? evLines(e.dec) : [], days = e ? dayDiff(today(), e.date) : 0;
  const st = (ok, t, d, ...B) => $t`<div class="st ${ok ? 'ok' : ''}"><i>${ok ? ic('check') : ''}</i><div><b>${t}</b><small>${d}</small></div><div class="st-b">${B.filter(Boolean).map(([f, l, c]) => $t`<button class="btn ${c || 'sec'} sm" onclick="${f}">${l}</button>`).join('')}</div></div>`, card = (t, s, h) => $t`<div class="card ag-c"><div class="card-h"><div><h3>${t}</h3><div class="sub">${s}</div></div></div>${h}</div>`, need = f => e ? f : `agNeed()`;
  return head('Assemblée générale', 'Préparer, présenter le bilan, voter, puis garder le compte rendu') + $t`
  <div class="card hero ag-h"><div class="l">${ic('podium')} ${$t`Bilan de l'année ${Y}`}</div><div class="big">${e ? days > 1 ? $t`Dans ${days} jours` : days === 1 ? 'Demain' : !days ? 'Aujourd\'hui' : $t`Tenue le ${fdate(e.date)}` : 'Pas encore de date'}</div><div class="ag-d">${e ? esc([evDate(e), evWhere(e)].filter(Boolean).join(' · ')) : 'Choisissez le jour, puis suivez les étapes ci-dessous.'}</div>
    <div class="btns"><button class="btn gold sm" onclick="openDeck()">${ic('play')} Présenter à l'écran</button><button class="btn glass sm" onclick="openReport('annuel')">${ic('file')} Bilan à imprimer</button></div>${agYears().length > 1 ? $t`<div class="ag-y" role="tablist">${agYears().map(n => $t`<button class="${n === Y ? 'on' : ''}" onclick="window.agy=${n};render()">${n}</button>`).join('')}</div>` : ''}</div>
  <div class="grid g3 ag-g">
  ${card('Avant', 'Pour arriver prêt', st(!!e, 'La date', e ? $t`${evDate(e)}` : 'Le jour, l\'heure, le lieu', e ? [`evInvite('${e.id}')`, 'Inviter'] : [`agDate()`, 'Choisir', 'pri'], e && [`showEvent('${e.id}')`, 'Voir']) +
    st(!np && !gaps, 'Des comptes vérifiés', np || gaps ? [np ? $t`${np} sortie(s) sans preuve` : '', gaps ? $t`${gaps} écart(s) de caisse à expliquer` : ''].filter(Boolean).join(' · ') : 'Toutes les sorties ont leur preuve', [`agCheck(${Y})`, 'Contrôler']) +
    st(!!(e && e.word), 'Le mot du bureau', 'Quelques phrases au début du bilan (facultatif)', [need(`openWord('${e && e.id}')`), e && e.word ? 'Changer' : 'Écrire']) +
    st(V.length > 0, 'Ce qui sera voté', V.length ? V.map(x => esc(x.q)).join(' · ') : 'Comptes, budget, cotisation, élection du bureau…', [need(`openVotes('${e && e.id}')`), V.length ? 'Voir' : 'Ajouter']))}
  ${card('Pendant', 'Le jour de l\'assemblée', st(!!(e && e.roll), 'Les présents', e && e.roll ? $t`${evCount(e).p} présent(s) sur ${evCount(e).L.length}` : 'Cochez ceux qui sont là', [need(`openRoll('${e && e.id}')`), e && e.roll ? 'Changer' : 'Noter']) +
    st(false, 'Le bilan à l\'écran', 'De grandes pages, à montrer sur ce téléphone, un ordinateur ou une télévision', ['openDeck()', 'Présenter', 'pri'], ['openDeckSet()', 'Choisir les pages']) +
    st(V.length > 0 && V.every(voteSum), 'Les votes', V.length ? $t`${V.filter(voteSum).length} sur ${V.length} comptés` : 'Comptez les mains levées, ou les bulletins', [need(`openVotes('${e && e.id}')`), 'Voter']) +
    st(dec.length > 0, 'Les décisions', dec.length ? $t`${dec.length} décision(s) notée(s)` : 'Une décision par ligne', [need(`openDec('${e && e.id}')`), dec.length ? 'Changer' : 'Noter']))}
  ${card('Après', 'Pour que tout reste clair', st(false, 'Le nouveau bureau', $t`Président(e) : ${esc(S.settings.president || '—')} · Trésorier(e) : ${esc(S.settings.tresorier || '—')}`, ['openBoard()', 'Changer']) +
    st(false, 'Le compte rendu', 'Présents, décisions et résultats des votes', now && [`shareText(evText(evById('${e.id}')),'Compte rendu')`, 'Envoyer'], [e ? `printHtml(evDoc(evById('${e.id}')))` : 'agNeed()', 'Imprimer']) +
    st(shut, $t`Les comptes de ${Y} clos`, shut ? 'Plus rien ne peut être changé avant cette date' : 'Quand l\'assemblée les a approuvés', !shut && y.over && [`agShut(${Y})`, 'Clore']))}</div>`;
};
const agNeed = () => { toast('Choisissez d\'abord la date de l\'assemblée'); agDate(); };
function agDate() {
  const Y = agY(), from = dayAdd(today(), 21); let d = `${Y + 1}-01-15`; if (d < from) d = from; while (toDate(d).getDay()) d = dayAdd(d, 1); // un dimanche
  openEvent('', { ag: Y, title: $t`Assemblée générale ${Y}`, date: d, time: '09:00', todo: [$t`Bilan de l'année ${Y}`, $x('Approbation des comptes'), $x('Projets et budget'), $x('Élection du bureau')].join('\n') });
}
function agCheck(Y) { RP.preset = 'perso'; RP.from = `${Y}-01-01`; RP.to = minD(`${Y}-12-31`, today()); openReport('controle'); }
function agShut(Y) { const e = agEvent(Y); openClosing(); const d = $('#cl_d'); if (d) { d.value = `${Y}-12-31`; if (e) $('#cl_n').value = $t`assemblée du ${fdateL(e.date)}`; clDraw(); } }
// L'accueil le rappelle trois semaines avant
function agAlert() {
  const e = S.events.filter(x => isAG(x) && x.date > today() && dayDiff(today(), x.date) <= 21).sort((a, b) => cmp(a.date, b.date))[0]; if (!e) return ''; const n = dayDiff(today(), e.date);
  return $t`<div class="banner"><span>${ic('podium')} <b>${n > 1 ? $t`Assemblée générale dans ${n} jours.` : 'Assemblée générale demain.'}</b> Bilan, votes, invitations : tout se prépare au même endroit.</span><button class="btn gold sm" onclick="go('assemblee')">Préparer</button></div>`;
}
function openWord(id) {
  const e = evById(id); if (!e) return;
  sheet('Le mot du bureau', $t`<p class="muted" style="margin:-4px 0 12px">Ces phrases ouvrent le bilan de l'année : un merci, ce qui a été difficile, ce que vous proposez.</p><div class="field"><label for="wo_t">Votre texte</label><textarea class="input" id="wo_t" rows="8" placeholder="Ex : Chers parents, cette année nous avons pu aider trois familles…">${esc(e.word || '')}</textarea></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveWord('${id}')">Enregistrer</button>`);
}
function saveWord(id) { evById(id).word = v('wo_t').trim() || undefined; save(); closeModal(); render(); toast('Texte enregistré'); }

/* ---------- Votes ---------- */
const VOTE3 = ['Pour', 'Contre', 'Abstention'], voteL = x => x.o ? x.o : VOTE3.map(s => $x(s)), voteSum = x => (x.r || []).reduce((a, b) => a + (b || 0), 0);
function voteRes(x) {
  const r = x.r || [], n = i => r[i] || 0; if (!voteSum(x)) return ['', 'Pas encore voté'];
  if (!x.o) return n(0) > n(1) ? ['ok', 'Adopté'] : n(0) < n(1) ? ['ko', 'Rejeté'] : ['wa', 'Égalité'];
  const hi = Math.max(...x.o.map((_, i) => n(i))), W = x.o.filter((_, i) => n(i) === hi); return W.length > 1 ? ['wa', 'Égalité'] : ['ok', W[0]];
}
const votePill = x => { const [c, l] = voteRes(x); return $t`<span class="pill xs ${c || 'go'}">${esc($x(l))}</span>`; }, voteLine = x => voteSum(x) ? voteL(x).map((l, i) => $t`${l} : ${(x.r || [])[i] || 0}`).join(' · ') : '';
const voteOf = (e, id) => (e.votes || []).find(x => x.id === id);
function openVotes(id) {
  const e = evById(id); if (!e) return; const V = e.votes || [];
  sheet('Votes', $t`<p class="muted" style="margin:-4px 0 12px">${esc(inDemo(e.title))} · ${evDate(e)}</p>${V.length ? $t`<div class="pick" style="margin:0 0 12px">${V.map(x => $t`<div class="prow tap vt" onclick="openBallot('${id}','${x.id}')"><span><b>${esc(x.q)}</b><small>${esc(voteLine(x)) || 'Touchez pour compter les voix'}</small></span><span class="p-end">${votePill(x)}</span></div>`).join('')}</div>` : $t`<div class="empty">Rien à voter pour l'instant.</div>`}
    <button class="btn sec block" onclick="openVote('${id}')">${ic('plus')} Ajouter un vote</button>`, $t`<button class="btn pri" onclick="closeModal()">Fermer</button>`);
}
function openVote(eid, id) {
  const e = evById(eid); if (!e) return; const x = id ? voteOf(e, id) : { q: '' }, Y = e.ag || agY(), sug = [[$t`Approuver les comptes de ${Y}`], [$t`Adopter les projets de ${Y + 1}`], [$t`Garder la cotisation à ${ar(S.settings.fee)} par mois`], [$x('Élire le président ou la présidente'), 1]];
  sheet(id ? 'Modifier le vote' : 'Nouveau vote', $t`${id ? '' : $t`<div class="chips" style="margin-bottom:12px">${sug.map(([t, k]) => $t`<button type="button" onclick="$('#vo_q').value=this.textContent;$('#vo_k').children[${k || 0}].click()">${esc(t)}</button>`).join('')}</div>`}
    <div class="field"><label for="vo_q">Question à voter *</label><input class="input" id="vo_q" value="${esc(x.q)}" placeholder="Ex : Acheter une bâche pour les réunions"></div>
    <div class="field"><label>Comment vote-t-on ?</label><div class="chips" id="vo_k">${[['', 'Pour ou contre'], ['o', 'Choisir une personne ou une proposition']].map(([k, l]) => $t`<button type="button" class="${!!x.o === !!k ? 'on' : ''}" data-v="${k}" onclick="pickChip(this);$('#vo_of').hidden=!'${k}'">${l}</button>`).join('')}</div></div>
    <div class="field" id="vo_of" ${x.o ? '' : 'hidden'}><label for="vo_o">Noms ou propositions (un par ligne)</label><textarea class="input" id="vo_o" rows="4">${esc((x.o || []).join('\n'))}</textarea></div>`,
    $t`${id ? $t`<button class="btn danger" style="margin-right:auto" onclick="delVote('${eid}','${id}')">${ic('trash')} Supprimer</button>` : ''}<button class="btn sec" onclick="openVotes('${eid}')">Annuler</button><button class="btn pri" onclick="saveVote('${eid}','${id || ''}')">Enregistrer</button>`);
}
function saveVote(eid, id) {
  const e = evById(eid), q = v('vo_q').trim(), o = dv('vo_k') ? [...new Set(v('vo_o').split('\n').map(s => s.trim()).filter(Boolean))] : null; if (!q) return toast('Écrivez la question'); if (o && o.length < 2) return toast('Écrivez au moins deux choix');
  const was = id && voteOf(e, id), x = { id: id || uid(), q }; if (o) x.o = o; if (was && was.r && JSON.stringify(was.o || null) === JSON.stringify(o)) x.r = was.r; // les choix ont changé : les voix sont à recompter
  if (was && voteSum(was) && !x.r && !confirm($x('Les choix ont changé : les voix déjà comptées seront effacées. Continuer ?'))) return;
  e.votes = id ? e.votes.map(z => z.id === id ? x : z) : [...(e.votes || []), x]; save(); render(); openVotes(eid); toast('Vote enregistré');
}
function delVote(eid, id) { if (confirm($x('Supprimer ce vote ?'))) withUndo('Vote supprimé', () => { const e = evById(eid); e.votes = e.votes.filter(x => x.id !== id); }, () => openVotes(eid)); }
// Compter les voix : de gros boutons, pendant que les mains sont levées
let BAL = null; // { e, x, r }
const balRows = () => voteL(BAL.x).map((l, i) => $t`<div class="bal"><span>${esc(l)}</span>${$t`<button type="button" class="btn sec" onclick="balAdd(${i},-1)" aria-label="Un de moins">−</button><input class="input" inputmode="numeric" value="${BAL.r[i] || 0}" onfocus="this.select()" oninput="balSet(${i},this.value)" aria-label="${esc(l)}"><button type="button" class="btn pri" onclick="balAdd(${i},1)" aria-label="Un de plus">+</button>`}</div>`).join('');
function balNote() { const n = BAL.r.reduce((a, b) => a + (b || 0), 0), p = BAL.e.roll ? evCount(BAL.e).p : 0; return $t`${n} voix${p ? $t` pour ${p} présent(s)` : ''}${p && n > p ? $t` <b class="bad">: plus de voix que de présents</b>` : ''} ${n ? votePill(Object.assign({}, BAL.x, { r: BAL.r })) : ''}`; }
function openBallot(eid, id) {
  const e = evById(eid), x = e && voteOf(e, id); if (!x) return; BAL = { e, x, r: voteL(x).map((_, i) => (x.r || [])[i] || 0) };
  sheet(esc(x.q), $t`<div id="bal_b">${balRows()}</div><p class="muted" id="bal_n" style="margin-top:12px">${balNote()}</p>`, $t`<button class="btn sec" style="margin-right:auto" onclick="openVote('${eid}','${id}')">${ic('edit')} Modifier</button><button class="btn sec" onclick="openVotes('${eid}')">Annuler</button><button class="btn pri" onclick="saveBallot()">Enregistrer</button>`);
}
function balSet(i, x) { BAL.r[i] = Math.min(9999, parseAmt(x)); sheetDirty = true; const n = $('#bal_n') || $('#dk_vn'); if (n) n.innerHTML = balNote(); }
function balAdd(i, d) { if (!BAL) return; balSet(i, String(Math.max(0, (BAL.r[i] || 0) + d))); const e = document.querySelectorAll('.bal input')[i]; if (e) e.value = BAL.r[i]; }
function balKeep() { // vrai si quelque chose a changé
  if (!BAL) return false; const { e, x, r } = BAL, cur = evById(e.id), z = cur && voteOf(cur, x.id); if (!z || JSON.stringify(voteL(z).map((_, i) => (z.r || [])[i] || 0)) === JSON.stringify(r)) return false;
  cur.votes = cur.votes.map(y => y.id === x.id ? Object.assign({}, y, { r: r.slice() }) : y); save(); return true;
}
function saveBallot() { const id = BAL.e.id; balKeep(); BAL = null; render(); openVotes(id); toast('Résultat enregistré'); }
const voteTable = V => htbl(['Question', 'Voix', 'Résultat'], V.map(x => [esc(x.q), esc(voteLine(x)) || '—', $t`<b>${esc($x(voteRes(x)[1]))}</b>`]));
const voteText = V => V.length ? $t`\n\nVotes :\n${V.map(x => `• ${x.q} : *${$x(voteRes(x)[1])}*${voteSum(x) ? ` (${voteLine(x)})` : ''}`).join('\n')}` : '';

/* ---------- Le nouveau bureau ---------- */
const BOARD = ROLES.slice(0, 4);
function openBoard() {
  const L = S.members.filter(m => memberActive(m, today())).sort(byCall), s = S.settings, now = r => (L.find(m => m.role === r) || L.find(m => m.name === (r === BOARD[0] ? s.president : r === BOARD[2] ? s.tresorier : '-')) || {}).id || '';
  if (!L.length) return toast('Ajoutez d\'abord un membre');
  sheet('Le bureau', $t`<p class="muted" style="margin:-4px 0 12px">Les noms du président et du trésorier changent aussi sur les reçus et les rapports. Les conseillers se choisissent dans leur fiche.</p>${BOARD.map((r, i) => $t`<div class="field"><label for="bo_${i}">${r}</label><select class="select" id="bo_${i}"><option value="">— Personne —</option>${memberOptions(now(r), L)}</select></div>`).join('')}
    <div class="alert wa">Un nouveau trésorier ? Faites aussi la passation : les caisses comptées ensemble, et son propre compte dans l'application (« Comptes & journal »).</div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveBoard()">Enregistrer</button>`);
}
function saveBoard() {
  const ids = BOARD.map((_, i) => v('bo_' + i)), used = ids.filter(Boolean); if (new Set(used).size < used.length) return toast('Une même personne est choisie deux fois');
  BOARD.forEach((r, i) => S.members.forEach(m => { if (m.role === r && m.id !== ids[i]) m.role = 'Membre'; })); ids.forEach((id, i) => { if (id) mById(id).role = BOARD[i]; });
  if (ids[0]) S.settings.president = mById(ids[0]).name; if (ids[2]) S.settings.tresorier = mById(ids[2]).name;
  save(); closeModal(); render(); toast('Bureau enregistré');
}

/* ---------- Le bilan à l'écran : de grandes pages, faites toutes seules ---------- */
const DECK_KEY = 'asso-famille-diapos', deckOff = () => { try { return JSON.parse(localStorage.getItem(DECK_KEY)) || []; } catch { return []; } };
let DK = null; // { L : pages, i, lock }
function slBars(L, tot) {
  const top = L.slice(0, L.length > 6 ? 5 : 6), rest = L.slice(top.length), R = rest.length ? [...top, ['Autres', { a: sum(rest, x => x[1].a) }]] : top, hi = Math.max(1, ...R.map(x => x[1].a));
  return $t`<div class="sl-bars">${R.map(([c, o]) => $t`<div><span>${esc($x(c))}</span><i><b style="width:${Math.max(1.5, o.a / hi * 100)}%"></b></i><em>${ar(o.a)}<small>${tot ? Math.round(o.a / tot * 100) + '\u00a0%' : ''}</small></em></div>`).join('')}</div>`;
}
const slRow = (l, r, s = '') => $t`<div class="sl-row"><span>${l}${s ? $t`<small>${s}</small>` : ''}</span><b>${r}</b></div>`, slTile = (l, n, c = '') => $t`<div><span>${l}</span><b class="${c}">${n}</b></div>`, slProg = r => `<i class="sl-pg"><b style="width:${Math.min(100, r * 100)}%"></b></i>`;
function slRing(n, of) { const r = 52, c = 2 * Math.PI * r, p = of ? n / of : 0; return $t`<svg class="sl-ring" viewBox="0 0 120 120" role="img" aria-label="${n} / ${of}"><circle cx="60" cy="60" r="${r}"/><circle class="v" cx="60" cy="60" r="${r}" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 60 60)"/><text x="60" y="68" text-anchor="middle">${n}/${of}</text></svg>`; }
function deckList(Y) {
  const y = yearData(Y), p = yearData(Y - 1), e = agEvent(Y), s = S.settings, out = [], add = (k, t, h) => h && out.push({ k, t, h }), names = L => L.slice(0, 12).map(m => esc(callName(m))).join(', ') + (L.length > 12 ? '…' : ''), todo = e ? evLines(e.todo) : [];
  const H2 = (t, sub) => $t`<h2>${t}</h2>${sub ? $t`<p class="sl-sub">${sub}</p>` : ''}`, dec = y.meets.flatMap(m => evLines(m.dec)), ev = yDay(y);
  add('cover', 'Couverture', $t`<div class="logo">${esc(orgInitials())}</div><p class="sl-k">${esc(s.fullName || s.name)}</p><h1>Assemblée générale</h1><p class="sl-s">Bilan de l'année ${Y}</p>${e ? $t`<p class="sl-m">${esc([fdateL(e.date), e.place && inDemo(e.place)].filter(Boolean).join(' · '))}</p>` : ''}`);
  add('todo', 'Ordre du jour', todo.length && H2('Ordre du jour') + $t`<ol class="sl-ol">${todo.map(x => $t`<li>${esc(inDemo(x))}</li>`).join('')}</ol>`);
  add('word', 'Le mot du bureau', e && e.word && H2('Le mot du bureau') + $t`<div class="sl-w">${esc(e.word).replace(/\n/g, '<br>')}</div>`);
  add('money', 'L\'argent de l\'association', H2('L\'argent de l\'association', ev) + $t`<div class="sl-big">${ar(y.fin)}</div><div class="sl-3">${slTile($t`Au 1er janvier`, ar(y.start))}${slTile('Reçu', '+ ' + ar(y.R), 'up')}${slTile('Dépensé', '− ' + ar(y.D), 'dn')}</div>${y.loans.length ? $t`<p class="sl-n sl-i">${y.loans.map(x => `<span>${$x(x.l)} : ${ar(x.n)}</span>`).join('')}</p>` : ''}${hadYear(p) && y.over ? $t`<p class="sl-n">Par rapport à ${Y - 1} : reçu ${evo(y.R, p.R)}, dépensé ${evo(y.D, p.D)}</p>` : ''}`);
  add('where', 'Où est l\'argent', y.fin && H2('Où est l\'argent', ev) + $t`<div class="sl-rows">${accounts().map(a => slRow(esc(a.name), ar(balanceAt(y.to, a.id)))).join('')}</div>`);
  add('in', 'D\'où vient l\'argent', y.R && H2('D\'où vient l\'argent', $t`${ar(y.R)} reçus en ${Y}`) + slBars(y.rc, y.R));
  add('out', 'À quoi il a servi', y.D && H2('À quoi il a servi', $t`${ar(y.D)} dépensés en ${Y}`) + slBars(y.dc, y.D));
  add('months', 'Mois par mois', (y.R || y.D) && H2('Mois par mois') + $t`<div class="legend">${SERIES.map(x => $t`<span><i style="background:${x.color}"></i>${x.name}</span>`).join('')}</div><div class="chart" id="dk-ch"></div>`);
  add('aid', 'Solidarité', y.aids.length && H2('Solidarité', $t`${sum(y.aids, a => a.n)} aide(s) versée(s) en ${Y}`) + $t`<div class="sl-big">${ar(sum(y.aids, a => a.a))}</div><div class="sl-rows">${y.aids.slice(0, 7).map(a => slRow(esc($x(a.l)), ar(a.a), $t`${a.n} fois`)).join('')}</div>`);
  add('acts', 'Nos activités', y.acts.length && H2('Nos activités') + $t`<div class="sl-rows">${y.acts.slice(0, 7).map(a => slRow(esc(inDemo(a.t)), ar(a.got), a.m ? $t`${ar(a.a)} par mois` : $t`${a.n}/${a.of} ont payé`) + (a.exp ? slProg(a.got / a.exp) : '')).join('')}</div>`);
  add('dues', 'Les cotisations', y.pay.length && H2('Les cotisations', ev) + $t`<div class="sl-2">${slRing(y.cot, y.pay.length)}<div><p class="sl-t">${$t`${y.cot} personne(s) sur ${y.pay.length} sont à jour`}</p>${y.dues ? $t`<p class="sl-n">Reste à recevoir, avec les activités : ${ar(y.dues)}</p>` : $t`<p class="sl-n">Merci à tous !</p>`}</div></div>`);
  add('people', 'La famille', H2('La famille', $t`${y.act.length} membre(s) ${ev}`) + $t`<div class="sl-rows">${S.members.length > y.act.length ? slRow('Dans l\'arbre familial', S.members.length) : ''}${y.came.length ? slRow('Bienvenue', y.came.length, names(y.came)) : ''}${y.born.length ? slRow('Naissances', y.born.length, names(y.born)) : ''}${y.gone.length ? slRow('Partis', y.gone.length) : ''}</div>${y.dead.length ? $t`<p class="sl-mem">Nous nous souvenons de ${names(y.dead)}</p>` : ''}`);
  add('dec', 'Ce que nous avons décidé', dec.length && H2('Ce que nous avons décidé') + $t`<ol class="sl-ol">${dec.slice(-7).map(x => $t`<li>${esc(inDemo(x))}</li>`).join('')}</ol>`);
  add('debts', 'Dettes et prêts', (y.owed || y.lent) && H2('Dettes et prêts', ev) + $t`<div class="sl-3">${slTile('L\'association doit', ar(y.owed), y.owed ? 'dn' : '')}${slTile('Reste vraiment', ar(y.fin - y.owed))}${slTile('Prêté, à récupérer', ar(y.lent))}</div>`);
  add('goals', 'Nos projets', openGoals().length && H2('Nos projets') + $t`<div class="sl-rows">${openGoals().slice(0, 5).map(g => { const st = gState(g); return slRow(esc(inDemo(g.title)), pct(st.rate), $t`${ar(st.reach)} sur ${ar(g.amount)} · ${gWhen(g)}`) + slProg(st.rate); }).join('')}</div>`);
  if (Y >= +today().slice(0, 4) - 1 && fcReady()) { const f = forecast(), bad = f.rows.find(r => r.end < 0); add('next', 'Les 12 prochains mois', H2('Les 12 prochains mois', 'Une estimation, à partir de nos opérations') + $t`<div class="chart line" id="dk-fc"></div><p class="sl-t">${bad ? $t`L'argent pourrait manquer ${inYm(bad.ym)}.` : $t`Dans 12 mois : environ ${arN(f.end)}`}</p>`); }
  for (const x of e && e.votes || []) add('v:' + x.id, x.q, 'vote');
  add('end', 'Merci', $t`<div class="logo">${esc(orgInitials())}</div><h1>Merci à tous</h1><p class="sl-s">${esc(s.name)}</p>`);
  return out;
}
function openDeck(k) {
  const Y = agY(), off = deckOff(), L = deckList(Y).filter(x => !off.includes(x.k)); if (!L.length) return toast('Toutes les pages sont cachées : choisissez-en au moins une'); closeModal();
  viewer('deck', $t`<div class="dk-p"><i id="dk_p"></i></div><div class="dk-b" id="dk_b"></div><div class="dk-f"><button onclick="viewerOff()">${ic('x')}<span>Fermer</span></button><span id="dk_n"></span>${document.documentElement.requestFullscreen ? $t`<button onclick="deckFull()" aria-label="Plein écran">${ic('full')}</button>` : ''}<button onclick="deckGo(-1)" aria-label="Page précédente">${ic('prev')}</button><button data-first onclick="deckGo(1)" aria-label="Page suivante">${ic('next')}</button></div>`, deckEnd);
  DK = { L, i: Math.max(0, L.findIndex(x => x.k === k)), Y, at: Date.now() }; deckShow(); deckWake();
  const b = $('#dk_b'); let x0 = null, y0 = 0; b.addEventListener('touchstart', t => { x0 = t.touches.length === 1 ? t.touches[0].clientX : null; y0 = t.touches[0].clientY; }, { passive: true });
  b.addEventListener('touchend', t => { if (x0 === null) return; const dx = t.changedTouches[0].clientX - x0, dy = t.changedTouches[0].clientY - y0; if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) deckGo(dx < 0 ? 1 : -1); });
  b.addEventListener('click', t => { if (t.target.closest('button,input,.chart')) return; deckGo(t.clientX < innerWidth / 3 ? -1 : 1); });
}
// Pendant la présentation, l'écran ne s'éteint pas et l'application ne se verrouille pas toute seule (deux heures au plus)
function deckWake() { if (DK && !document.hidden && navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { if (DK) DK.lock = w; else w.release(); }).catch(() => 0); }
document.addEventListener('visibilitychange', deckWake);
setInterval(() => { if (DK && !document.hidden && Date.now() - DK.at < 72e5) lastAct = Date.now(); }, 15000);
function deckEnd() { const w = DK && DK.lock; deckVote(); DK = null; if (w) w.release().catch(() => 0); if (document.fullscreenElement) document.exitFullscreen().catch(() => 0); if (page === 'assemblee') render(); }
function deckVote() { if (BAL && !modalOpen()) { if (can('activities')) balKeep(); BAL = null; } }
function deckGo(d) { if (!DK) return; const i = Math.max(0, Math.min(DK.L.length - 1, DK.i + d)); if (i === DK.i) return; deckVote(); DK.i = i; deckShow(d); }
function deckFull() { if (document.fullscreenElement) document.exitFullscreen(); else $('#viewer').requestFullscreen().catch(() => toast('Le plein écran n\'est pas possible sur cet appareil')); }
function deckShow(d = 0) {
  const x = DK.L[DK.i], b = $('#dk_b'), e = agEvent(DK.Y); let h = x.h;
  if (h === 'vote') { const z = voteOf(e, x.k.slice(2)); BAL = { e, x: z, r: voteL(z).map((_, i) => (z.r || [])[i] || 0) }; h = $t`<p class="sl-k">Vote</p><h2>${esc(z.q)}</h2><div class="sl-v ${can('activities') ? '' : 'ro'}">${balRows()}</div><p class="sl-n" id="dk_vn">${balNote()}</p>`; }
  b.innerHTML = `<section class="sl sl-${x.k.replace(/:.*/, '')} ${d ? d > 0 ? 'fwd' : 'bwd' : ''}">${h}</section>`; b.scrollTop = 0; $('#dk_n').textContent = `${DK.i + 1} / ${DK.L.length}`; $('#dk_p').style.width = (DK.i + 1) / DK.L.length * 100 + '%';
  const H = Math.max(150, Math.min(520, innerHeight * (innerHeight < 480 ? .42 : .5)));
  if (x.k === 'months') { chartData['dk-ch'] = { h: H }; drawChart('dk-ch', monthlyRows(`${DK.Y}-01`, 12), SERIES); }
  if (x.k === 'next') { fcLine('dk-fc').h = H; drawLine('dk-fc', H); }
}
document.addEventListener('keydown', e => {
  const on = s => e.target.closest && e.target.closest(s); if (!DK || !viewerOn() || on('input')) return; const k = e.key, go = ['ArrowRight', 'PageDown', 'ArrowDown', ' '].includes(k) ? 1 : ['ArrowLeft', 'PageUp', 'ArrowUp'].includes(k) ? -1 : 0;
  if (go) { if (k === ' ' && on('button')) return; e.preventDefault(); deckGo(go); } else if (k === 'Home') deckGo(-99); else if (k === 'End') deckGo(99); else if (k === 'f' || k === 'F') deckFull();
});
function openDeckSet() {
  const off = deckOff();
  sheet('Pages à montrer', $t`<p class="muted" style="margin:-4px 0 10px">Décochez ce que vous ne voulez pas montrer. Les pages sans rien à dire n'apparaissent pas. Le choix reste sur cet appareil.</p><div class="pick" style="margin:0">${deckList(agY()).map(x => $t`<label class="prow"><span><b>${esc($x(x.t))}</b></span><input type="checkbox" class="switch" value="${esc(x.k)}" ${off.includes(x.k) ? '' : 'checked'} onchange="deckPick()"></label>`).join('')}</div>`,
    $t`<button class="btn sec" onclick="closeModal()">Fermer</button><button class="btn pri" onclick="openDeck()">${ic('play')} Présenter</button>`);
}
function deckPick() { const seen = [...document.querySelectorAll('#sheet .switch')], keep = deckOff().filter(k => !seen.some(e => e.value === k)); localStorage.setItem(DECK_KEY, JSON.stringify([...keep, ...seen.filter(e => !e.checked).map(e => e.value)])); sheetDirty = false; }

/* ---------- Le bilan de l'année : document à imprimer, Excel, WhatsApp ---------- */
Rep.annuel = () => {
  const Y = agY(), y = yearData(Y), p = yearData(Y - 1), old = hadYear(p), e = agEvent(Y), aN = sum(y.aids, a => a.n), aA = sum(y.aids, a => a.a), res = y.R - y.D, f = fcReady() && Y >= +today().slice(0, 4) - 1 ? forecast() : null, names = L => L.map(m => esc(callName(m))).join(', ');
  const cats = (a, b) => [...new Set([...a.map(x => x[0]), ...b.map(x => x[0])])].map(c => { const g = L => (L.find(x => x[0] === c) || [0, { a: 0 }])[1].a; return [c, g(b), g(a)]; }).sort((x, z) => z[2] - x[2] || z[1] - x[1]);
  const cmpT = (a, b, A, B) => old ? htbl(['Nature', `${Y - 1} (Ar)·`, `${Y} (Ar)·`, 'Évolution·'], cats(a, b).map(([c, u, w]) => [esc(c), num(u), num(w), evo(w, u)]), ['Total', num(B), num(A), evo(A, B)]) : htbl(['Nature', `${Y}·`, 'Part·'], a.map(([c, o]) => [esc(c), ar(o.a), A ? Math.round(o.a / A * 100) + '\u00a0%' : '']), ['Total', ar(A), '']);
  const mR = monthlyRows(`${Y}-01`, 12).filter((_, i) => `${Y}-${pad(i + 1)}` <= ymOf(y.to)), dec = y.meets.filter(m => evLines(m.dec).length), votes = y.meets.flatMap(m => (m.votes || []).filter(voteSum)), late = e && e.date > y.to && e.date <= today() ? e : null, lV = late ? (late.votes || []).filter(voteSum) : [], lD = late ? evLines(late.dec) : [], note = x => $t`<p style="font-size:calc(12px*var(--fs));color:#666;margin-top:6px">${x}</p>`;
  const brief = $t`En ${Y}, l'association a reçu ${ar(y.R)} et dépensé ${ar(y.D)}.` + ' ' + (res >= 0 ? $t`Elle a gardé ${ar(res)}.` : $t`Elle a dépensé ${ar(-res)} de plus que ce qu'elle a reçu.`) + (aN ? ' ' + $t`Elle a versé ${aN} aide(s) à ses membres, pour ${ar(aA)}.` : '') + ' ' + $t`Elle compte ${y.act.length} membre(s), dont ${y.upd} à jour de tout.`;
  const body = (y.over ? '' : $t`<div class="alert wa" style="margin:0 0 12px">L'année n'est pas finie : ce bilan s'arrête au ${fdateL(y.to)}.</div>`) + kpis([[cap(yDay(y)), ar(y.fin)], ['Reçu', ar(y.R), 'good'], ['Dépensé', ar(y.D)], ['Aides versées', ar(aA)]]) + $t`<p style="margin:4px 0 12px">${brief}</p>
    ${e && e.word ? $t`<h4>Le mot du bureau</h4><p style="white-space:pre-line">${esc(e.word)}</p>` : ''}
    <h4>D'où vient l'argent</h4>${cmpT(y.rc, p.rc, y.R, p.R)}<h4>À quoi il a servi</h4>${cmpT(y.dc, p.dc, y.D, p.D)}
    <h4>Mois par mois</h4>${htbl(['En ariary', 'Entrées·', 'Sorties·', 'Reste à la fin du mois·'], mR.map((r, i) => [esc(cap(r.full.replace(` ${Y}`, ''))), num(r.v[0]), num(r.v[1]), num(balanceAt(minD(monthEnd(`${Y}-${pad(i + 1)}`), y.to)))]), ['Total', num(y.R), num(y.D), num(y.fin)])}
    <h4>Où est l'argent</h4>${htbl(['Caisse', $t`1er janvier·`, `${fdate(y.to)}·`], accounts().map(a => [esc(a.name), ar(balanceAt(dayBefore(y.from), a.id) + sum(S.tx.filter(t => isOpening(t) && t.account === a.id && t.date >= y.from && t.date <= y.to))), ar(balanceAt(y.to, a.id))]), ['Total', ar(y.start), ar(y.fin)])}
    ${y.aids.length ? $t`<h4>Solidarité</h4>${htbl(['Événement', 'Aides·', 'Montant·'], y.aids.map(a => [esc(a.l), a.n, ar(a.a)]), ['Total', aN, ar(aA)])}` : ''}
    ${y.acts.length ? $t`<h4>Activités</h4>${htbl(['Activité', 'Reçu·', 'Dépensé·'], y.acts.map(a => [$t`<b>${esc(inDemo(a.t))}</b><br><small>${a.m ? $t`${ar(a.a)} par mois` : $t`${ar(a.a)} par membre` + ' · ' + $t`${a.n}/${a.of} ont payé`}</small>`, ar(a.got), ar(a.spent)]))}` : ''}
    <h4>Membres</h4>${htbl(['', 'Nombre·', 'Noms'], [['Membres actifs', y.act.length, ''], ['Arrivés dans l\'année', y.came.length, names(y.came)], ['Partis', y.gone.length, names(y.gone)], ['À jour de cotisation', `${y.cot} / ${y.pay.length}`, ''], ['Reste à recevoir, avec les activités', ar(y.dues), '']])}${y.dead.length ? $t`<p style="margin-top:8px">Nous nous souvenons de <b>${names(y.dead)}</b>.</p>` : ''}
    ${y.owed || y.lent || y.loans.length ? $t`<h4>Dettes et prêts</h4>${htbl(['', 'Montant·'], [...y.loans.map(x => [x.l, ar(x.n)]), ['L\'association doit', ar(y.owed)], [$t`<b>Reste vraiment</b>`, $t`<b>${ar(y.fin - y.owed)}</b>`], ['Prêté, à récupérer', ar(y.lent)]])}` : ''}
    ${openGoals().length ? $t`<h4>Projets</h4>${goalTable(openGoals())}` : ''}
    ${dec.length ? $t`<h4>Décisions de l'année</h4>${htbl(['Date', 'Décision'], dec.flatMap(m => evLines(m.dec).map((x, i) => [i ? '' : fdate(m.date), esc(inDemo(x))])))}` : ''}${votes.length ? $t`<h4>Votes</h4>${voteTable(votes)}` : ''}
    ${lV.length || lD.length ? $t`<h4>Assemblée générale du ${fdateL(late.date)}</h4>${lV.length ? voteTable(lV) : ''}${lD.length ? $t`<ol style="margin:10px 0 0 20px">${lD.map(x => $t`<li>${esc(inDemo(x))}</li>`).join('')}</ol>` : ''}` : ''}
    ${f ? $t`<h4>Les 12 prochains mois</h4>${htbl(['', 'Estimation·'], [['Entrées prévues', arN(f.ti)], ['Sorties prévues', arN(f.to)], [$t`<b>Dans 12 mois</b>`, $t`<b>${arN(f.end)}</b>`]])}${f.low.end < 0 ? $t`<p class="late">${$t`L'argent pourrait manquer ${inYm(f.rows.find(r => r.end < 0).ym)}.`}</p>` : ''}${note('C\'est une estimation, à partir des opérations déjà faites.')}` : ''}
    <div class="stmt">Arrêté le présent bilan à un solde de <b>${ar(y.fin)}</b> (${arLettres(y.fin)}) ${yDay(y)}.</div>`;
  const cR = (a, b, A, B) => [H(['Nature', String(Y - 1), String(Y)]), ...cats(a, b).map(([c, u, w]) => [c, XM(u), XM(w)]), [XB('Total'), XMB(B), XMB(A)], []];
  const rows = [...xhead($t`Bilan de l'année ${Y}`), H(['Indicateur', 'Montant']), ['Solde au 1er janvier', XM(y.start)], ['Reçu', XM(y.R)], ['Dépensé', XM(y.D)], ...y.loans.map(x => [x.l, XM(x.n)]), [XB('Solde'), XMB(y.fin)], ['L\'association doit', XM(y.owed)], ['Prêté, à récupérer', XM(y.lent)], [], H(['D\'où vient l\'argent']), ...cR(y.rc, p.rc, y.R, p.R), H(['À quoi il a servi']), ...cR(y.dc, p.dc, y.D, p.D), H(['Mois', 'Entrées', 'Sorties']), ...mR.map(r => [r.full, XM(r.v[0]), XM(r.v[1])]), [], H(['Activité', 'Reçu', 'Dépensé']), ...y.acts.map(a => [inDemo(a.t), XM(a.got), XM(a.spent)]), [], H(['Solidarité', 'Aides', 'Montant']), ...y.aids.map(a => [a.l, a.n, XM(a.a)])];
  const text = $t`*${S.settings.name} — Bilan de l'année ${Y}*\n${brief}\n\nArgent ${yDay(y)} : *${ar(y.fin)}*\n\nD'où vient l'argent :\n${y.rc.slice(0, 6).map(([c, o]) => `• ${$x(c)} : ${ar(o.a)}`).join('\n')}\n\nÀ quoi il a servi :\n${y.dc.slice(0, 6).map(([c, o]) => `• ${$x(c)} : ${ar(o.a)}`).join('\n')}` + (y.owed ? $t`\n\nL'association doit : ${ar(y.owed)}` : '') + (openGoals().length ? $t`\n\nNos projets :\n${openGoals().map(g => `• ${inDemo(g.title)} : ${pct(gState(g).rate)}`).join('\n')}` : '') + voteText([...votes, ...lV]);
  return { title: $t`Bilan de l'année ${Y}`, sub: y.over ? $t`Du 1er janvier au 31 décembre ${Y}` : $t`Du 1er janvier au ${fdateL(y.to)}`, body, sheets: [{ name: 'Bilan', cols: [44, 18, 18], rows }], text, sign: true };
};
REPORTS.unshift(['annuel', 'Bilan de l\'année', 'Pour l\'assemblée générale', 'podium']);
