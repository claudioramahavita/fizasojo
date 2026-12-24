/* ===== Interface : navigation, fenêtres, formulaires, reçus ===== */
'use strict';
const IC = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.6 3.1-6 6.5-6s6 2.4 6.5 6M16 4.6a3.5 3.5 0 0 1 0 6.8M21.5 20c-.3-2.6-1.7-4.6-3.8-5.5"/>',
  coins: '<ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  heart: '<path d="M12 20s-7.5-4.6-9.2-9.3C1.7 7.4 3.8 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.4 0 5.5 3.4 4.4 6.7C19.5 15.4 12 20 12 20z"/>',
  file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  print: '<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><path d="M6 14h12v7H6z"/>',
  xls: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 12l6 6M15 12l-6 6"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  msg: '<path d="M20 12a8 8 0 0 1-11.8 7L4 20l1.1-4A8 8 0 1 1 20 12z"/>',
  bank: '<path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  down: '<path d="M12 4v12M6 11l6 6 6-6M5 20h14"/>', up: '<path d="M12 20V8M6 13l6-6 6 6M5 4h14"/>',
  swap: '<path d="M7 7h13l-4-4M17 17H4l4 4"/>', alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  tree: '<rect x="9" y="2.5" width="6" height="5" rx="1.2"/><rect x="2.5" y="16.5" width="6" height="5" rx="1.2"/><rect x="15.5" y="16.5" width="6" height="5" rx="1.2"/><path d="M12 7.5V12M5.5 16.5V12h13v4.5"/>',
  repeat: '<path d="M17 2.5 20.5 6 17 9.5"/><path d="M3.5 11V9a3 3 0 0 1 3-3h14M7 21.5 3.5 18 7 14.5"/><path d="M20.5 13v2a3 3 0 0 1-3 3h-14"/>',
  zin: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6M11 8v6"/>', zout: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>', save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7M8 21v-7h8v7"/>'
};
const ic = (k, c = 'i') => $t`<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;

/* ---------- Navigation ---------- */
const PAGES = [
  ['dashboard', 'Tableau de bord', 'home', 'Gestion'], ['membres', 'Membres', 'users'], ['arbre', 'Arbre familial', 'tree'], ['cotisations', 'Cotisations', 'coins'],
  ['collectes', 'Activités', 'flag'], ['aides', 'Aides de solidarité', 'heart'], ['operations', 'Opérations', 'list'],
  ['rapports', 'Rapports', 'file', 'Pilotage'], ['agenda', 'Agenda', 'cal'], ['parametres', 'Paramètres & statuts', 'gear']
];
const TABS = [['dashboard', 'Accueil', 'home'], ['membres', 'Membres', 'users'], ['operations', 'Opérations', 'list'], ['rapports', 'Rapports', 'file'], ['_more', 'Plus', 'more']];
let page = (location.hash.slice(1) || 'dashboard').split('?')[0];
const $ = s => document.querySelector(s);

function lateCount() { return S.members.filter(m => memberActive(m, today()) && obligations(m).total > 0).length; }
function renderNav() {
  const late = lateCount(), owe = lateDebts(), news = page === 'actualites' ? 0 : newPosts();
  $('#sidenav').innerHTML = PAGES.map(([id, l, i, sec]) => (sec ? $t`<div class="nav-sec">${sec}</div>` : '') +
    $t`<button class="nav ${page === id ? 'on' : ''}" onclick="go('${id}')">${ic(i)}<span>${l}</span>${id === 'membres' && late ? $t`<span class="badge" title="Membres avec impayés">${late}</span>` : id === 'dettes' && owe ? $t`<span class="badge" title="Dettes ou prêts en retard">${owe}</span>` : id === 'actualites' && news ? $t`<span class="badge new" title="Nouvelles publications">${news}</span>` : ''}</button>`).join('');
  $('#tabnav').innerHTML = TABS.map(([id, l, i]) => [id, isMg() && id === 'operations' ? 'Vola' : l, i]).map(([id, l, i]) => $t`<button class="nav ${page === id || (id === '_more' && !TABS.some(t => t[0] === page)) ? 'on' : ''}" onclick="${id === '_more' ? 'openMore()' : `go('${id}')`}">${ic(i)}<span>${l}</span></button>`).join('');
  $('#side-find').innerHTML = $t`${ic('search')}<span>Rechercher…</span><kbd>Ctrl K</kbd>`;
  const org = (sel, txt) => document.querySelectorAll(sel).forEach(e => { e.textContent = txt; });
  org('.org-name', S.settings.name); org('.org-full', S.settings.fullName || 'Association familiale'); org('.brand .logo', orgInitials());
  $('#backup-info').innerHTML = S.settings.lastBackup ? $t`Dernière sauvegarde : <b>${fdate(S.settings.lastBackup)}</b>` : $t`<b style="color:#f3b8b8">Aucune sauvegarde</b> — pensez à sauvegarder`;
}
function go(p) { page = p; location.hash = p; closeModal(); render(); window.scrollTo(0, 0); }
function render() { document.body.dataset.page = page; idxReset(); renderNav(); $('#main').innerHTML = (S.settings.demo ? demoBanner() : '') + (Pages[page] || Pages.dashboard)(); afterRender(); }
// Recherche : on attend la fin de la frappe, puis on redessine la liste sans toucher au champ (le clavier du téléphone reste ouvert)
let seekT;
function seek(el, set) { set(el.value); clearTimeout(seekT); seekT = setTimeout(() => seekDraw(el), 180); }
function seekDraw(el) {
  const bar = el.closest('.filters'), box = document.createElement('div'); if (!bar || !bar.isConnected) return;
  box.innerHTML = Pages[page](); const to = box.querySelector('.filters'); if (!to) return render();
  while (bar.nextSibling) bar.nextSibling.remove();
  while (to.nextSibling) bar.parentNode.append(to.nextSibling);
  afterRender(); pruneActions($('#main'));
}
// Listes : sur téléphone, toute la ligne s'ouvre ; sur ordinateur, la première case
const tapRow = e => !e.target.closest('button,a,select,input') && (matchMedia('(max-width:860px)').matches || !!e.target.closest('.main-cell'));
let afterHooks = [];
function afterRender() { afterHooks.forEach(f => f()); afterHooks = []; mFill($('#main')); }
function demoBanner() { return $t`<div class="banner"><span>${ic('alert')} Vous consultez des <b>données de démonstration</b>. Quand vous êtes prêt, démarrez avec les vraies données de votre association.</span><span style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn gold sm" onclick="openSetup()">Démarrer avec nos données</button><button class="btn ghost sm" onclick="leaveExample()">Quitter l'exemple</button></span></div>`; }
function openMore() {
  sheet('Plus', $t`<div class="grid" style="gap:6px">${PAGES.filter(p => !TABS.some(t => t[0] === p[0])).map(([id, l, i]) => $t`<button class="btn sec block" style="justify-content:flex-start;padding:13px" onclick="go('${id}')">${ic(i)} ${l}</button>`).join('')}
  <button class="btn sec block" style="justify-content:flex-start;padding:13px" onclick="exportBackup()">${ic('save')} Sauvegarder les données</button><button class="btn sec block" style="justify-content:flex-start;padding:13px" onclick="openNews()">${ic('news')} Ce qui est nouveau</button></div>
  <div class="small muted" style="margin:16px 0 6px">Taille du texte</div>${sizeChoice()}<div class="small muted" style="margin:16px 0 6px">Langue</div>${langChoice()}`, '');
}

/* ---------- Fenêtres & messages ---------- */
// Un guillemet, un « : » ou un « ? » ne passe jamais seul à la ligne suivante. Les champs et les listes de choix ne sont pas touchés : leur texte est une donnée
function glue(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), L = [], ONE = /(\b(?:[A-Z]-\d{4}-\d{3,}|0\d\d \d\d \d{3} \d\d)\b)/; // n° de pièce, n° de téléphone : d'un seul tenant
  for (let n; (n = w.nextNode());) if ((/« | [»:;?!%]/.test(n.data) || ONE.test(n.data)) && !/^(OPTION|TEXTAREA|SCRIPT|STYLE|TITLE|NO-BR)$/i.test((n.parentNode || {}).nodeName)) L.push(n);
  for (const n of L) {
    const t = n.data.replace(/« /g, '«\u00a0').replace(/ (?=[»:;?!%])/g, '\u00a0'), P = t.split(ONE); if (t !== n.data) n.data = t;
    if (P.length > 1 && n.parentNode.nodeType === 1 && !/flex|grid/.test(getComputedStyle(n.parentNode).display)) n.replaceWith(...P.map((x, k) => { if (k % 2 === 0) return x; const e = document.createElement('no-br'); e.textContent = x; return e; }).filter(x => x !== ''));
  }
}
new MutationObserver(L => L.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) glue(n); else if (n.nodeType === 3 && n.parentNode) glue(n.parentNode); }))).observe(document.documentElement, { childList: true, subtree: true });

// wide : fenêtre large ; « stick » : large, avec les boutons toujours visibles en bas
function sheet(title, body, foot, wide) {
  backMark(); sheetDirty = false; $('#sheet').scrollTop = 0;
  $('#sheet').className = `sheet${wide ? ' wide' : ''}${wide === 'stick' ? ' stick' : ''}`;
  $('#sheet').innerHTML = $t`<div class="sheet-h"><h2>${title}</h2><button class="icon-btn" onclick="closeModal()" aria-label="Fermer">${ic('x')}</button></div><div class="sheet-b">${body}</div>${foot ? $t`<div class="sheet-f">${foot}</div>` : ''}`;
  $('#modal').classList.add('open'); mFill($('#sheet'));
  setTimeout(() => { const f = $('#sheet .sheet-b input:not([type=checkbox]):not([type=date]), #sheet .sheet-b select'); if (f && matchMedia('(min-width:861px)').matches) f.focus(); }, 60);
}
function closeModal() { $('#modal').classList.remove('open'); sheetDirty = false; if (drawLater) { drawLater = false; render(); } else if (LINK) setTimeout(linkGo, 60); } // LINK : lien ouvert pendant une saisie (actu.js)
// Toucher à côté, touche Échap ou bouton Retour : une saisie commencée n'est jamais perdue sans prévenir
let sheetDirty = false;
['input', 'change'].forEach(ev => $('#sheet').addEventListener(ev, e => { if (e.target.type !== 'search') sheetDirty = true; }));
function dismiss() { if (viewerOn()) { viewerOff(); return !modalOpen(); } if (sheetDirty && !confirm($x('Fermer sans enregistrer ?'))) return false; closeModal(); return true; }
/* Bouton Retour du téléphone : il ferme la fenêtre ouverte, au lieu de changer de page ou de quitter l'application */
let backAt = !!(history.state || {}).win, backUrl = location.href; // l'étape actuelle de l'historique a été ajoutée pour une fenêtre
function backMark() { if ((history.state || {}).win) return; try { history.pushState({ win: 1 }, ''); backAt = true; backUrl = location.href; } catch { /* trop de fenêtres d'affilée : le navigateur refuse, sans conséquence */ } }
window.addEventListener('popstate', () => {
  const was = backAt && location.href === backUrl; backAt = !!(history.state || {}).win; backUrl = location.href;
  if (!was || backAt) return;
  if (!winOpen()) history.back(); // fenêtre déjà fermée : ce retour compte pour la page d'avant
  else if (!dismiss()) backMark();
});
let toastT;
// undo : ce que fait le bouton « Annuler » du message (juste après une suppression)
function toast(t, undo) {
  const e = $('#toast'), hide = () => e.classList.remove('show', 'act'); e.textContent = $x(t); e.classList.toggle('act', !!undo);
  if (undo) { const b = document.createElement('button'); b.type = 'button'; b.textContent = isMg() ? 'Averina' : 'Annuler'; b.onclick = () => { hide(); undo(); }; e.append(b); }
  e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(hide, undo ? 10000 : Math.max(2600, Math.min(9000, e.textContent.length * 60))); // le temps de lire
}
// Message venu tout seul (mise à jour, synchronisation) : il attend son tour, pour ne pas effacer le précédent ni son bouton « Annuler »
const toastNext = t => $('#toast').classList.contains('show') ? setTimeout(toastNext, 500, t) : toast(t);
const opt = (v, l, sel) => $t`<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(l)}</option>`;
const memberOptions = (sel, list = S.members) => list.slice().sort((a, b) => callName(a).localeCompare(callName(b))).map(m => opt(m.id, optName(m), m.id === sel)).join('');
const amountField = (id, val, label = 'Montant (Ar)', hint = 'Saisissez le montant en ariary') => $t`<div class="field"><label for="${id}">${label}</label><input class="input amount-in" id="${id}" inputmode="numeric" autocomplete="off" value="${val ? num(val) : ''}" placeholder="0" oninput="fmtAmt(this)"><div class="hint" id="${id}_w" data-h="${esc(hint)}">${val ? arLettres(val) : esc(hint)}</div></div>`;
function fmtAmt(el) { const v = parseAmt(el.value); el.value = v ? num(v) : ''; const w = $('#' + el.id + '_w'); if (w) w.textContent = v ? arLettres(v) : $x(w.dataset.h || ''); el.dispatchEvent(new Event('amount')); }
const modeChips = (sel = 'Espèces', id = 'f_mode') => $t`<div class="field"><label>Mode de paiement</label><div class="chips" id="${id}">${MODES.map(m => $t`<button type="button" class="${m === sel ? 'on' : ''}" onclick="pickChip(this);syncAccount()">${m}</button>`).join('')}</div></div>`;
const accountSelect = (sel = 'caisse', id = 'f_acc', label = 'Compte concerné') => $t`<div class="field"><label for="${id}">${label}</label><select class="select" id="${id}">${accounts().map(a => opt(a.id, a.name, a.id === sel)).join('')}</select></div>`;
function pickChip(b) { b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
const chipVal = id => $fr(($(`#${id} button.on`) || {}).textContent); // les données restent en français, quelle que soit la langue affichée
function syncAccount() { const m = chipVal('f_mode'), a = $('#f_acc'); if (m && a) a.value = MODE_ACCOUNT[m]; }
const v = id => ($('#' + id) || {}).value;
// Texte saisi dans un formulaire ; s'il n'a pas changé, on garde celui des données (il est parfois affiché traduit)
const vt = (id, old) => { const s = (v(id) || '').trim(); return old && s === $x(old).trim() ? old : s; };

/* ---------- Choix d'une nouvelle opération : entrée, sortie ou mouvement entre caisses ---------- */
const sensPill = t => t.type === 'in' ? $t`<span class="pill xs ok">Entrée</span>` : t.type === 'out' ? $t`<span class="pill xs ko">Sortie</span>` : $t`<span class="pill xs ne">Mouvement</span>`;
function openNew() {
  const b = (fn, i, t, d) => $t`<button class="btn sec block" style="justify-content:flex-start;padding:12px 14px;text-align:left;gap:12px" onclick="${fn}">${ic(i)}<span><b style="display:block">${t}</b><span class="muted small" style="font-weight:500;white-space:normal">${d}</span></span></button>`;
  const g = (t, cls, d, items) => $t`<div style="margin-bottom:16px"><div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><span class="pill ${cls}">${t}</span><span class="small muted">${d}</span></div><div class="grid" style="gap:8px">${items}</div></div>`;
  sheet('Nouvelle opération',
    g('Entrée d\'argent', 'ok', 'l\'argent arrive dans une caisse', b('openPay()', 'coins', 'Un membre paie', 'Cotisation, activités, collectes : tout ce qu\'il doit, en une fois') + b('openInbox()', 'inbox', 'Lire un message reçu', 'MVola, Orange Money, Airtel Money, ou « J\'ai payé » d\'un membre') + b('openGroup()', 'users', 'Encaisser plusieurs personnes', 'À une réunion : cochez ceux qui paient') + b("openTx('in')", 'down', 'Autre entrée', 'Don, intérêts bancaires…')) +
    g('Sortie d\'argent', 'ko', 'l\'argent quitte l\'association', b('openAide()', 'heart', 'Aide de solidarité à un membre', 'Deuil, maladie, mariage… selon le barème') + b("openTx('out','',{preset:'participation'})", 'flag', 'Participation de l\'association', 'L\'association participe à une opération précise') + b("openTx('out')", 'up', 'Autre sortie', 'Achats, frais, dépense d\'une activité…')) +
    g('Mouvement entre caisses', 'ne', 'le total ne change pas', b("openTx('tr','',{from:'mobile',to:'caisse'})", 'swap', 'Retrait Mobile Money en espèces', 'Le Mobile Money baisse, les espèces augmentent') + b("openTx('tr','',{from:'caisse',to:'banque'})", 'bank', 'Dépôt des espèces à la banque', 'Les espèces baissent, la Caisse d\'Épargne augmente') + b("openTx('tr')", 'swap', 'Autre mouvement', 'Retrait à la banque, envoi vers Mobile Money…') + b('openCount()', 'bill', 'Compter l\'argent', 'Vérifier que chaque caisse correspond à l\'application')) +
    g('Dettes et prêts', 'go', 'ni recette ni dépense', b('openLoan()', 'hand', 'Emprunter de l\'argent', 'La caisse est vide : quelqu\'un prête à l\'association') + b('openPayDebt()', 'coins', 'Payer ce que l\'association doit', 'Rembourser un emprunt, verser une aide promise') + b('openLend()', 'lend', 'Prêter de l\'argent', 'À un membre ou à une personne extérieure') + b('openPayDebt(true)', 'down', 'Recevoir un remboursement', 'Une personne rend l\'argent prêté')));
}

/* ---------- Cotisation ---------- */
function openCotis(mid) {
  const list = S.members.filter(m => !m.exempt && memberActive(m, today()));
  const m0 = mById(mid) || list[0];
  if (!m0) return toast('Ajoutez d\'abord un membre');
  sheet('Encaisser une cotisation', $t`
    <div class="field"><label for="c_mem">Membre</label><select class="select" id="c_mem" onchange="cotisUpdate(true)">${memberOptions(m0.id, list)}</select><div class="hint" id="c_state"></div></div>
    <div class="field"><label>Nombre de mois payés</label><div class="chips" id="c_n">${[1, 2, 3, 6, 12].map(n => $t`<button type="button" onclick="pickChip(this);cotisUpdate()">${n === 12 ? '12 mois (1 an)' : $t`${n} mois`}</button>`).join('')}</div></div>
    ${amountField('c_amt', 0)}
    <div class="alert ok" id="c_cover" style="margin-top:-4px"></div>
    ${modeChips(m0.phone ? 'MVola' : 'Espèces')}
    <div class="f2">${accountSelect(MODE_ACCOUNT[m0.phone ? 'MVola' : 'Espèces'])}<div class="field"><label for="c_date">Date</label><input class="input" type="date" id="c_date" value="${today()}"></div></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveCotis()">${ic('receipt')} Encaisser et éditer le reçu</button>`);
  $('#c_amt').addEventListener('amount', cotisCover);
  cotisUpdate(true);
}
function cotisUpdate(memberChanged) {
  const m = mById(v('c_mem')), st = cotisStatus(m);
  if (memberChanged) { const n = m.plan === 'annuel' ? 12 : Math.max(1, st.monthsLate || 1); const want = [1, 2, 3, 6, 12].includes(n) ? n : 1; document.querySelectorAll('#c_n button').forEach(b => b.classList.toggle('on', parseInt(b.textContent) === want)); }
  const n = parseInt(chipVal('c_n')) || 1; $('#c_amt').value = num(monthsCost(S.settings, duesStart(m), st, n)); fmtAmt($('#c_amt'));
  $('#c_state').innerHTML = $t`Formule ${m.plan === 'annuel' ? 'annuelle' : 'mensuelle'} · ${st.arrears ? $t`<span class="bad">${st.monthsLate} mois de retard (${ar(st.arrears)})</span>` : st.advance ? $t`<span class="good">En avance de ${ar(st.advance)}</span>` : $t`<span class="good">À jour</span>`}`;
  const more = obligations(m).items.filter(i => i.kind !== 'Cotisation'); if (more.length) $('#c_state').insertAdjacentHTML('beforeend', $t`<br>Doit aussi ${ar(sum(more))} pour les activités. <button type="button" class="link" onclick="openPay('${m.id}')">Tout encaisser</button>`);
}
function cotisCover() {
  const m = mById(v('c_mem')), amt = parseAmt(v('c_amt')), el = $('#c_cover');
  if (!amt || !S.settings.fee) { el.style.display = 'none'; return; }
  el.style.display = ''; el.className = 'alert ok'; el.textContent = coverText(cotisNext(m, amt, v('c_date') || today()));
}
function saveCotis() {
  const m = mById(v('c_mem')), amt = parseAmt(v('c_amt')), date = v('c_date') || today();
  if (!amt) return toast('Saisissez un montant');
  const p = cotisParts(m, amt, date), t = addTx({ type: 'in', amount: amt, cat: 'Cotisation', label: p.label, date, member: m.id, mode: chipVal('f_mode'), account: v('f_acc'), months: p.months });
  render(); showReceipt(t.id); toast('Cotisation encaissée');
}

/* ---------- Contribution à une activité ---------- */
function openContrib(cid, mid) {
  const open = S.collectes.filter(c => !c.closed);
  if (!open.length) { toast('Créez d\'abord une activité ou collecte'); return go('collectes'); }
  const c0 = cById(cid) || open[0];
  sheet('Contribution à une activité', $t`
    <div class="field"><label for="k_col">Activité / collecte</label><select class="select" id="k_col" onchange="contribUpdate()">${open.map(c => opt(c.id, $t`${c.title} — ${ar(c.amount)} par membre`, c.id === c0.id)).join('')}</select></div>
    <div class="field"><label for="k_mem">Membre</label><select class="select" id="k_mem" onchange="contribUpdate(true)"></select><div class="hint" id="k_state"></div></div>
    ${amountField('k_amt', 0)}${modeChips('Espèces')}
    <div class="f2">${accountSelect('caisse')}<div class="field"><label for="k_date">Date</label><input class="input" type="date" id="k_date" value="${today()}"></div></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveContrib()">${ic('receipt')} Enregistrer et éditer le reçu</button>`);
  contribUpdate(false, mid);
}
function contribUpdate(memberOnly, mid) {
  const c = cById(v('k_col'));
  if (!memberOnly) { const ms = collecteMembers(c), unpaid = ms.filter(m => contribPaid(c, m.id) < c.amount); $('#k_mem').innerHTML = memberOptions(mid || (unpaid[0] || ms[0] || {}).id, ms.length ? ms : S.members); }
  const m = mById(v('k_mem')); if (!m) return;
  const rest = Math.max(0, c.amount - contribPaid(c, m.id));
  $('#k_state').innerHTML = rest ? $t`Reste à verser : <b>${ar(rest)}</b>` : $t`<span class="good">Déjà réglé en totalité</span>`;
  $('#k_amt').value = rest ? num(rest) : ''; fmtAmt($('#k_amt'));
}
function saveContrib() {
  const c = cById(v('k_col')), m = mById(v('k_mem')), amt = parseAmt(v('k_amt'));
  if (!amt || !m) return toast('Choisissez un membre et un montant');
  const t = addTx({ type: 'in', amount: amt, cat: 'Contribution activité', label: c.title, date: v('k_date') || today(), member: m.id, collecte: c.id, mode: chipVal('f_mode'), account: v('f_acc') });
  render(); showReceipt(t.id); toast('Contribution enregistrée');
}

/* ---------- Aide de solidarité (barème statutaire) ---------- */
function openAide(mid, pre = {}) {
  SHORT = null;
  const list = S.members.filter(m => memberActive(m, today()));
  if (!list.length) return toast('Ajoutez d\'abord un membre');
  sheet('Verser une aide de solidarité', $t`
    <div class="field"><label for="a_mem">Membre bénéficiaire</label><select class="select" id="a_mem" onchange="aideCheck()">${memberOptions(mid || list[0].id, list)}</select></div>
    <div class="field"><label for="a_type">Événement</label><select class="select" id="a_type" onchange="aideType()">${S.settings.aides.map(a => opt(a.id, a.label + (a.amount ? ' — ' + ar(a.amount) : ' — montant libre'))).join('')}</select><div class="hint">Montants fixés dans Paramètres &amp; statuts</div></div>
    ${amountField('a_amt', 0, 'Montant de l\'aide (Ar)')}
    <div id="a_elig"></div>
    <div class="field"><label for="a_note">Précision (facultatif)</label><input class="input" id="a_note" value="${esc(pre.note || '')}" placeholder="Ex : décès de la mère de Hery, le 12 mars"></div>
    ${wayField(pre.way)}<div id="w_now">${modeChips(pre.mode || 'Espèces')}${accountSelect(pre.acc || 'caisse', 'f_acc', 'Payé depuis')}${sendField(pre.fee)}</div>
    <div class="f2"><div class="field"><label for="a_date">Date</label><input class="input" type="date" id="a_date" value="${pre.date || today()}"></div>${dueInput('w_due', '', DEBT.aide.due)}</div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveAide()">${ic('heart')} Enregistrer l'aide</button>`);
  $('#a_amt').addEventListener('amount', () => aideCheck()); $('#f_fee').addEventListener('amount', () => aideCheck(true)); onMode(() => aideCheck(true));
  const k = pre.amount && S.settings.aides.find(a => a.amount === pre.amount); if (k) $('#a_type').value = k.id; aideType(); if (pre.amount) { $('#a_amt').value = num(pre.amount); fmtAmt($('#a_amt')); } wayDraw();
}
function aideType() { const a = S.settings.aides.find(x => x.id === v('a_type')); $('#a_amt').value = a.amount ? num(a.amount) : ''; fmtAmt($('#a_amt')); aideCheck(); }
// same : seule la façon de payer a changé, l'exception déjà cochée reste cochée
function aideCheck(same) {
  sendShow();
  const m = mById(v('a_mem')), amt = parseAmt(v('a_amt')), e = eligibility(m, amt, v('a_date') || today()), bal = balanceAt(undefined, v('f_acc')), forced = same === true && ($('#a_force') || {}).checked;
  const D = debtsOf(m.id), owes = sum(D.filter(isLent), d => debtRest(d)), prom = D.find(d => d.kind === 'aide' && d.aide === v('a_type'));
  const warnFunds = (prom ? $t`<div class="alert wa">Cette aide lui est déjà promise : ${ar(debtRest(prom))}. <button type="button" class="link" onclick="openRepay('${prom.id}')">Verser l'aide promise</button></div>` : '') + (owes ? $t`<div class="alert wa">Cette personne doit encore rendre ${ar(owes)} à l'association.</div>` : '') +
    (way() === 'now' && amt + sendFee() > bal ? $t`<div class="alert wa">Il manque ${ar(amt + sendFee() - bal)} dans cette caisse. Continuez : l'application propose des solutions.</div>` : '') + (way() === 'now' ? asideNote(amt + sendFee()) : '');
  $('#a_elig').innerHTML = (e.ok ? $t`<div class="alert ok">Membre éligible selon les statuts${e.already ? $t` · déjà ${ar(e.already)} d'aides reçues ou promises cette année` : ''}.</div>`
    : $t`<div class="alert ko"><b>Conditions des statuts non remplies :</b><ul>${e.notes.map(n => $t`<li>${esc(n)}</li>`).join('')}</ul></div>
       <label class="check"><input type="checkbox" id="a_force" ${forced ? 'checked' : ''}> Accorder quand même (décision du bureau)</label>`) + warnFunds;
}
function saveAide() {
  const m = mById(v('a_mem')), amt = parseAmt(v('a_amt')), a = S.settings.aides.find(x => x.id === v('a_type'));
  if (!amt) return toast('Saisissez le montant de l\'aide');
  const e = eligibility(m, amt, v('a_date') || today());
  if (!e.ok && !($('#a_force') || {}).checked) return toast('Cochez « Accorder quand même » pour valider l\'exception');
  const t = { type: 'out', amount: amt, cat: 'Aide de solidarité', aide: a.id, label: `${a.label} — ${m.name}`, note: (v('a_note') + (!e.ok ? ' [Exception accordée par le bureau]' : '')).trim(), date: v('a_date') || today(), member: m.id, mode: chipVal('f_mode'), account: v('f_acc') };
  outSave(t, Object.assign({ msg: 'Aide enregistrée' }, way() === 'now' && withFee(t, sendFee())));
}

/* ---------- Opération libre (et modification de toute opération) ---------- */
let txType = 'in', txPend = false; // txPend : ce mouvement complète une caisse pour payer la sortie en attente (dettes.js)
const TR_PRESETS = { 'mobile>caisse': 'Retrait Mobile Money en espèces', 'caisse>banque': 'Dépôt des espèces à la banque', 'banque>caisse': 'Retrait d\'espèces à la banque', 'caisse>mobile': 'Dépôt d\'espèces sur Mobile Money' };
// Frais liés à un mouvement : chacun devient une sortie (avec son propre bon), prise sur la caisse qui le paie
const FEES = {
  retrait: { s: 'Frais de retrait / transfert', l: 'Frais de retrait / transfert', cat: 'Frais de retrait / transfert', acc: () => [v('t_from'), v('t_to')].includes('mobile') ? 'mobile' : v('t_from') },
  deplacement: { s: 'Déplacement', l: 'Frais de déplacement', cat: 'Frais de déplacement', acc: () => 'caisse' },
  parking: { s: 'Parking (vélo, moto…)', l: 'Frais de parking', cat: 'Frais de parking', acc: () => 'caisse' },
  banque: { s: 'Frais bancaires', l: 'Frais bancaires', cat: 'Frais bancaires', acc: () => 'banque' }
};
const ACC_MODE = { caisse: 'Espèces', mobile: 'MVola', banque: 'Virement bancaire' };
const feeBlock = () => $t`<div class="field"><label>Frais liés à ce mouvement (facultatif)</label><div id="t_fees"></div>
  <div class="chips" id="t_feeadd">${Object.entries(FEES).map(([k, f]) => $t`<button type="button" onclick="feeAdd('${k}')">+ ${f.s}</button>`).join('')}</div>
  <div class="hint">Chaque frais devient une sortie, avec son propre bon, prise sur la caisse qui le paie.</div></div>`;
let feeN = 0;
function feeAdd(k, auto) {
  const f = FEES[k], id = `fee${++feeN}`, box = $('#t_fees'); if (!box) return;
  const row = document.createElement('div'); row.className = 'fee'; row.dataset.k = k; if (auto) row.dataset.auto = '1';
  row.innerHTML = $t`<div class="fee-h"><b>${f.l}</b><button type="button" class="link" onclick="this.closest('.fee').remove();txPreview()">Retirer</button></div>
    <div class="f2"><div class="field"><label for="${id}">Montant (Ar)</label><input class="input amount-in" id="${id}" inputmode="numeric" autocomplete="off" placeholder="0" oninput="fmtAmt(this)"></div>
    <div class="field"><label for="${id}_a">Payé depuis</label><select class="select" id="${id}_a">${accounts().map(a => opt(a.id, a.name, a.id === f.acc())).join('')}</select></div></div>`;
  box.appendChild(row); $('#' + id).addEventListener('amount', txPreview); $('#' + id + '_a').addEventListener('change', txPreview);
  if (!auto) $('#' + id).focus();
  txPreview();
}
// Un retrait Mobile Money a toujours des frais de retrait ; le dépôt à la banque n'en a pas forcément (déplacement, parking : à ajouter si besoin)
function feeAuto(k, amt) {
  document.querySelectorAll('#t_fees .fee[data-auto]').forEach(r => { if (!parseAmt(r.querySelector('input').value)) r.remove(); });
  if ((k.startsWith('mobile>') || amt) && !$('#t_fees .fee[data-k=retrait]')) feeAdd('retrait', true);
  if (amt) { const e = $('#t_fees .fee[data-k=retrait] input'); e.value = num(amt); txPreview(); } // frais lus dans le message
}
// Frais d'envoi d'un paiement par Mobile Money : une sortie de plus, liée au paiement et prise sur la même caisse
const sendField = n => $t`<div class="field" id="f_feef" hidden><label for="f_fee">Frais d'envoi Mobile Money (facultatif)</label><input class="input" id="f_fee" inputmode="numeric" autocomplete="off" placeholder="0" value="${n ? num(n) : ''}" oninput="fmtAmt(this)"></div>`;
const sendFee = () => { const f = $('#f_feef'); return f && !f.hidden ? parseAmt(v('f_fee')) : 0; }, sendShow = () => { const f = $('#f_feef'); if (f) f.hidden = v('f_acc') !== 'mobile'; };
const withFee = (t, n) => n ? { send: n, net: t.amount + n, more: [{ type: 'out', amount: n, cat: FEES.retrait.cat, label: inFr(() => `Frais d'envoi — ${t.label}`), date: t.date, note: t.note }] } : {};
const feeRows = () => [...document.querySelectorAll('#t_fees .fee')].map(r => ({ k: r.dataset.k, amt: parseAmt(r.querySelector('input').value), acc: r.querySelector('select').value })).filter(x => x.amt > 0);
const trMax = () => balanceAt(undefined, v('t_from')) - feeRows().filter(x => x.acc === v('t_from')).reduce((s, x) => s + x.amt, 0);
function feeLinked(t) {
  const l = txOf('link', t.id);
  return l.length ? $t`<div class="field"><label>Frais liés</label>${l.map(x => $t`<div class="mv"><div><b>${esc(x.cat)}</b><span class="small muted">${esc(x.ref)} · ${esc(accName(x.account))}</span></div><span class="num bad">− ${ar(x.amount)}</span></div>`).join('')}<div class="hint">Chaque frais se modifie à part, depuis la liste des opérations.</div></div>` : '';
}
// Quand on change les caisses à la main : libellé, mode de paiement et frais suivent
function trSync() {
  const f = v('t_from'), to = v('t_to'), k = f + '>' + to, lab = $('#t_lab'), mob = [f, to].includes('mobile'), cur = chipVal('f_mode');
  if (lab && (!lab.value.trim() || Object.values(TR_PRESETS).includes($fr(lab.value)))) lab.value = $x(TR_PRESETS[k] || '');
  if (mob !== (MODE_ACCOUNT[cur] === 'mobile')) document.querySelectorAll('#f_mode button').forEach(b => b.classList.toggle('on', $fr(b.textContent) === (mob ? 'MVola' : 'Espèces')));
  document.querySelectorAll('#t_pre button').forEach(b => b.classList.toggle('on', (b.getAttribute('onclick') || '').includes(`'${k}'`)));
  feeAuto(k); txPreview();
}
function openTx(type = 'in', id, pre = {}) {
  const t = id ? S.tx.find(x => x.id === id) : null; if (t && t.debt && dById(t.debt)) return openDebtTx(id);
  txType = t ? t.type : type; txPend = !!pre.pend && !!SHORT; if (!txPend) SHORT = null;
  const up = t && t.direct && S.tx.find(x => x.id === t.link), neu = !t && txType === 'out';
  const L = { in: 'Entrée d\'argent', out: 'Sortie d\'argent', tr: 'Mouvement entre caisses' };
  const cat0 = t ? t.cat : (pre && pre.preset === 'participation') ? 'Participation de l\'association' : '';
  const from0 = t ? t.account : (pre && pre.from) || 'mobile', to0 = t ? t.to : (pre && pre.to) || 'caisse', key0 = from0 + '>' + to0;
  const help = { in: 'Entrée : de l\'argent arrive dans une caisse de l\'association.', out: 'Sortie : de l\'argent quitte l\'association. Indiquez à qui et pourquoi.', tr: 'Mouvement : l\'argent change seulement de caisse. Une caisse baisse, l\'autre augmente d\'autant : le total de l\'association ne change pas.' };
  const links = $t`<option value="">— Aucune —</option>${S.collectes.map(c => opt(c.id, c.title, t && t.collecte === c.id)).join('')}${(S.recurring || []).map(r => opt('r:' + r.id, $t`${r.title} (mensuelle)`, t && t.recur === r.id)).join('')}${goalOpts(t && t.goal)}`;
  sheet(t ? $t`Modifier l'opération ${t.ref}` : L[txType], $t`
    ${t || txPend || pre.msg ? '' : $t`<div class="seg">${[['in', 'Entrée'], ['out', 'Sortie'], ['tr', 'Mouvement']].map(([k, l]) => $t`<button type="button" class="${k === txType ? 'on' : ''}" onclick="openTx('${k}')">${l}</button>`).join('')}</div>`}
    <div class="alert ${txType === 'in' ? 'ok' : txType === 'out' && !up ? 'ko' : 'wa'}" style="margin-top:0">${txPend ? $t`Pour payer : <b>${esc(SHORT.t.label)}</b>. L'argent change de caisse, puis la somme est payée.` : up ? $t`Dépense avancée par <b>${esc(txPerson(up))}</b> : l'emprunt change avec elle, et aucune caisse ne bouge.` : help[txType]}</div>
    ${amountField('t_amt', t ? t.amount : pre.amount || 0)}
    ${txType === 'tr' ? $t`${t || txPend ? '' : $t`<div class="field"><label>Mouvement courant</label><div class="chips" id="t_pre">${Object.entries(TR_PRESETS).map(([k, l]) => $t`<button type="button" class="${k === key0 ? 'on' : ''}" onclick="pickChip(this);trPreset('${k}')">${l}</button>`).join('')}</div></div>`}
      <div class="f2">${accountSelect(from0, 't_from', 'Sort de la caisse')}${accountSelect(to0, 't_to', 'Entre dans la caisse')}</div><div class="prev" id="t_prev"></div>
      ${t ? feeLinked(t) : feeBlock()}`
    : $t`<div class="f2"><div class="field"><label for="t_cat">Nature</label><select class="select" id="t_cat">${(t && !CATS[txType].includes(t.cat) ? [t.cat] : []).concat(CATS[txType]).map(c => opt(c, c, c === cat0)).join('')}</select></div>
        <div class="field"><label for="t_mem">Membre concerné</label><select class="select" id="t_mem"><option value="">— Aucun —</option>${memberOptions(t ? t.member : pre.member)}</select></div></div>
      ${txType === 'out' ? $t`<div class="field"><label for="t_payee">Payé à (bénéficiaire, fournisseur, opération)</label><input class="input" id="t_payee" value="${esc(t ? $x(t.payee || '') : pre.who || '')}" placeholder="Ex : église du village, maçon, mariage de Gaby…"></div>` : ''}
      <div class="field"><label for="t_col">Activité liée</label><select class="select" id="t_col">${links}</select></div>`}
    <div class="field"><label for="t_lab">Libellé</label><input class="input" id="t_lab" value="${esc(t || txType === 'tr' ? $x(t ? t.label : TR_PRESETS[key0] || '') : txType === 'in' && pre.who ? $t`Reçu de ${pre.who}` : '')}" placeholder="${txType === 'out' ? 'Ex : Participation à la construction du temple' : 'Décrivez l\'opération'}"></div>
    ${neu ? $t`${wayField(pre.way)}<div id="w_now">${modeChips(pre.mode || ACC_MODE[pre.acc || 'caisse'])}${accountSelect(pre.acc || 'caisse', 'f_acc', 'Sort de la caisse')}${sendField(pre.fee)}</div>` : up ? '' : modeChips(t ? t.mode : pre.mode || (txType === 'tr' && [from0, to0].includes('mobile') ? 'MVola' : ACC_MODE[pre.acc || 'caisse']))}
    <div class="f2">${neu || up ? '' : txType === 'tr' ? '<div></div>' : accountSelect(t ? t.account : pre.acc || 'caisse', 'f_acc', txType === 'in' ? 'Entre dans la caisse' : 'Sort de la caisse')}<div class="field"><label for="t_date">Date</label><input class="input" type="date" id="t_date" value="${t ? t.date : pre.date || today()}"></div>${neu ? dueInput('w_due', '', DEBT.payer.due) : ''}</div>${txType === 'tr' ? '' : '<div class="prev" id="t_prev"></div>'}
    <div class="field"><label for="t_note">Justificatif / note</label><input class="input" id="t_note" value="${esc(t ? $x(t.note || '') : pre.note || '')}" placeholder="N° de facture, référence MVola, n° de bordereau…"></div>`,
    $t`${t ? $t`<button class="btn danger" style="margin-right:auto" onclick="delTx('${t.id}')">${ic('trash')} Supprimer</button>` : ''}<button class="btn sec" onclick="${txPend ? 'openShort()' : 'closeModal()'}">${txPend ? 'Retour' : 'Annuler'}</button><button class="btn pri" onclick="saveTx('${t ? t.id : ''}')">Enregistrer</button>`);
  txEdit = t ? t.id : ''; txWire(); if (neu) wayDraw();
  if (txType === 'tr' && !t) feeAuto(key0, pre.fee);
}
function trPreset(k) { const [f, t] = k.split('>'); $('#t_from').value = f; $('#t_to').value = t; $('#t_lab').value = $x(TR_PRESETS[k]); const m = f === 'mobile' || t === 'mobile' ? 'MVola' : 'Espèces'; document.querySelectorAll('#f_mode button').forEach(b => b.classList.toggle('on', $fr(b.textContent) === m)); feeAuto(k); txPreview(); }
let txEdit = '';
// Effet d'une opération déjà enregistrée sur une caisse (pour l'aperçu quand on la modifie)
const accEffect = (t, a) => !t ? 0 : t.type === 'tr' ? (t.to === a ? t.amount : 0) - (t.account === a ? t.amount : 0) : t.account === a ? (t.type === 'in' ? t.amount : -t.amount) : 0;
function txWire() {
  const amt = $('#t_amt'), fee = $('#f_fee'); if (amt) amt.addEventListener('amount', txPreview); if (fee) fee.addEventListener('amount', txPreview);
  ['f_acc', 't_from', 't_to'].forEach(id => { const e = $('#' + id); if (e) e.addEventListener('change', txType === 'tr' && !txEdit && id !== 'f_acc' ? trSync : txPreview); });
  document.querySelectorAll('#f_mode button').forEach(b => b.addEventListener('click', () => setTimeout(txPreview)));
  txPreview();
}
// Aperçu : ce que l'opération enlève ou ajoute à chaque caisse
function txPreview() {
  const box = $('#t_prev'); if (!box) return; const amt = parseAmt(v('t_amt')), t = txEdit && S.tx.find(x => x.id === txEdit), neu = !t && txType === 'out';
  sendShow(); if (t && t.direct) { box.hidden = true; return; } if (neu && way() !== 'now') { box.innerHTML = wayPrev(amt); return; }
  const bal = a => balanceAt(undefined, a) - accEffect(t, a);
  const line = (a, d) => { const b = bal(a), after = b + d; return { neg: d < 0 && after < 0, h: $t`<div class="mv"><div><b>${esc(accName(a))}</b><span class="small muted">${ar(b)} → <b class="${after < 0 ? 'bad' : ''}">${ar(after)}</b></span></div><span class="num ${d > 0 ? 'good' : d < 0 ? 'bad' : 'muted'}">${d > 0 ? '+ ' : d < 0 ? '− ' : ''}${ar(Math.abs(d))}</span></div>` }; };
  let ls, extra = '';
  if (txType === 'tr') {
    const f = v('t_from'), to = v('t_to');
    if (f === to) { box.innerHTML = $t`<div class="small bad">Choisissez deux caisses différentes.</div>`; return; }
    const fs = t ? [] : feeRows(), d = {}, add = (a, x) => { d[a] = (d[a] || 0) + x; }, tf = fs.reduce((s, x) => s + x.amt, 0), all = t ? 0 : trMax();
    add(f, -amt); add(to, amt); fs.forEach(x => add(x.acc, -x.amt));
    ls = Object.entries(d).map(([a, x]) => line(a, x));
    extra = $t`<div class="small muted" style="margin-top:6px">${tf ? $t`Dont frais : − ${ar(tf)}, enregistrés comme sorties. Total de l'association : ${ar(balanceAt())} → <b>${ar(balanceAt() - tf)}</b>.` : $t`Total de l'association inchangé : ${ar(balanceAt())}.`}${all > 0 ? $t` <button type="button" class="link" onclick="trAll()">Tout transférer (${ar(all)})</button>` : ''}</div>`;
  } else ls = [line(v('f_acc'), txType === 'in' ? amt : -amt - sendFee())];
  box.innerHTML = $t`<div class="l">Effet sur les caisses</div>${ls.map(x => x.h).join('')}${extra}${ls.some(x => x.neg) ? $t`<div class="alert ko" style="margin:8px 0 0">${neu ? $t`Il manque ${ar(amt + sendFee() - bal(v('f_acc')))} dans cette caisse. Continuez : l'application propose des solutions.` : 'Le solde deviendrait négatif : vérifiez le montant ou la caisse choisie.'}</div>` : ''}${!t && txType === 'out' ? asideNote(amt + sendFee(), (v('t_col') || '').startsWith('g:') && v('t_col').slice(2)) : ''}${!t && txType === 'tr' && payStop({ account: v('t_from'), date: v('t_date') || today() }) ? $t`<div class="alert ko" style="margin:8px 0 0">${stopText(signState())}</div>` : ''}`;
}
function trAll() { const e = $('#t_amt'); e.value = Math.max(0, trMax()); fmtAmt(e); }
function saveTx(id) {
  const amt = parseAmt(v('t_amt')), was = id && S.tx.find(x => x.id === id); if (!amt) return toast('Saisissez un montant');
  const o = { amount: amt, mode: chipVal('f_mode'), date: v('t_date') || today(), note: vt('t_note', was && was.note) };
  if (txType === 'tr') { Object.assign(o, { cat: 'Mouvement entre caisses', account: v('t_from'), to: v('t_to') }); if (o.account === o.to) return toast('Choisissez deux caisses différentes'); }
  else { const col = v('t_col') || ''; Object.assign(o, { cat: v('t_cat'), member: v('t_mem'), account: v('f_acc'), collecte: col && !/^[rg]:/.test(col) ? col : undefined, recur: col.startsWith('r:') ? col.slice(2) : undefined, goal: col.startsWith('g:') ? col.slice(2) : undefined }); if (txType === 'out') o.payee = vt('t_payee', was && was.payee); }
  const up = was && was.direct && S.tx.find(x => x.id === was.link), d0 = up && dById(up.debt); if (up) Object.assign(o, { account: was.account, mode: was.mode }); if (d0 && !debtFits(d0, up, amt)) return;
  const lab = v('t_lab').trim();
  o.label = (was && lab === $x(was.label) ? was.label : $fr(lab)) || (txType === 'tr' ? `${accName(o.account)} → ${accName(o.to)}` : o.cat + (o.payee ? ' — ' + o.payee : o.member ? ' — ' + inFr(() => callName(mById(o.member))) : ''));
  if (!id && txType === 'out') { const t = Object.assign({ type: 'out' }, o); return outSave(t, way() === 'now' ? withFee(t, sendFee()) : {}); } // caisse vide, retrait bloqué, avance ou paiement plus tard : dettes.js
  const fees = !id && txType === 'tr' ? feeRows() : [], old = id && S.tx.find(x => x.id === id), d = {}, add = (a, x) => { d[a] = (d[a] || 0) + x; };
  if (txType === 'tr') { add(o.account, -amt); add(o.to, amt); } else add(o.account, txType === 'in' ? amt : -amt);
  fees.forEach(x => add(x.acc, -x.amt));
  const neg = Object.entries(d).filter(([, x]) => x < 0).map(([a, x]) => [a, balanceAt(undefined, a) - accEffect(old, a) + x]).filter(([, b]) => b < 0);
  if (neg.length && !up && !confirm($t`Après cette opération, ${neg.map(([a, b]) => $t`${accName(a)} serait à ${ar(b)}`).join($x(' et '))}. Enregistrer quand même ?`)) return;
  let nt;
  if (old) { if (d0) debtTxSet(d0, up, { amount: amt, date: o.date }); Object.assign(old, o); save(); }
  else {
    nt = addTx(Object.assign({ type: txType }, o));
    for (const x of fees) addTx({ type: 'out', amount: x.amt, cat: FEES[x.k].cat, label: `${FEES[x.k].l} — ${o.label}`, date: o.date, account: x.acc, mode: x.acc === o.account ? o.mode : ACC_MODE[x.acc] || 'Espèces', note: o.note, link: nt.id });
  }
  if (txPend && SHORT) { toast('Mouvement enregistré'); return payOut(SHORT.t, SHORT); }
  closeModal(); render(); toast(old ? 'Opération modifiée' : fees.length ? $t`Mouvement et ${fees.length > 1 ? $t`${fees.length} frais enregistrés` : 'frais enregistrés'}` : 'Opération enregistrée');
  if (nt) showReceipt(nt.id);
}
function delTx(id) {
  const t = S.tx.find(x => x.id === id); if (t.direct && t.link && S.tx.some(x => x.id === t.link)) return delTx(t.link); // dépense avancée : elle part avec l'emprunt
  const l = S.tx.filter(x => x.link === id), tr = t.type === 'tr', lost = debtLoses(t); if (typeof lost === 'string') return toast(lost);
  if (!confirm($t`Supprimer l'opération ${t.ref} (${ar(t.amount)})${l.length ? $t` et ${l.length > 1 ? (tr ? $t`ses ${l.length} frais liés` : $t`ses ${l.length} opérations liées`) : tr ? 'son frais lié' : 'son opération liée'} (${l.map(x => `${x.ref} : ${ar(x.amount)}`).join(', ')})` : ''} ? Vous pourrez encore annuler juste après.${lost ? '\n\nLa fiche de cette dette sera supprimée aussi.' : ''}`)) return;
  withUndo(!l.length ? 'Opération supprimée' : tr ? 'Opération et frais supprimés' : 'Opérations supprimées', () => { S.tx = S.tx.filter(x => x.id !== id && x.link !== id); if (lost) S.debts = S.debts.filter(d => d.id !== t.debt); });
}

/* ---------- Documents : en-tête, reçu, impression ---------- */
function docHead(title, sub) {
  const s = S.settings;
  return $t`<div class="doc-head"><div class="doc-org"><div class="logo">${esc(orgInitials())}</div><div><b>${esc(s.name)}</b>${s.fullName ? $t`<span class="doc-full">${esc(s.fullName)}</span>` : ''}<span>Association familiale${s.siege ? ' · ' + esc(s.siege) : ''}</span><span>${esc(s.bank)}${s.accountNo ? $t` · Compte n° ${esc(s.accountNo)}` : ''}${s.phone ? $t` · Tél. ${esc(s.phone)}` : ''}</span></div></div>
  <div class="doc-title">${s.demo ? $t`<div class="demo-mark">Exemple · données fictives</div>` : ''}<h2>${title}</h2>${sub ? $t`<div>${sub}</div>` : ''}<div>Édité le ${fdate(today())}</div></div></div>`;
}
function docSign() { const s = S.settings; return $t`<div class="sign"><div>Le Trésorier<br><b>${esc(s.tresorier)}</b></div><div>Le Président<br><b>${esc(s.president)}</b></div></div>`; }
// Chaque opération a sa pièce : reçu (entrée), bon de sortie (sortie), pièce de mouvement (entre caisses)
const SENS = { in: 'Entrée d\'argent', out: 'Sortie d\'argent', tr: 'Mouvement entre caisses' };
const docTitle = t => t.type === 'out' ? 'Bon de sortie' : t.type === 'tr' ? 'Pièce de mouvement' : t.member || t.from ? 'Reçu' : 'Pièce d\'entrée';
const docName = t => isMg() && docTitle(t) === 'Reçu' ? 'Rosia' : $x(docTitle(t)); // en malgache, « Reçu » a deux sens : la pièce (rosia) et l'argent reçu (voaray)
const payeeOf = t => t.payee || (t.member ? offName(mById(t.member)) : '');
const actOf = t => ((t.collecte && cById(t.collecte)) || (t.recur && rById(t.recur)) || (t.goal && gById(t.goal)) || {}).title || '';
function receiptHtml(t) {
  const m = mById(t.member), s = S.settings, act = actOf(t), fl = txOf('link', t.id), lk = t.link && S.tx.find(x => x.id === t.link), from = t.from || (m ? offName(m) : ''), d = t.debt && dById(t.debt), K = d && DEBT[d.kind];
  const row = (l, val) => val ? $t`<tr><td>${l}</td><td>${val}</td></tr>` : '';
  const sig = list => $t`<div class="sign" style="grid-template-columns:repeat(${list.length},1fr);gap:${list.length > 2 ? 18 : 40}px">${list.map(([l, n, g]) => signBox(l, n, g, t.amount)).join('')}</div>`;
  let who = '', place, words, foot;
  if (t.type === 'tr') {
    who = $t`<p>De <b>${esc(accName(t.account))}</b> vers <b>${esc(accName(t.to))}</b></p>`;
    place = row('Sort de', $t`<b>${esc(accName(t.account))}</b> <span class="bad">− ${ar(t.amount)}</span>`) + row('Entre dans', $t`<b>${esc(accName(t.to))}</b> <span class="good">+ ${ar(t.amount)}</span>`);
    words = 'Arrêtée la présente pièce à la somme de';
    foot = $t`<p class="small muted" style="margin-top:12px">Ce mouvement déplace l'argent d'une caisse à l'autre : le total de l'association ne change pas${fl.length ? ' (les frais liés sont des sorties, chacune avec son propre bon)' : ''}.</p>` + sig([['Le Trésorier', s.tresorier], ['Le Président', s.president]]);
  } else if (t.type === 'out') {
    who = $t`<p>${d && isLent(d) ? 'Prêté à' : 'Payé à'} : <b>${esc(payeeOf(t) || '—')}</b></p>`;
    place = t.direct ? '' : row('Sort de', $t`<b>${esc(accName(t.account))}</b>`);
    words = 'Arrêté le présent bon à la somme de';
    foot = sig([['Le Trésorier', s.tresorier], ['Le Président', s.president], [!d ? 'Le Bénéficiaire' : isLent(d) ? 'L\'Emprunteur' : d.kind === 'emprunt' ? 'Le Prêteur' : 'Le Bénéficiaire', payeeOf(t), t.sig]]);
  } else {
    who = from ? $t`<p>Reçu de : <b>${esc(from)}</b></p>` : '';
    place = t.direct ? '' : row('Entre dans', $t`<b>${esc(accName(t.account))}</b>`);
    words = from ? 'Arrêté le présent reçu à la somme de' : 'Arrêtée la présente pièce à la somme de';
    foot = $t`<div class="sign" style="grid-template-columns:1fr"><div style="max-width:240px;margin-left:auto">Le Trésorier<br><b>${esc(s.tresorier)}</b></div></div>`;
  }
  return $t`<div class="doc receipt" style="margin:0 auto">${docHead(docName(t), $t`N° ${esc(t.ref)}`)}
  <div class="sens ${t.type}">${t.direct ? 'Somme avancée : aucune caisse ne change' : SENS[t.type]}</div>${who}
  <div class="big">${ar(t.amount)}</div><p><i>${words} : ${arLettres(t.amount)}.</i></p>
  <table style="margin-top:14px"><tbody>
   ${row('Objet', $t`<b>${esc(t.label)}</b>`)}${t.type === 'tr' ? '' : row('Nature', esc(t.cat))}${row('Activité', esc(act))}
   ${row('Date', fdateL(t.date))}${t.direct ? '' : row('Mode de paiement', esc(t.mode || ''))}${place}${d ? (debtMade(d, t) ? row(K.due, d.due ? fdateL(d.due) : '') : row(K.rest, ar(debtAfter(d, t)))) : ''}${row('Ancien n°', t.refWas ? $t`${esc(t.refWas)} <span class="small">(changé à la synchronisation : ce numéro avait aussi été donné sur un autre appareil)</span>` : '')}${row('Justificatif / note', esc(t.note || ''))}${row(!lk || lk.type === 'tr' ? 'Lié au mouvement' : t.direct ? 'Avancé par' : 'Versé avec', lk ? (t.direct ? $t`<b>${esc(txPerson(lk))}</b> (${esc(lk.ref)})` : $t`${esc(lk.ref)} — ${esc(lk.label)}`) : '')}${row(t.direct ? 'Dépense payée' : t.type === 'tr' ? (fl.length > 1 ? 'Frais liés' : 'Frais lié') : fl.length > 1 ? 'Opérations liées' : 'Opération liée', fl.map(x => $t`${esc(x.ref)} · ${esc(x.cat)} : <span class="${x.type === 'in' ? 'good' : 'bad'}">${x.type === 'in' ? '+' : '−'} ${ar(x.amount)}</span>${t.direct ? '' : $t` (${esc(accName(x.account))})`}`).join('<br>'))}</tbody></table>${foot}</div>`;
}
function showReceipt(id) {
  const t = S.tx.find(x => x.id === id); if (!t) return;
  const d = t.debt && dById(t.debt);
  sheet(`${docName(t)} ${t.ref}`, $t`${ibHint()}${debtHint(t)}${payHint(t)}${d ? $t`<div class="alert wa" style="margin-top:0">${DEBT[d.kind].l} · ${esc(debtWho(d))} ${debtPill(d)} <button type="button" class="link" onclick="openDebt('${d.id}')">Voir la fiche</button></div>` : ''}${proofCard(t)}<div class="paper" style="padding:22px">${receiptHtml(t)}</div>`,
    $t`<button class="btn ghost" style="margin-right:auto" onclick="openTx('${t.type}','${t.id}')">${ic('edit')} Modifier</button><button class="btn sec" onclick="shareReceipt('${t.id}')">${ic('msg')} Envoyer par WhatsApp</button><button class="btn pri" onclick="printReceipt('${t.id}')">${ic('print')} Imprimer / PDF</button>`, true); mFill($('#sheet'));
}
function shareReceipt(id) {
  const t = S.tx.find(x => x.id === id), m = mById(t.member), act = actOf(t), from = t.from || (m ? offName(m) : ''), d = t.debt && dById(t.debt), lk = t.direct && t.link && S.tx.find(x => x.id === t.link), left = d && !debtMade(d, t) && `${$x(DEBT[d.kind].rest)} : ${ar(debtAfter(d, t))}`;
  const lines = t.type === 'tr'
    ? [$t`${accName(t.account)} → ${accName(t.to)} : *${ar(t.amount)}*`, `(${arLettres(t.amount)})`, $t`Objet : ${t.label}`, $t`Date : ${fdate(t.date)}`, 'L\'argent change seulement de caisse : le total de l\'association ne change pas.']
    : t.type === 'out'
      ? [$t`Montant : *${ar(t.amount)}* (${arLettres(t.amount)})`, $t`Payé à : ${payeeOf(t) || '—'}`, $t`Objet : ${t.label}`, $t`Nature : ${t.cat}`, act && $t`Activité : ${act}`, t.direct ? $t`Date : ${fdate(t.date)}` : $t`Date : ${fdate(t.date)} · sort de : ${accName(t.account)}`, lk && $t`Avancé par : ${txPerson(lk)}`, left]
      : [from && $t`Reçu de : ${from}`, $t`Montant : *${ar(t.amount)}* (${arLettres(t.amount)})`, $t`Objet : ${t.label}`, act && $t`Activité : ${act}`, t.direct ? $t`Date : ${fdate(t.date)}` : $t`Date : ${fdate(t.date)} · ${t.mode || ''}`, left, d ? 'Merci pour votre soutien à la famille !' : m && 'Merci pour votre contribution !'];
  shareText($t`*${S.settings.name}* — ${docName(t)} N° ${t.ref}\n${SENS[t.type]}\n` + lines.filter(Boolean).join('\n') + (t.type === 'in' && !d ? pageLine(m) : ''), docName(t) + ' ' + t.ref, d ? debtTel(d) : m && m.phone);
}
async function printHtml(html) {
  const p = $('#print'); p.innerHTML = $t`<div class="paper">${html}</div>`;
  if (p.querySelector('img[data-m]')) { toast('Préparation de l\'impression…'); await Promise.race([mFill(p), new Promise(r => setTimeout(r, 8000))]); } // les photos d'abord
  setTimeout(() => window.print(), 50);
}
