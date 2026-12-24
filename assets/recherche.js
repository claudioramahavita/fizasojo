/* ===== Rechercher partout : personnes, opérations, activités, rendez-vous, dettes, projets, actualités, rapports, pages et actions =====
   Loupe en haut de l'écran sur téléphone, dans le menu sur ordinateur (ou Ctrl + K). Tous les mots tapés doivent être présents, sans tenir compte
   des accents ni des majuscules. Un montant (« 50 000 ») trouve d'abord les opérations de ce montant exact. */
'use strict';
const txText = t => findText(t, t => { const m = t.member && mById(t.member); return [t.ref, t.label, t.cat, t.mode, $x(t.label), $x(t.cat), $x(t.mode), t.payee, t.from, t.note, m ? memberText(m) : '', t.amount, num(t.amount), fdate(t.date), ymLabel(ymOf(t.date), true)].filter(Boolean).join(' '); });
let SQ = { q: '', open: '' };
const DOS = [ // ce que l'on veut faire : texte, autres mots possibles, fonction, icône
  ['Un membre paie', 'encaisser cotisation payer recevoir', 'openPay()', 'coins'], ['Verser une aide', 'solidarité deuil maladie mariage naissance', 'openAide()', 'heart'],
  ['Noter une sortie d\'argent', 'dépense achat payer frais', "openTx('out')", 'up'], ['Noter une autre entrée', 'don recette intérêts', "openTx('in')", 'down'],
  ['Mouvement entre caisses', 'retrait dépôt banque transfert mobile money', "openTx('tr')", 'swap'], ['Lire un message Mobile Money', 'mvola orange airtel sms reçu', 'openInbox()', 'inbox'],
  ['Compter l\'argent', 'caisse écart vérifier', 'openCount()', 'bill'], ['Lien de parenté', 'cousin oncle tante famille qui est', 'openKin()', 'link'],
  ['Ajouter une personne', 'membre enfant conjoint nouveau inscrire', 'openPerson()', 'users'], ['Nouveau rendez-vous', 'réunion fête assemblée agenda date', 'openEvent()', 'cal'],
  ['Publier une nouvelle', 'actualité annonce discours photo vidéo', 'openPost()', 'news'], ['Envoyer les rappels', 'retard impayés whatsapp message', 'openTour()', 'send'],
  ['Emprunter de l\'argent', 'dette emprunt caisse vide', 'openLoan()', 'hand'], ['Prêter de l\'argent', 'prêt avance', 'openLend()', 'lend'], ['Rembourser une dette', 'payer rendre emprunt aide promise', 'openPayDebt()', 'coins'],
  ['Encaisser plusieurs personnes', 'groupe réunion cotisation', 'openGroup()', 'users'], ['Bulletin pour la famille', 'résumé mois whatsapp', 'openBulletin()', 'file'], ['Sauvegarder les données', 'copie fichier téléphone perdu', 'exportBackup()', 'save'], ['Ce qui est nouveau', 'nouveautés aide découvrir mise à jour', 'openNews()', 'news']
];
const canFind = () => !isLocked() && !isVisitor() && !document.body.classList.contains('welcome');

/* ---------- Ce que l'on trouve : { t : titre, s : détail, r : montant, f : ce qui s'ouvre, i : icône, m : personne } ---------- */
function findAll(q) {
  const words = flat(q).split(/\s+/).filter(Boolean), n = /^[\d\s.\u202f\u00a0]+(ar)?$/i.test(q.trim()) ? q.replace(/\D/g, '') : '', hit = s => words.every(w => s.includes(w)), has = (...L) => hit(flat(L.filter(Boolean).flatMap(x => [x, $x(x)]).join(' '))), out = [];
  const put = (k, t, L, all, row = x => x) => { if (L.length) out.push({ k, t, L, all, row }); };
  const near = m => { const s = flat(callName(m)), f = flat(m.name); return s.startsWith(words[0]) || f.startsWith(words[0]) ? 0 : ` ${s} ${f}`.includes(' ' + words[0]) ? 1 : 2; };
  put('p', 'Personnes', S.members.filter(m => { const s = memberText(m); return hit(s) || (n.length > 2 && s.includes(n)); }).sort((a, b) => near(a) - near(b) || callName(a).localeCompare(callName(b))).map(m => ({ m, t: callName(m) + (deceased(m) ? ' †' : ''), s: [m.nick ? m.name : '', isMember(m) && m.joined ? $x(m.role || 'Membre') : lifeSpan(m), $x(m.foyer || ''), m.phone].filter(Boolean).join(' · '), f: `openPersonCard('${m.id}')` })));
  put('d', 'Actions', DOS.filter(d => has(d[0], d[1])).map(d => ({ t: $x(d[0]), f: d[2], i: d[3] })));
  put('g', 'Pages et rapports', [...PAGES.filter(p => has(p[1])).map(p => ({ t: $x(p[1]), s: $x('Page'), f: `go('${p[0]}')`, i: p[2] })), ...REPORTS.filter(r => has(r[1], r[2])).map(r => ({ t: $x(r[1]), s: `${$x('Rapport')} · ${$x(r[2])}`, f: `openReport('${r[0]}')`, i: r[3] }))]);
  const newer = (a, b) => cmp(b.date || '', a.date || '');
  put('c', 'Activités', [...S.collectes.filter(c => has(c.title, c.note, fdate(c.date))).sort(newer).map(c => ({ t: $x(c.title), s: `${$x(c.closed ? 'Terminée' : 'En cours')} · ${fdate(c.date)}`, r: ar(c.amount), f: `openCollecteDetail('${c.id}')`, i: 'flag' })), ...(S.recurring || []).filter(r => has(r.title, r.note)).map(r => ({ t: $x(r.title), s: $x('Chaque mois'), r: ar(r.amount), f: `openRecurDetail('${r.id}')`, i: 'repeat' }))]);
  put('e', 'Rendez-vous', S.events.filter(e => has(e.title, e.place, e.note, e.dec, fdate(e.date), ymLabel(ymOf(e.date), true))).sort(newer).map(e => ({ t: $x(e.title), s: [fdate(e.date), e.time, $x(e.place || '')].filter(Boolean).join(' · '), f: `showEvent('${e.id}')`, i: 'cal' })));
  put('l', 'Dettes et prêts', S.debts.filter(d => has(debtWho(d), debtWhat(d), DEBT[d.kind].l, d.note) || (n && String(d.amount) === n)).sort(newer).map(d => ({ t: debtWho(d), s: `${$x(DEBT[d.kind].l)} · ${$x(debtWhat(d))}`, r: ar(debtRest(d) || d.amount), f: `openDebt('${d.id}')`, i: isLent(d) ? 'lend' : 'hand' })));
  put('j', 'Projets', S.goals.filter(g => has(g.title, g.note)).map(g => ({ t: $x(g.title), s: g.date ? fdate(g.date) : '', r: ar(g.amount), f: `showGoal('${g.id}')`, i: 'target' })));
  put('n', 'Actualités', S.posts.filter(p => has(p.title, p.text, p.speaker, p.occ, postKind(p))).sort(newer).map(p => ({ t: postName(p), s: `${$x(postKind(p))} · ${fdate(p.date)}`, f: `showPost('${p.id}')`, i: 'news' })));
  const exact = t => n && (String(t.amount) === n || flat(t.ref).endsWith(n)) ? 0 : 1, T = S.tx.filter(t => { const s = txText(t); return n ? !exact(t) || (n.length > 2 && s.includes(n)) : hit(s); }).sort((a, b) => exact(a) - exact(b) || newest(a, b));
  put('t', 'Opérations', T, `window.of={q:SQ.q.trim(),type:'',acc:'',month:''};go('operations')`, t => ({ t: $x(t.label), s: [t.ref, fdate(t.date), t.member && mById(t.member) ? callName(mById(t.member)) : t.payee].filter(Boolean).join(' · '), r: (t.type === 'out' ? '− ' : t.type === 'in' ? '+ ' : '') + ar(t.amount), c: t.type === 'in' ? 'good' : '', f: `showReceipt('${t.id}')`, i: t.type === 'in' ? 'down' : t.type === 'out' ? 'up' : 'swap' })); // mises en forme seulement si elles sont montrées
  return out;
}
// Les lettres trouvées sont soulignées
function findMark(s, words) {
  const f = flat(s); if (!words.length || f.length !== s.length) return esc(s); const on = []; let out = '', was = false;
  for (const w of words) for (let i = f.indexOf(w); i >= 0; i = f.indexOf(w, i + w.length)) for (let j = 0; j < w.length; j++) on[i + j] = true;
  [...s].length === s.length ? [...s].forEach((c, i) => { if (!!on[i] !== was) { was = !was; out += was ? '<mark>' : '</mark>'; } out += esc(c); }) : out = esc(s);
  return out + (was ? '</mark>' : '');
}

/* ---------- La fenêtre ---------- */
function openSearch(q = '') {
  if (!canFind() || (modalOpen() && sheetDirty)) return; viewerOff(); SQ = { q, open: '' };
  sheet('Rechercher', $t`<div class="sq-f">${ic('search')}<input class="input" type="search" id="sq_i" value="${esc(q)}" placeholder="Nom, montant, reçu, activité…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" oninput="findType(this.value)" onkeydown="findKey(event)" aria-label="Rechercher" aria-controls="sq_r"></div><div id="sq_r"></div>`);
  $('#sheet').classList.add('find'); findDraw(); $('#sq_i').focus(); // tout de suite : le clavier du téléphone s'ouvre
  setTimeout(findWarm, 400);
}
function findWarm(i = 0) { if (!$('#sq_i') || !(i < S.tx.length)) return; for (const t of S.tx.slice(i, i + 250)) txText(t); setTimeout(findWarm, 15, i + 250); } // pendant que la personne écrit, par petits paquets
let sqT; function findType(q) { SQ.q = q; SQ.open = ''; clearTimeout(sqT); sqT = setTimeout(findDraw, 120); }
function findDraw() {
  const box = $('#sq_r'); if (!box) return; const q = SQ.q.trim(), words = flat(q).split(/\s+/).filter(Boolean), G = q ? findAll(q) : [{ k: 'd', t: 'Que voulez-vous faire ?', L: DOS.slice(0, 8), row: d => ({ t: $x(d[0]), f: d[2], i: d[3] }) }];
  const row = x => `<button type="button" class="sq-r" onclick="${x.f}">${x.m ? avatar(x.m) : `<span class="sq-i">${ic(x.i)}</span>`}<span class="sq-t"><b>${findMark(x.t, words)}</b>${x.s ? `<small>${findMark(x.s, words)}</small>` : ''}</span>${x.r ? `<span class="sq-m ${x.c || ''}">${x.r}</span>` : ''}</button>`;
  box.innerHTML = G.map(g => { const max = SQ.open === g.k ? 60 : q && G.length > 1 ? 5 : 12, L = g.L.slice(0, max), left = g.L.length - L.length; return $t`<section class="sq-g"><h3>${g.t}${q ? ` <span>${g.L.length}</span>` : ''}</h3>${L.map(g.row).map(row).join('')}${left > 0 ? $t`<button type="button" class="link sq-all" onclick="${g.all && SQ.open !== g.k ? g.all : `SQ.open='${g.k}';findDraw()`}">${SQ.open === g.k ? $t`Encore ${left} : précisez votre recherche` : $t`Voir les ${g.L.length}`}</button>` : ''}</section>`; }).join('')
    || $t`<div class="empty">Rien trouvé pour « ${esc(q)} ».<div class="small" style="margin-top:6px">Essayez un seul mot, un surnom, un montant ou un numéro de reçu.</div></div>`;
  sheetDirty = false; pruneActions($('#sheet')); box.querySelectorAll('.sq-g').forEach(s => { s.hidden = ![...s.querySelectorAll('.sq-r')].some(b => b.style.display !== 'none'); }); mFill(box); $('#sheet').scrollTop = 0;
}
function findKey(e) {
  if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) return; e.preventDefault(); const L = [...document.querySelectorAll('#sq_r .sq-r')].filter(b => b.offsetParent); if (e.key === 'Enter' && sqT) { clearTimeout(sqT); if (SQ.q !== SQ.done) { findDraw(); SQ.done = SQ.q; return findKey(e); } }
  let i = L.findIndex(b => b.classList.contains('on')); if (e.key === 'Enter') return (L[Math.max(0, i)] || { click() {} }).click();
  if (i >= 0) L[i].classList.remove('on'); i = (i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + L.length) % (L.length || 1); if (L[i]) { L[i].classList.add('on'); L[i].scrollIntoView({ block: 'nearest' }); }
}
document.addEventListener('keydown', e => {
  const k = String(e.key || '').toLowerCase(), t = e.target, typing = !!(t && t.closest && t.closest('input, textarea, select, [contenteditable]'));
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && k === 'k' ? canFind() && !(modalOpen() && sheetDirty) : k === '/' && !typing && !winOpen() && canFind()) { e.preventDefault(); openSearch(); }
});
