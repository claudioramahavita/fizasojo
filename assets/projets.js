/* ===== Projets (argent mis de côté, participation demandée) et prévisions sur 12 mois =====
   S.goals : { id, title, amount, date, note, done }   un projet, ce qu'il doit coûter et pour quand
   S.puts  : { id, goal, date, a, by }                 argent mis de côté (a > 0) ou repris (a < 0)
   Mettre de côté ne fait bouger aucune caisse : l'argent y reste, mais il ne compte plus dans « l'argent libre ».
   Une activité (c.goal) ou une dépense (t.goal) peut être liée à un projet : ce qui est reçu et payé est alors compté. */
'use strict';
Object.assign(IC, {
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  trend: '<path d="M3.5 17.5 9 12l4 3.5 7.5-8"/><path d="M15.5 7.5h5v5"/>'
});
PAGES.splice(PAGES.findIndex(p => p[0] === 'rapports') + 1, 0, ['projets', 'Projets et prévisions', 'target']);

/* ---------- Où en est un projet ---------- */
const gById = id => S.goals.find(g => g.id === id), gCols = g => S.collectes.filter(c => c.goal === g.id), gPuts = g => S.puts.filter(p => p.goal === g.id);
function gTx(g) { const C = new Set(gCols(g).map(c => c.id)); return S.tx.filter(t => t.type !== 'tr' && !isLoan(t) && (t.goal === g.id || C.has(t.collecte))); }
function gState(g) {
  const memo = idx().ob, key = 'g|' + g.id; if (memo.has(key)) return memo.get(key);
  const L = gTx(g), put = sum(gPuts(g), p => p.a), got = sum(L.filter(t => t.type === 'in')), spent = sum(L.filter(t => t.type === 'out')), have = put + got, reach = Math.max(have, spent);
  const st = { put, got, spent, have, reach, left: g.done ? 0 : Math.max(0, have - spent), miss: Math.max(0, g.amount - reach), rate: g.amount ? Math.min(1, reach / g.amount) : 0 };
  memo.set(key, st); return st;
}
const gBy = (a, b) => cmp(a.date || FAR, b.date || FAR) || cmp(a.title, b.title);
const openGoals = () => S.goals.filter(g => !g.done).sort(gBy);
const asideTotal = () => sum(openGoals(), g => gState(g).left), freeMoney = () => balanceAt(today()) - owedTotal() - asideTotal();
const up1000 = n => Math.ceil(n / 1000) * 1000, near = n => Math.round(n / 1000) * 1000, arN = n => (n < 0 ? '−\u00a0' : '') + ar(Math.abs(near(n))), pct = r => Math.floor(r * 100 + 1e-9) + '\u00a0%';
const gPayers = () => S.members.filter(m => memberActive(m, today()) && !m.exemptCollectes).length;
// Ce qu'il faut mettre de côté chaque mois, ou demander à chacun, pour arriver à temps
function gPace(g) {
  const st = gState(g); if (!st.miss || g.done) return null;
  const n = g.date ? Math.max(1, ymDiff(ymOf(today()), ymOf(g.date))) : 0, pay = gPayers();
  return { n, late: !!g.date && g.date < today(), month: n ? up1000(st.miss / n) : 0, each: pay ? up1000(st.miss / pay) : 0, pay };
}
const gWhen = g => g.done ? $t`Réalisé le ${fdateL(g.done)}` : g.date ? $t`Pour ${ymLabel(ymOf(g.date), true)}` : $x('Sans date');
const goalTable = L => htbl(['Projet', 'Prévu·', 'Réuni·'], L.map(g => { const st = gState(g); return [$t`<b>${esc(inDemo(g.title))}</b><br><small>${pct(st.rate)} · ${gWhen(g)}</small>`, ar(g.amount), ar(st.reach)]; }));
function gHint(g) {
  const st = gState(g), p = gPace(g); if (g.done) return $t`Dépensé : ${ar(st.spent)} sur ${ar(g.amount)} prévus`;
  if (!st.miss) return $x('La somme est réunie.');
  if (p.late || p.n <= 1 || !p.each) return (p.late ? $x('La date est passée.') + ' ' : '') + (p.each ? $t`Il manque ${ar(st.miss)}, soit une participation de ${ar(p.each)} par membre.` : $t`Il manque ${ar(st.miss)}.`);
  return $t`Il manque ${ar(st.miss)}. Pour arriver à temps : ${ar(p.month)} par mois, ou une participation de ${ar(p.each)} par membre.`;
}
const gBar = g => { const st = gState(g); return $t`<div class="prog ${st.miss ? '' : 'g'}"><i style="width:${Math.max(st.rate * 100, st.reach ? 2 : 0)}%"></i></div>`; };
const gCard = g => { const st = gState(g); return $t`<div class="card goal" onclick="if(!event.target.closest('button'))showGoal('${g.id}')"><div class="card-h"><div><h3>${esc(inDemo(g.title))}</h3><div class="sub">${gWhen(g)}</div></div><span class="pill ${g.done || !st.miss ? 'ok' : 'go'}">${g.done ? 'Réalisé' : pct(st.rate)}</span></div>
  ${g.done ? '' : $t`${gBar(g)}<div class="goal-n"><b>${ar(st.reach)}</b> <span class="muted">sur ${ar(g.amount)}</span></div>`}<p class="small muted">${gHint(g)}</p>
  ${g.done ? '' : $t`<div class="actions-row"><button class="btn sec sm" onclick="openPut('${g.id}')">${ic('coins')} Mettre de côté</button>${st.miss ? $t`<button class="btn sec sm" onclick="goalAsk('${g.id}')">${ic('users')} Demander une participation</button>` : $t`<button class="btn sec sm" onclick="goalPay('${g.id}')">${ic('up')} Payer une dépense</button>`}</div>`}</div>`; };

/* ---------- La page ---------- */
Pages.projets = () => {
  const cash = balanceAt(today()), aside = asideTotal(), due = owedTotal(), free = cash - aside - due, L = openGoals(), done = S.goals.filter(g => g.done).sort((a, b) => cmp(b.done, a.done));
  const minus = n => (n ? '− ' : '') + ar(n);
  return head('Projets et prévisions', 'Ce que vous voulez réaliser, et l\'argent des 12 prochains mois', $t`<button class="btn sec" onclick="openReport('previsions')">${ic('file')} Rapport</button><button class="btn pri" onclick="openGoal()">${ic('plus')} Nouveau projet</button>`) + $t`
  <div class="card eq"><div><span>Argent en caisse</span><b>${ar(cash)}</b></div><div><span>Mis de côté pour les projets</span><b>${minus(aside)}</b></div><div><span>L'association doit</span><b class="${due ? 'bad' : ''}">${minus(due)}</b></div><div class="tot"><span>Argent libre</span><b class="${free < 0 ? 'bad' : ''}">${ar(free)}</b></div></div>
  <div class="actions-row mob"><button class="btn pri" onclick="openGoal()">${ic('plus')} Nouveau projet</button><button class="btn sec" onclick="openReport('previsions')">${ic('file')} Rapport</button></div>
  ${L.length ? $t`<div class="grid g2 goals">${L.map(gCard).join('')}</div>` : $t`<div class="card" style="margin-bottom:16px"><div class="empty" style="padding:14px 12px 16px"><b style="color:var(--ink)">Quel est votre prochain projet ?</b><br>Un tombeau à refaire, une grande fête, une réserve pour les coups durs : notez la somme, puis avancez pas à pas.</div><div class="grid" style="gap:8px">${choiceBtn('openGoal()', 'target', 'Préparer un projet ou une grosse dépense', 'Une somme et une date : l\'application dit combien mettre de côté chaque mois')}${choiceBtn("openGoal('',{reserve:1})", 'heart', 'Garder une réserve pour les aides', 'De l\'argent qu\'on ne touche pas, pour pouvoir toujours aider')}</div></div>`}
  ${fcCard()}${simCard()}
  ${done.length ? $t`<div class="card-h" style="margin:22px 0 10px"><h3>Projets réalisés</h3></div><div class="grid g2 goals">${done.slice(0, 6).map(gCard).join('')}</div>` : ''}`;
};

/* ---------- Créer, voir, terminer un projet ---------- */
function openGoal(id, pre = {}) {
  const g = id ? gById(id) : Object.assign({ title: '', amount: 0, date: '', note: '' }, pre.reserve && { title: $x('Réserve pour les aides'), amount: 3 * Math.max(0, ...S.settings.aides.map(a => a.amount || 0)) }); if (!g) return;
  sheet(id ? 'Modifier le projet' : 'Nouveau projet', $t`
    <div class="field"><label for="g_t">Projet ou dépense prévue *</label><input class="input" id="g_t" value="${esc(inDemo(g.title))}" placeholder="Ex : Construire le tombeau"></div>
    ${amountField('g_a', g.amount, 'Combien faut-il réunir ? (Ar) *')}
    <div class="field"><label for="g_d">Pour quand ? (facultatif)</label><input class="input" type="date" id="g_d" value="${g.date || ''}"><div class="hint">Avec une date, l'application calcule combien mettre de côté chaque mois et le compte dans les prévisions.</div></div>
    <div class="field"><label for="g_n">Précision (facultatif)</label><input class="input" id="g_n" value="${esc(inDemo(g.note || ''))}"></div>`,
    $t`${id ? $t`<button class="btn danger" style="margin-right:auto" onclick="delGoal('${id}')">${ic('trash')} Supprimer</button>` : ''}<button class="btn sec" onclick="${id ? `showGoal('${id}')` : 'closeModal()'}">Annuler</button><button class="btn pri" onclick="saveGoal('${id || ''}')">Enregistrer</button>`);
}
const vd = (id, old) => { const s = (v(id) || '').trim(); return old && s === inDemo(old).trim() ? old : s; }; // un texte de l'exemple, affiché traduit et laissé tel quel, garde sa forme d'origine
function saveGoal(id) {
  const was = id ? gById(id) : null, o = { title: vd('g_t', was && was.title), amount: parseAmt(v('g_a')), date: v('g_d') || '', note: vd('g_n', was && was.note) };
  if (!o.title) return toast('Donnez un nom au projet'); if (!o.amount) return toast('Indiquez la somme à réunir');
  const g = was ? Object.assign(was, o) : Object.assign({ id: uid(), at: today() }, o); if (!was) S.goals.push(g);
  save(); render(); showGoal(g.id); toast(was ? 'Projet modifié' : 'Projet enregistré');
}
function delGoal(id) {
  const g = gById(id); if (gCols(g).length || S.tx.some(t => t.goal === id) || S.debts.some(d => d.goal === id)) return toast('Des opérations sont liées à ce projet : terminez-le plutôt');
  if (confirm($x('Supprimer ce projet ? L\'argent mis de côté redevient libre.'))) withUndo('Projet supprimé', () => { S.goals = S.goals.filter(x => x.id !== id); S.puts = S.puts.filter(p => p.goal !== id); });
}
function showGoal(id) {
  const g = gById(id); if (!g) return; const st = gState(g), cols = gCols(g), line = (l, n, c = '') => $t`<div class="ds"><span>${l}</span><b class="${c}">${ar(n)}</b></div>`;
  const H = [...gPuts(g).map(p => ({ d: p.date, l: p.a > 0 ? $x('Mis de côté') : $x('Repris'), s: p.by, a: p.a, c: p.a > 0 ? 'good' : 'bad', go: '' })), ...gTx(g).map(t => ({ d: t.date, l: $x(t.label), s: [t.ref, t.payee].filter(Boolean).join(' · '), a: t.type === 'in' ? t.amount : -t.amount, c: t.type === 'in' ? 'good' : '', go: `showReceipt('${t.id}')` }))].sort((a, b) => cmp(b.d, a.d));
  sheet(esc(inDemo(g.title)), $t`<div style="margin:-4px 0 12px;display:flex;gap:4px 8px;align-items:center;flex-wrap:wrap"><span class="muted">${gWhen(g)}</span><span class="pill xs ${g.done || !st.miss ? 'ok' : 'go'}">${g.done ? 'Réalisé' : pct(st.rate)}</span></div>
    ${g.note ? $t`<p style="margin-bottom:12px">${esc(inDemo(g.note))}</p>` : ''}${gBar(g)}<p class="small" style="margin:8px 0 14px">${gHint(g)}</p>
    <div class="actions-row" style="margin-bottom:14px">${g.done ? $t`<button class="btn sec sm" onclick="goalAgain('${id}')">${ic('sync')} Rouvrir le projet</button>` : $t`<button class="btn sec sm" onclick="openPut('${id}')">${ic('coins')} Mettre de côté</button>${st.put > 0 && st.left > 0 ? $t`<button class="btn sec sm" onclick="openPut('${id}',1)">${ic('down')} Reprendre</button>` : ''}<button class="btn sec sm" onclick="goalAsk('${id}')">${ic('users')} Demander une participation</button><button class="btn sec sm" onclick="goalPay('${id}')">${ic('up')} Payer une dépense</button>`}<button class="btn sec sm" onclick="shareText(goalText('${id}'),'Projet')">${ic('msg')} WhatsApp</button></div>
    <div class="prev">${line('Prévu', g.amount)}${line('Mis de côté', st.put)}${cols.length || st.got ? line('Participations reçues', st.got) : ''}${line('Déjà dépensé', st.spent)}${g.done ? '' : line('Encore de côté', st.left, 'good') + line('Il manque', st.miss, st.miss ? 'bad' : '')}</div>
    ${cols.map(c => { const s = collecteStatus(c); return $t`<div class="prow tap" onclick="openCollecteDetail('${c.id}')"><span><b>${esc($x(c.title))}</b><small>${$t`${s.payers}/${s.members.length} ont payé`} · ${fdate(c.date)}</small></span><span class="p-end"><b class="num">${ar(s.received)}</b></span></div>`; }).join('')}
    ${H.length ? $t`<h4 style="margin:16px 0 6px">Historique</h4><div class="pick" style="margin:0">${H.slice(0, 40).map(h => $t`<div class="prow ${h.go ? 'tap' : ''}" ${h.go ? `onclick="${h.go}"` : ''}><span><b>${esc(h.l)}</b><small>${fdate(h.d)}${h.s ? ' · ' + esc(h.s) : ''}</small></span><b class="num nowrap ${h.c}">${arS(h.a)}</b></div>`).join('')}</div>` : ''}`,
    $t`<button class="btn sec" style="margin-right:auto" onclick="openGoal('${id}')">${ic('edit')} Modifier</button>${g.done ? '' : $t`<button class="btn sec" onclick="openGoalEnd('${id}')">${ic('check')} C'est réalisé</button>`}<button class="btn pri" onclick="closeModal()">Fermer</button>`);
}
function goalText(id) {
  const g = gById(id), st = gState(g), n = Math.round(st.rate * 10);
  return $t`*${S.settings.name}* — Projet\n*${inDemo(g.title)}*\n${gWhen(g)}\n\n${'🟩'.repeat(n) + '⬜'.repeat(10 - n)} ${pct(st.rate)}\nRéuni : *${ar(st.reach)}* sur ${ar(g.amount)}` + (g.done ? $t`\nC'est réalisé. Merci à tous !` : '\n' + gHint(g)) + (g.note ? '\n\n' + inDemo(g.note) : '');
}

/* ---------- Mettre de côté, reprendre ---------- */
function openPut(id, back) {
  const g = gById(id); if (!g || g.done) return; const st = gState(g), p = gPace(g), free = Math.max(0, freeMoney()), S1 = [];
  if (!back) { if (p && p.month && p.month < st.miss) S1.push([p.month, 'Le montant du mois']); if (st.miss) S1.push([st.miss, 'Tout ce qui manque']); if (free && free < (st.miss || free + 1)) S1.push([Math.floor(free / 1000) * 1000, 'Tout l\'argent libre']); }
  else S1.push([Math.min(st.left, st.put), 'Tout reprendre']);
  sheet(back ? 'Reprendre de l\'argent mis de côté' : 'Mettre de l\'argent de côté', $t`<div class="alert wa" style="margin-top:0">${back ? $t`Cet argent redevient libre. Aucune caisse ne change.` : $t`Aucune caisse ne change : l'argent reste où il est, mais il est réservé pour <b>${esc(inDemo(g.title))}</b>.`}</div>
    ${amountField('u_a', 0)}<div class="chips" style="margin:-4px 0 12px">${S1.filter(([n]) => n > 0).map(([n, l]) => $t`<button type="button" onclick="$('#u_a').value=num(${n});fmtAmt($('#u_a'))">${l} · ${ar(n)}</button>`).join('')}</div>
    <div class="field"><label for="u_d">Date</label><input class="input" type="date" id="u_d" value="${today()}"></div><div class="prev" id="u_p"></div>`,
    $t`<button class="btn sec" onclick="showGoal('${id}')">Annuler</button><button class="btn pri" onclick="savePut('${id}',${back ? 1 : 0})">Enregistrer</button>`);
  const draw = () => { const a = parseAmt(v('u_a')) * (back ? -1 : 1), f = freeMoney(), l = (t, x, y) => $t`<div class="mv"><div><b>${t}</b><span class="small muted">${ar(x)} → <b class="${y < 0 ? 'bad' : ''}">${ar(y)}</b></span></div></div>`; $('#u_p').innerHTML = $t`<div class="l">Effet</div>${l('Mis de côté pour ce projet', st.left, st.left + a)}${l('Argent libre', f, f - a)}${a > 0 && f - a < 0 ? $t`<div class="alert ko" style="margin:8px 0 0">Vous réservez plus que l'argent libre. Vérifiez le montant.</div>` : ''}`; };
  $('#u_a').addEventListener('amount', draw); draw();
}
function savePut(id, back) {
  const g = gById(id), a = parseAmt(v('u_a')), st = gState(g); if (!a) return toast('Saisissez un montant');
  if (back && a > Math.min(st.left, st.put)) return toast($t`Au plus ${ar(Math.min(st.left, st.put))}`);
  if (!back && freeMoney() - a < 0 && !confirm($x('Vous réservez plus que l\'argent libre. Enregistrer quand même ?'))) return;
  S.puts.push({ id: uid(), goal: id, date: v('u_d') || today(), a: back ? -a : a, by: (curUser() || {}).name || '' }); save(); render(); showGoal(id); toast(back ? 'Argent repris' : 'Argent mis de côté');
}
// Une participation demandée aux membres devient une activité : qui a payé, rappels et reçus fonctionnent comme d'habitude
function goalAsk(id) { const g = gById(id), p = gPace(g), t = today(); openCollecte('', { goal: id, title: inDemo(g.title), amount: p ? p.each : 0, date: g.date && g.date > t ? g.date : dayAdd(t, 60) }); }
function goalPay(id) { const g = gById(id); openTx('out', '', { goal: id }); const e = $('#t_col'); if (e) e.value = 'g:' + id; const l = $('#t_lab'); if (l && !l.value) l.value = inDemo(g.title) + ' — '; const c = $('#t_cat'); if (c) c.value = 'Dépense d\'activité'; }
function openGoalEnd(id) {
  const g = gById(id), st = gState(g), d = g.amount - st.spent;
  sheet('Le projet est réalisé', $t`<div class="prev"><div class="ds"><span>Prévu</span><b>${ar(g.amount)}</b></div><div class="ds"><span>Dépensé</span><b>${ar(st.spent)}</b></div><div class="ds"><span>${d >= 0 ? 'Moins que prévu' : 'Plus que prévu'}</span><b class="${d >= 0 ? 'good' : 'bad'}">${ar(Math.abs(d))}</b></div></div>
    ${st.left ? $t`<div class="alert wa">Il reste ${ar(st.left)} de côté : cette somme redevient libre.</div>` : ''}${st.spent ? '' : $t`<div class="alert wa">Aucune dépense n'est liée à ce projet. Si vous avez déjà payé, ouvrez l'opération et choisissez ce projet dans « Activité liée ».</div>`}
    <div class="field"><label for="ge_d">Réalisé le</label><input class="input" type="date" id="ge_d" value="${today()}"></div>`,
    $t`<button class="btn sec" onclick="showGoal('${id}')">Annuler</button><button class="btn pri" onclick="saveGoalEnd('${id}')">C'est réalisé</button>`);
}
function saveGoalEnd(id) { gById(id).done = v('ge_d') || today(); save(); render(); showGoal(id); toast('Bravo ! Projet réalisé'); }
function goalAgain(id) { gById(id).done = ''; save(); render(); showGoal(id); toast('Projet rouvert'); }

/* ---------- Ce que les autres pages montrent des projets ---------- */
const gDash = () => openGoals().slice(0, 2).map(g => { const st = gState(g); return $t`<div class="dash-g" onclick="showGoal('${g.id}')"><div><b>${ic('target')} ${esc(inDemo(g.title))}</b><span class="muted small nowrap">${pct(st.rate)}</span></div>${gBar(g)}<div class="small muted">${ar(st.reach)} sur ${ar(g.amount)}</div></div>`; }).join('');
// Une dépense qui entame l'argent réservé le dit, sans rien bloquer
function asideNote(amt, goal) {
  const a = asideTotal(), g = goal && gById(goal), free = balanceAt(today()) - a + (g ? Math.min(amt, gState(g).left) : 0) - amt;
  return a && amt && free < 0 ? $t`<div class="alert wa" style="margin:8px 0 0">${ic('target')} ${ar(a)} sont mis de côté pour des projets. Cette sortie en prendrait ${ar(Math.min(a, -free))}.</div>` : '';
}

/* ---------- Prévisions : ce qui est sûr, puis la moyenne des 12 derniers mois ---------- */
const FC_N = 12;
let SIM = {}; // essai « Et si… » : { rate, fee, plus, late, big, at }, jamais enregistré
const simOn = () => Object.keys(SIM).some(k => k !== 'at' && SIM[k] !== undefined && SIM[k] !== '' && SIM[k] !== false && !(k === 'big' && !SIM[k]) && !(k === 'plus' && !SIM[k]));
function forecast(sim = {}) {
  const now = today(), memo = idx().ob, key = 'f|' + now + JSON.stringify(sim); if (memo.has(key)) return memo.get(key);
  const ym0 = ymOf(now), rows = Array.from({ length: FC_N + 1 }, (_, i) => { const ym = ymAdd(ym0, i); return { ym, d: monthEnd(ym), in: {}, out: {} }; });
  const put = (i, side, k, n) => { if (n > 0 && i >= 0 && i <= FC_N) rows[i][side][k] = (rows[i][side][k] || 0) + n; }, slot = d => d <= now ? 1 : ymDiff(ym0, ymOf(d));
  const act = S.members.filter(m => memberActive(m, now)), pay = act.filter(m => !m.exempt), recs = S.recurring.filter(recActive);
  // Part réellement payée sur 12 mois : elle sert de règle pour les mois à venir
  const seen = L => { let due = 0, late = 0; for (const [n, l] of L) { const w = Math.min(12, n); due += w; late += Math.min(w, l); } return due ? 1 - late / due : 1; };
  const own = seen(pay.map(m => [monthsDue(m, now), cotisStatus(m).monthsLate])), rCot = sim.rate ?? own, k = sim.fee ? sim.fee / (S.settings.fee || 1) : 1;
  const flow = (who, owed, name, r, up = 1) => { const add = rows.map(() => 0); for (const m of who) { let a = owed(m, now); rows.forEach((x, i) => { const b = owed(m, x.d); add[i] += b - a; a = b; }); } add.forEach((n, i) => put(i, 'in', name, n * r * up)); };
  flow(pay, (m, d) => cotisStatus(m, d).arrears, 'cot', rCot, k);
  for (const r of recs) { const ms = recMembers(r).filter(m => memberActive(m, now)); flow(ms, (m, d) => recStatus(r, m, d).arrears, 'rec', sim.rate ?? seen(ms.map(m => [recMonthsDue(r, m, now), recStatus(r, m).monthsLate]))); }
  const each = (S.settings.fee * k + sum(recs.filter(r => r.scope !== 'select'))) * rCot; if (sim.plus) for (let i = 1; i <= FC_N; i++) put(i, 'in', 'sim', sim.plus * each);
  const late = sum(pay, m => cotisStatus(m).arrears) + sum(recs, r => sum(recMembers(r).filter(m => memberActive(m, now)), m => recStatus(r, m).arrears)); if (sim.late) put(1, 'in', 'sim', late);
  // Activités ouvertes : le reste attendu, puis la dépense à la date prévue
  const old = S.collectes.filter(c => c.amount && c.date < now).map(collecteStatus), exp = sum(old, s => s.expected), rAct = exp ? Math.min(1, sum(old, s => s.received) / exp) : rCot;
  for (const c of S.collectes) if (!c.closed && c.date >= now) { const s = collecteStatus(c), rest = Math.max(0, s.expected * rAct - s.received), i = slot(c.date); put(i, 'in', 'act', rest); if (!c.goal) put(i, 'out', 'act', s.received + rest - sum(txOf('collecte', c.id).filter(t => t.type === 'out'))); }
  for (const g of openGoals()) if (g.date) put(slot(g.date), 'out', 'goal', g.amount - gState(g).spent);
  for (const d of openDebts()) put(d.due ? d.due <= now ? 0 : slot(d.due) : 1, 'out', 'debt', debtRest(d));
  for (const d of openLent()) if (d.due && d.due >= now) put(slot(d.due), 'in', 'lent', debtRest(d)); // un prêt en retard ou sans date n'est pas compté : c'est plus prudent
  // Le reste suit la moyenne des 12 derniers mois (ou depuis le début, si c'est plus court)
  const first = S.tx.reduce((m, t) => !t.opening && t.date < m ? t.date : m, now), from = first > dayAdd(now, -365) ? first : dayAdd(now, -365), mo = Math.max(1, dayDiff(from, now) / 30.44);
  const L = S.tx.filter(t => t.date >= from && t.date <= now && !t.opening && !isLoan(t) && t.type !== 'tr' && !t.collecte && !t.goal), I = L.filter(t => t.type === 'in' && t.cat !== 'Cotisation' && !t.recur), O = L.filter(t => t.type === 'out'), aid = t => t.cat === 'Aide de solidarité';
  const avg = { in: sum(I) / mo, aid: sum(O.filter(aid)) / mo, out: sum(O.filter(t => !aid(t))) / mo }, part = dayDiff(now, rows[0].d) / +rows[0].d.slice(8);
  rows.forEach((x, i) => { const w = i ? 1 : part; put(i, 'in', 'oth', avg.in * w); put(i, 'out', 'aid', avg.aid * w); put(i, 'out', 'ord', avg.out * w); });
  if (sim.big) put(Math.max(0, Math.min(FC_N, sim.at ?? 3)), 'out', 'sim', sim.big);
  const all = o => Object.values(o).reduce((a, b) => a + b, 0), start = balanceAt(now); let bal = start; for (const x of rows) { x.ti = all(x.in); x.to = all(x.out); bal += x.ti - x.to; x.end = bal; }
  const low = rows.reduce((a, b) => b.end < a.end ? b : a), f = { start, rows, end: bal, low, avg, late, mo, own, rCot, rAct, pay: pay.length, ti: sum(rows, x => x.ti), to: sum(rows, x => x.to), short: mo < 2.5 };
  memo.set(key, f); return f;
}
const fcReady = () => S.members.some(m => memberActive(m, today())) || S.tx.some(t => !t.opening);
const inYm = ym => $t`en ${ymLabel(ym, true)}`;
// L'accueil prévient quand l'argent risque de manquer
function foreAlert() {
  if (!fcReady()) return ''; const f = forecast(), x = f.rows.find(r => r.end < 0); if (!x || f.short) return '';
  return $t`<div class="banner"><span>${ic('trend')} <b>L'argent pourrait manquer ${inYm(x.ym)}.</b> Il manquerait environ ${ar(near(-f.low.end))}.</span><button class="btn gold sm" onclick="go('projets')">Voir</button></div>`;
}

/* ---------- Courbe : le passé en trait plein, la suite en pointillés ---------- */
const lineData = {};
function lineCard(id, title, sub, foot = '') {
  afterHooks.push(() => drawLine(id));
  return $t`<div class="card" style="margin-bottom:16px"><div class="card-h"><div><h3>${title}</h3><div class="sub">${sub}</div></div><div class="tabs" role="tablist"><button class="on" onclick="lineTab(this,'${id}',0)">Graphique</button><button onclick="lineTab(this,'${id}',1)">Tableau</button></div></div>
    <div id="${id}-v0"><div class="legend" id="${id}-l"></div><div class="chart line" id="${id}" style="margin-top:10px"></div></div><div id="${id}-v1" style="display:none"></div>${foot}</div>`;
}
function lineTab(b, id, k) { pickChip(b); $(`#${id}-v0`).style.display = k ? 'none' : ''; $(`#${id}-v1`).style.display = k ? '' : 'none'; if (!k) drawLine(id); }
// data : { x: [{ l, full }], past: n points connus, base: [valeurs], sim: [valeurs] ou rien }
function drawLine(id, H = 240) {
  const el = document.getElementById(id), D = lineData[id]; if (!el || !D || !el.clientWidth) return;
  const W = Math.max(270, el.clientWidth), L = 50, R = 16, T = 22, B = 28, pw = W - L - R, ph = H - T - B, n = D.x.length, all = [...D.base, ...(D.sim || [])].filter(x => x !== null), hi = Math.max(1, ...all), lo = Math.min(0, ...all), step = niceStep(hi - lo), top = Math.ceil(hi / step) * step, bot = Math.floor(lo / step) * step;
  const X = i => L + pw * (n > 1 ? i / (n - 1) : 0), Y = y => T + ph * (1 - (y - bot) / (top - bot || 1)), path = (V, a, b) => V.slice(a, b + 1).map((y, i) => y === null ? '' : `${i && V[a + i - 1] !== null ? 'L' : 'M'}${X(a + i).toFixed(1)},${Y(y).toFixed(1)}`).join('');
  let g = ''; for (let y = bot; y <= top + 1e-6; y += step) g += `<line class="${Math.abs(y) < 1e-6 ? 'base' : 'gl'}" x1="${L}" x2="${W - R}" y1="${Y(y)}" y2="${Y(y)}"/><text x="${L - 8}" y="${Y(y) + 4}" text-anchor="end">${compact(y)}</text>`;
  const now = D.past - 1, every = pw / n < 26 ? 3 : pw / n < 40 ? 2 : 1;
  D.x.forEach((x, i) => { if (i !== now && (i - now) % every === 0 && Math.abs(i - now) >= (every > 1 ? 2 : 1)) g += `<text x="${X(i)}" y="${H - 8}" text-anchor="${i === n - 1 ? 'end' : 'middle'}">${esc(x.l)}</text>`; });
  g += $t`<line class="now" x1="${X(now)}" x2="${X(now)}" y1="${T - 6}" y2="${T + ph}"/><text class="now-t" x="${X(now)}" y="${T - 10}" text-anchor="${now < 2 ? 'start' : 'middle'}">Aujourd'hui</text>`;
  if (D.sim) g += `<path class="fl dash s2" d="${path(D.sim, now, n - 1)}"/>`;
  g += `<path class="fl" d="${path(D.base, 0, now)}"/><path class="fl dash" d="${path(D.base, now, n - 1)}"/><circle class="dot" cx="${X(now)}" cy="${Y(D.base[now])}" r="4.5" fill="var(--s1)"/>`;
  g += `<g class="cur" hidden><line x1="0" x2="0" y1="${T}" y2="${T + ph}"/><circle r="4.5" fill="var(--s1)"/>${D.sim ? '<circle r="4.5" fill="var(--s2)"/>' : ''}</g>`;
  el.innerHTML = $t`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Argent de l'association, mois par mois">${g}<rect class="hit" x="${L}" y="${T}" width="${pw}" height="${ph}" tabindex="0"/></svg><div class="tip"></div>`;
  const cur = el.querySelector('.cur'), tip = el.querySelector('.tip'), hit = el.querySelector('.hit'); let at = -1;
  const show = i => {
    at = i = Math.max(0, Math.min(n - 1, i)); const x = X(i), V = [[D.base[i], i < now ? 'Argent en caisse' : i === now ? 'Aujourd\'hui' : D.sim ? 'Prévision' : 'Argent prévu', '--s1'], ...(D.sim && i > now ? [[D.sim[i], 'Avec vos changements', '--s2']] : [])];
    cur.removeAttribute('hidden'); const ln = cur.querySelector('line'), C = cur.querySelectorAll('circle'); ln.setAttribute('x1', x); ln.setAttribute('x2', x); C.forEach((c, j) => { const y = V[j] && V[j][0]; c.style.display = V[j] && y !== null ? '' : 'none'; if (V[j] && y !== null) { c.setAttribute('cx', x); c.setAttribute('cy', Y(y)); } });
    tip.innerHTML = $t`<div class="t">${esc(D.x[i].full)}</div>` + V.map(([y, l, c]) => $t`<div class="r"><span><em style="background:var(${c})"></em> ${$x(l)}</span><b>${y === null ? '—' : i > now ? '≈ ' + arN(y) : ar(y)}</b></div>`).join(''); tip.classList.add('show');
    tip.style.left = Math.min(Math.max(0, x - tip.offsetWidth / 2), W - tip.offsetWidth) + 'px'; const y = Y(Math.max(...V.map(z => z[0] ?? lo))) - tip.offsetHeight - 12; tip.style.top = (y < 0 ? Math.min(H - tip.offsetHeight, Y(Math.min(...V.map(z => z[0] ?? hi))) + 12) : y) + 'px';
  }, hide = () => { cur.setAttribute('hidden', ''); tip.classList.remove('show'); at = -1; }, pos = e => { const b = el.querySelector('svg').getBoundingClientRect(); show(Math.round(((e.clientX - b.left) * W / b.width - L) / pw * (n - 1))); };
  hit.addEventListener('pointermove', pos); hit.addEventListener('pointerdown', pos); hit.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); }); hit.addEventListener('focus', () => { if (at < 0) show(now); }); hit.addEventListener('blur', hide);
  hit.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show((at < 0 ? now : at) + (e.key === 'ArrowLeft' ? -1 : 1)); } });
}
let lnT; window.addEventListener('resize', () => { clearTimeout(lnT); lnT = setTimeout(() => Object.keys(lineData).forEach(id => drawLine(id, lineData[id].h)), 150); });
// Les six derniers mois connus, puis les douze prochains
function fcLine(id, sim) {
  const f = forecast(), s = sim && simOn() ? forecast(SIM) : null, ym0 = ymOf(today()), first = S.tx.reduce((m, t) => t.date < m ? t.date : m, today()), P = [];
  for (let i = -6; i < 0; i++) { const ym = ymAdd(ym0, i); if (monthEnd(ym) >= first) P.push(ym); }
  const lab = ym => dloc(toDate(ym + '-01'), { month: 'short' }).replace('.', '');
  lineData[id] = { past: P.length + 1, x: [...P.map(ym => ({ l: lab(ym), full: $t`Fin ${ymLabel(ym, true)}` })), { l: '', full: fdateL(today()) }, ...f.rows.map(r => ({ l: lab(r.ym), full: $t`Fin ${ymLabel(r.ym, true)}` }))],
    base: [...P.map(ym => balanceAt(monthEnd(ym))), f.start, ...f.rows.map(r => r.end)], sim: s && [...P.map(() => null), s.start, ...s.rows.map(r => r.end)], f, s };
  return lineData[id];
}
const fcLegend = s => $t`<span><i style="background:var(--s1)"></i>${s ? 'Sans rien changer' : 'Argent en caisse, puis prévision'}</span>${s ? $t`<span><i style="background:var(--s2)"></i>Avec vos changements</span>` : ''}`;
const fcTable = (f, s) => $t`<div class="tbl-wrap"><table class="tbl fc-tb"><thead><tr><th>En ariary</th>${s ? $t`<th class="n">Sans rien changer</th><th class="n">Avec vos changements</th>` : $t`<th class="n">Entrées</th><th class="n">Sorties</th><th class="n">Reste</th>`}</tr></thead><tbody>${f.rows.map((r, i) => { const n = x => arN(x).replace(/\u00a0Ar$/, ''), c = x => $t`<td class="n ${x < 0 ? 'bad' : ''}"><b>${n(x)}</b></td>`; return $t`<tr><td>${cap(ymLabel(r.ym))}</td>${s ? c(r.end) + c(s.rows[i].end) : $t`<td class="n">${n(r.ti)}</td><td class="n">${n(r.to)}</td>${c(r.end)}`}</tr>`; }).join('')}</tbody></table></div>`;

/* ---------- La carte des prévisions, et « Et si… » ---------- */
const FC_L = { cot: 'Cotisations', rec: 'Activités mensuelles', act: 'Activités en cours', lent: 'Prêts à récupérer', oth: 'Autres entrées', aid: 'Aides de solidarité', ord: 'Dépenses habituelles', goal: 'Projets avec une date', debt: 'Dettes à payer', sim: 'Vos changements' };
const fcSum = (f, side) => { const o = {}; for (const r of f.rows) for (const k in r[side]) o[k] = (o[k] || 0) + r[side][k]; return Object.entries(o).sort((a, b) => b[1] - a[1]); };
const fcWhy = f => ({ cot: $t`${f.pay} personnes cotisent ; ${pct(f.own)} des mois sont payés`, rec: $x('Au même rythme que ces derniers mois'), act: $x('Ce qui reste à recevoir, puis la dépense à la date prévue'), lent: $x('À la date promise ; les prêts en retard ne sont pas comptés'), oth: $x('Dons, amendes, intérêts : la moyenne des 12 derniers mois'), aid: $x('La moyenne des 12 derniers mois'), ord: $x('Frais, achats, participations : la moyenne des 12 derniers mois'), goal: $x('Leur coût, à leur date'), debt: $x('À leur date ; sans date, le mois prochain') });
function fcCard() {
  if (!fcReady()) return ''; const f = forecast(), at = i => f.rows[i], bad = f.low.end < 0, w = fcWhy(f), tile = (l, r) => $t`<div class="card tile"><div class="l">${l}</div><div class="v ${r.end < 0 ? 'bad' : ''}">≈ ${arN(r.end)}</div></div>`;
  const say = bad ? $t`<div class="alert ko" style="margin:0 0 14px"><b>L'argent pourrait manquer ${inYm(f.rows.find(r => r.end < 0).ym)}.</b> Au plus bas, il manquerait environ ${ar(near(-f.low.end))}. Essayez une solution ci-dessous : montant de la cotisation, retards payés, dépense plus tard…</div>` : '';
  const why = (side, l) => { const L = fcSum(f, side).filter(([k]) => k !== 'sim'); return L.length ? $t`<h4 style="margin:12px 0 2px">${l}</h4>${L.map(([k, n]) => $t`<div class="ds wy"><span><b>${$x(FC_L[k])}</b><small>${w[k] || ''}</small></span><b class="num nowrap">${ar(near(n))}</b></div>`).join('')}` : ''; };
  fcLine('fc'); afterHooks.push(() => simDraw(true));
  return lineCard('fc', 'L\'argent des 12 prochains mois', $x('Une estimation, à partir de vos opérations'), $t`<div class="grid g3 fc-t">${tile('Dans 3 mois', at(3))}${tile('Dans 6 mois', at(6))}${tile('Dans 12 mois', at(12))}</div>${say}
    ${f.short ? $t`<div class="alert wa" style="margin:0 0 12px">L'application n'a que quelques semaines d'opérations : l'estimation deviendra plus juste avec le temps.</div>` : ''}
    <details class="fold"><summary>Comment c'est calculé ?</summary><p class="small muted" style="margin:6px 0 0">Sur 12 mois, à partir d'aujourd'hui. Les imprévus ne peuvent pas être devinés.</p>${why('in', 'Entrées prévues')}${why('out', 'Sorties prévues')}</details>`);
}
const stepBox = (id, val, fn) => $t`<div class="stepper"><button type="button" class="btn sec" onclick="${fn}(-1)" aria-label="Diminuer">−</button><b id="${id}">${val}</b><button type="button" class="btn sec" onclick="${fn}(1)" aria-label="Augmenter">+</button></div>`;
function simCard() {
  if (!fcReady()) return ''; const f = forecast(), fee = SIM.fee || S.settings.fee, r = Math.round((SIM.rate ?? f.own) * 100);
  return $t`<div class="card sim"><div class="card-h"><div><h3>${ic('trend')} Et si…</h3><div class="sub">Essayez une idée avant d'en parler en réunion. Rien n'est enregistré.</div></div><button class="btn ghost sm" id="sim_x" onclick="simClear()" hidden>Tout remettre</button></div>
    <div class="sim-g"><div class="field"><label>Cotisation par mois</label>${stepBox('sim_fee', ar(fee), 'simFee')}</div><div class="field"><label>Nouveaux membres</label>${stepBox('sim_plus', SIM.plus || 0, 'simPlus')}</div>
    <div class="field"><label for="sim_r">Part des cotisations payées : <b id="sim_rv">${r}\u00a0%</b></label><input type="range" id="sim_r" min="0" max="100" step="5" value="${r}" oninput="simSet('rate',this.value/100)"></div>
    <div class="field"><label for="sim_b">Une grosse dépense (Ar)</label><div class="sim-b"><input class="input" id="sim_b" inputmode="numeric" autocomplete="off" placeholder="0" value="${SIM.big ? num(SIM.big) : ''}" oninput="this.value=parseAmt(this.value)?num(parseAmt(this.value)):'';simSet('big',parseAmt(this.value))"><select class="select" id="sim_at" aria-label="Mois" onchange="simSet('at',+this.value)">${f.rows.map((x, i) => opt(i, cap(ymLabel(x.ym, true)), i === (SIM.at ?? 3))).join('')}</select></div></div></div>
    ${f.late ? $t`<label class="check"><input type="checkbox" id="sim_l" ${SIM.late ? 'checked' : ''} onchange="simSet('late',this.checked)"> Tous les retards sont payés le mois prochain (${ar(f.late)})</label>` : ''}
    <div class="sim-r" id="sim_o" aria-live="polite"></div></div>`;
}
function simSet(k, x) { if (x === undefined || x === '' || x === false || x === 0 && k !== 'rate' && k !== 'at') delete SIM[k]; else SIM[k] = x; if (k === 'fee' && x === S.settings.fee) delete SIM.fee; simDraw(); }
const simFee = d => { const a = SIM.fee || S.settings.fee, st = a + d * 500 >= 20000 ? 1000 : 500; simSet('fee', Math.max(500, a + d * st)); }, simPlus = d => simSet('plus', Math.max(0, Math.min(200, (SIM.plus || 0) + d)));
function simClear() { SIM = {}; render(); }
function simDraw(first) {
  const o = $('#sim_o'); if (!o) return; const on = simOn(), D = fcLine('fc', true), { f, s } = D;
  $('#sim_fee').textContent = ar(SIM.fee || S.settings.fee); $('#sim_plus').textContent = SIM.plus || 0; $('#sim_rv').textContent = Math.round((SIM.rate ?? f.own) * 100) + '\u00a0%'; $('#sim_x').hidden = !on;
  $('#fc-l').innerHTML = fcLegend(s); $('#fc-v1').innerHTML = fcTable(f, s); if (!first || on) drawLine('fc'); if (first && !on) { o.innerHTML = $t`<span class="muted">Changez un chiffre : le résultat apparaît ici et sur la courbe.</span>`; return; }
  if (!on) { o.innerHTML = $t`<span class="muted">Changez un chiffre : le résultat apparaît ici et sur la courbe.</span>`; return; }
  const d = s.end - f.end, bad = s.rows.find(r => r.end < 0);
  o.innerHTML = $t`<div><span>Dans 12 mois</span><b class="${s.end < 0 ? 'bad' : ''}">≈ ${arN(s.end)}</b><small class="${d < 0 ? 'bad' : 'good'}">${Math.abs(d) < 500 ? 'Aucune différence' : d > 0 ? $t`${ar(near(d))} de plus` : $t`${ar(near(-d))} de moins`}</small></div>${bad ? $t`<div class="alert ko" style="margin:0">L'argent manquerait ${inYm(bad.ym)}.</div>` : f.low.end < 0 ? $t`<div class="alert ok" style="margin:0">Avec ces changements, l'argent ne manque plus.</div>` : ''}<button class="btn sec sm" onclick="shareText(simText(),'Simulation')">${ic('msg')} Envoyer cette idée</button>`;
}
function simText() {
  const f = forecast(), s = forecast(SIM), L = [];
  if (SIM.fee) L.push($t`cotisation de ${ar(SIM.fee)} par mois (au lieu de ${ar(S.settings.fee)})`); if (SIM.rate !== undefined) L.push($t`${Math.round(SIM.rate * 100)}\u00a0% des cotisations payées (aujourd'hui : ${pct(f.own)})`); if (SIM.plus) L.push($t`${SIM.plus} nouveau(x) membre(s)`); if (SIM.late) L.push($t`tous les retards payés (${ar(f.late)})`); if (SIM.big) L.push($t`une dépense de ${ar(SIM.big)}, ${inYm(f.rows[SIM.at ?? 3].ym)}`);
  return $t`*${S.settings.name}* — Une idée à discuter\n\nEt si… ${L.map(x => '\n• ' + x).join('')}\n\nDans 12 mois : environ *${arN(s.end)}*, au lieu de ${arN(f.end)} sans rien changer.\n\nC'est une estimation, à partir de nos opérations.`;
}

/* ---------- Rapport ---------- */
Rep.previsions = p => {
  const f = forecast(), G = S.goals.slice().sort((a, b) => cmp(a.done || '', b.done || '') || gBy(a, b)), aside = asideTotal(), due = owedTotal(), n = arN, W = fcWhy(f), D = [...fcSum(f, 'in').map(x => ['Entrées', ...x]), ...fcSum(f, 'out').map(x => ['Sorties', ...x])];
  const body = kpis([['Argent en caisse', ar(f.start)], ['Mis de côté pour les projets', ar(aside)], ['Argent libre', ar(f.start - aside - due), f.start - aside - due < 0 ? 'late' : ''], ['Dans 12 mois', '≈ ' + n(f.end), f.end < 0 ? 'late' : '']]) +
    $t`<h4>Projets</h4>${goalTable(G)}
    <h4>L'argent des 12 prochains mois</h4>${htbl(['Mois', 'Entrées prévues·', 'Sorties prévues·', 'Reste à la fin du mois·'], f.rows.map(r => [cap(ymLabel(r.ym, true)), n(r.ti), n(r.to), $t`<span class="${r.end < 0 ? 'late' : ''}">${n(r.end)}</span>`]), ['Total', n(f.ti), n(f.to), n(f.end)])}
    <h4>Comment c'est calculé</h4>${htbl(['', 'Ce qui est compté', '12 mois·'], D.map(([s, k, a]) => [s, $t`<b>${$x(FC_L[k])}</b><br><small>${W[k] || ''}</small>`, n(a)]))}
    <p style="font-size:calc(12px*var(--fs));color:#666;margin-top:6px">C'est une estimation, arrondie au millier d'ariary. Les imprévus ne peuvent pas être devinés.</p>`;
  const rows = [...xhead('Projets et prévisions'), H(['Projet', 'Pour quand', 'Prévu', 'Réuni', 'Dépensé']), ...G.map(g => { const st = gState(g); return [inDemo(g.title), g.done || g.date ? XD(g.done || g.date) : '', XM(g.amount), XM(st.reach), XM(st.spent)]; }), [], H(['Mois', 'Entrées prévues', 'Sorties prévues', 'Reste à la fin du mois']), ...f.rows.map(r => [cap(ymLabel(r.ym, true)), XM(r.ti), XM(r.to), XM(r.end)]), [], H(['Ce qui est compté', '12 mois']), ...D.map(([s, k, a]) => [`${$x(s)} — ${$x(FC_L[k])}`, XM(a)])];
  const text = $t`*${S.settings.name} — Projets et prévisions*\n${G.filter(g => !g.done).map(g => `• ${inDemo(g.title)} : ${pct(gState(g).rate)} (${ar(gState(g).reach)} / ${ar(g.amount)})`).join('\n')}\n\nArgent en caisse : *${ar(f.start)}*\nArgent libre : ${ar(f.start - aside - due)}\nDans 6 mois : environ ${n(f.rows[6].end)}\nDans 12 mois : environ ${n(f.end)}`;
  return { title: 'Projets et prévisions', sub: $t`Au ${fdateL(today())}`, body, sheets: [{ name: 'Prévisions', cols: [46, 18, 18, 22, 16], rows }], text };
};
REPORTS.splice(REPORTS.findIndex(r => r[0] === 'dettes') + 1, 0, ['previsions', 'Projets et prévisions', 'Avancement, et l\'argent des 12 prochains mois', 'target']);
