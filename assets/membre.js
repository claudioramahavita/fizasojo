/* ===== La page personnelle d'un membre, les paiements déclarés, les messages Mobile Money, la tournée des rappels, le bulletin du mois ===== */
'use strict';
Object.assign(IC, {
  send: '<path d="M21 3 10.5 13.5M21 3l-6.8 18-3.7-7.5L3 9.8z"/>',
  inbox: '<path d="M4 13 6.5 4.5h11L20 13v5.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 13h4.6l1.4 2.5h4l1.4-2.5H20"/>',
  idcard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.8" cy="10.6" r="2.1"/><path d="M5.6 16c.4-1.6 1.6-2.4 3.2-2.4s2.8.8 3.2 2.4M14.6 10h3.6M14.6 13.6h3.6"/>'
});

/* ---------- Où payer : les numéros Mobile Money de l'association ---------- */
const OPS = { 'MVola': 'payMv', 'Orange Money': 'payOm', 'Airtel Money': 'payAm' };
const tel9 = n => waNumber(n).slice(-9);
const opOf = n => { const d = tel9(n); return /^3[48]/.test(d) ? 'MVola' : /^3[27]/.test(d) ? 'Orange Money' : /^3[13]/.test(d) ? 'Airtel Money' : ''; }; // d'après le début du numéro
const payHow = () => { const s = S.settings, L = Object.entries(OPS).filter(([, k]) => s[k]).map(([o, k]) => [o, s[k]]); return L.length ? L : s.phone ? [[opOf(s.phone) || 'Mobile Money', s.phone]] : []; };
const payTels = () => payHow().map(([o, n]) => o === 'Mobile Money' ? n : `${n} (${o})`).join(', ');

/* ---------- La page d'un membre : tout est écrit dans le lien, rien n'est mis en ligne (kaonty.html lit le même format) ---------- */
const MO_LET = { paid: 'p', partial: 'h', late: 'l', todo: 't', na: 'n' };
function pageData(m) {
  const t = today(), y = t.slice(0, 4), s = S.settings, ob = obligations(m), cs = ob.cotis, D = debtsOf(m.id), lent = D.filter(isLent), owe = sum(D.filter(d => !isLent(d)), d => debtRest(d));
  const due = ob.items.map(i => i.kind === 'Cotisation' ? ['c', i.amount, cs.monthsLate] : i.kind === 'Mensuelle' ? ['r', i.amount, recStatus(rById(i.id), m).monthsLate, inDemo(rById(i.id).title)] : ['k', i.amount, i.due, inDemo(i.label)]);
  const pays = txOf('member', m.id).filter(x => x.type === 'in' && x.cat !== LOAN_IN).slice().sort(newest).slice(0, 10).map(x => [x.date, x.amount, x.ref, inDemo(x.label)]);
  const aids = aidesOf(m.id).slice().sort(newest).slice(0, 8).map(x => [x.date, x.amount, (s.aides.find(a => a.id === x.aide) || {}).label || inDemo(x.label)]);
  const o = { v: 1, i: m.id, n: callName(m), d: t, o: due.concat(lent.filter(d => debtLate(d)).map(d => ['p', debtRest(d), d.due || ''])), p: pays };
  if (!m.exempt && m.joined && s.fee) o.g = [y, Array.from({ length: 12 }, (_, i) => MO_LET[monthState(m, `${y}-${pad(i + 1)}`, cs)]).join('')]; else if (m.exempt) o.x = 1;
  const soon = lent.filter(d => !debtLate(d)); if (soon.length) o.z = soon.map(d => [debtRest(d), d.due || '']);
  if (cs.paidUntil && !m.exempt) o.u = cs.paidUntil; if (owe) o.l = owe; if (aids.length) o.a = aids; if (payHow().length) o.w = payHow(); if (s.payName) o.h = s.payName; if (s.tresorier) o.r = s.tresorier;
  if (s.demo) o.e = 1; else if (waNumber(s.phone)) o.t = waNumber(s.phone);
  return o;
}
const pageLink = m => `${pubUrl()}kaonty.html#k=${b64u(JSON.stringify(pageData(m)))}`;
function pageText(m) {
  const n = obligations(m).total;
  return $t`Bonjour ${callName(m)},\n` + $t`voici votre page dans *${S.settings.name}* : vos paiements, et ce qu'il reste à régler.` + '\n' + (n ? $t`• Reste à régler : *${ar(n)}*` : $x('Vous êtes à jour, merci !')) + '\n\n' + $x('Touchez ce lien (sans compte, sans code) :') + '\n' + pageLink(m);
}
function sharePage(id) { const m = mById(id); if (m) shareText(pageText(m), $t`Page de ${callName(m)}`, m.phone); }
// Aperçu : exactement ce que la personne verra sur son téléphone
function previewPage(url, title, foot) {
  sheet(title, $t`<p class="small muted" style="margin:-6px 0 10px">Voici ce que la personne verra en touchant le lien.</p><iframe class="phone" sandbox="allow-scripts allow-same-origin" title="${title}" src="${esc(url.replace(pubUrl(), './'))}"></iframe>`, foot, 'stick');
}
function seePage(id) { const m = mById(id); if (m) previewPage(pageLink(m), $t`Page de ${esc(callName(m))}`, $t`<button class="btn sec" style="margin-right:auto" onclick="openMemberCard('${id}')">Retour</button><button class="btn sec" onclick="pageCopy('${id}')">Copier le lien</button><button class="btn pri" onclick="sharePage('${id}')">${ic('send')} Envoyer</button>`); }
function pageCopy(id) { pubCopy(demoMsg(pageLink(mById(id))), 'Lien copié : collez-le dans WhatsApp ou Messenger'); }

// À la fin d'un reçu envoyé à la personne elle-même : sa situation à jour (jamais dans un message sans numéro : il pourrait partir dans un groupe)
const pageLine = m => m && waNumber(m.phone) ? $t`\n\nVotre situation :\n${pageLink(m)}` : '';

/* ---------- Tournée : un message pour chacun, l'un après l'autre ---------- */
const remAgo = m => { const n = m.rem ? dayDiff(m.rem, today()) : 99; return n > 60 ? '' : n < 1 ? $x('rappelé aujourd\'hui') : n === 1 ? $x('rappelé hier') : $t`rappelé il y a ${n} jours`; };
function reminded(m) { if (m.rem !== today()) { m.rem = today(); save(); } } // date du dernier rappel : visible par toutes les personnes qui gèrent
let TOUR = null;
function openTour(who = 'dus') { TOUR = { who, sent: TOUR && TOUR.who === who ? TOUR.sent : new Set() }; tourDraw(); }
const tourList = () => members().filter(m => memberActive(m, today())).map(m => ({ m, due: obligations(m).total })).filter(x => TOUR.who === 'tous' || x.due > 0).sort((a, b) => TOUR.who === 'tous' ? byCall(a.m, b.m) : b.due - a.due);
function tourDraw() {
  const L = tourList(), left = L.filter(x => !TOUR.sent.has(x.m.id)), n = L.length - left.length, next = left[0], y = $('#sheet').scrollTop, box = $('#sheet .sheet-b'), at = box && box.scrollTop;
  sheet('Envoyer à chacun', $t`<div class="seg two">${[['dus', 'Ceux qui doivent'], ['tous', 'Tous les membres']].map(([k, l]) => $t`<button type="button" class="${TOUR.who === k ? 'on' : ''}" onclick="openTour('${k}')">${l}</button>`).join('')}</div>
    <p class="small muted" style="margin:-4px 0 12px">Chaque message s'ouvre dans WhatsApp, déjà écrit, avec le lien vers la page de la personne : il reste à l'envoyer. Revenez ici pour le suivant.</p>
    ${L.length ? $t`<div class="pick">${L.map(({ m, due }) => { const done = TOUR.sent.has(m.id); return $t`<div class="prow${done ? ' on' : ''}"><span><b>${esc(callName(m))}</b><small>${esc([due ? $t`doit ${ar(due)}` : $x('à jour'), waNumber(m.phone) ? '' : $x('sans numéro'), due && remAgo(m)].filter(Boolean).join(' · '))}</small></span>${done ? $t`<span class="pill ok">Envoyé</span>` : ''}<button class="icon-btn" title="Envoyer" aria-label="${$t`Envoyer à ${esc(callName(m))}`}" onclick="tourSend('${m.id}')">${ic('send')}</button></div>`; }).join('')}</div>` : $t`<div class="empty">Tout le monde est à jour.</div>`}`,
    $t`<div class="g-sum"><b>${n} / ${L.length}</b><span>envoyés</span></div>${next ? $t`<button class="btn pri" onclick="tourSend('${next.m.id}')">${ic('send')} ${esc(callName(next.m))}</button>` : $t`<button class="btn pri" onclick="closeModal()">Terminé</button>`}`, 'stick');
  $('#sheet').scrollTop = y; const b = $('#sheet .sheet-b'); if (b && at) b.scrollTop = at;
}
function tourSend(id) {
  const m = mById(id); if (!m || !TOUR) return; const due = obligations(m).total, text = due ? reminderText(m) : pageText(m);
  shareText(text, $t`Page de ${callName(m)}`, m.phone); TOUR.sent.add(id); if (due) reminded(m); drawLater = true; tourDraw();
}

/* ---------- « J'ai payé » : le message d'un membre, à vérifier avant d'enregistrer ---------- */
function declOpen(s) {
  try {
    const a = JSON.parse(un64u(s)); if (!Array.isArray(a) || a[0] !== 1 || !/^[\w-]{1,24}$/.test(a[1]) || !/^[a-z0-9]{4,16}$/.test(a[2])) return null; const day = isDay(a[6]), t = today();
    const o = { mid: a[1], rid: a[2], n: txt(a[3], 60), a: Math.round(a[4]), mode: MODES[a[5]] || MODES[0], date: day && day <= t && day > '2000' ? day : t, ref: txt(a[7], 40) }; return o.a > 0 && o.a < 1e10 && o.n ? o : null;
  } catch { return null; }
}
// Une référence de transaction n'est notée qu'une fois : elle sert à reconnaître un paiement déjà enregistré
const refKey = r => String(r || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const txOfRef = r => { const k = refKey(r); return k.length < 5 ? undefined : S.tx.find(t => t.note && refKey(t.note).includes(k)); };
const refNote = r => r ? `Réf. ${r}` : '';
const declTx = o => S.tx.find(t => t.rid === o.rid) || txOfRef(o.ref);
function declGo(o) {
  const was = declTx(o), m = mById(o.mid);
  if (was) return sheet('Paiement déjà enregistré', $t`<p>Ce paiement de <b>${given(o.n)}</b> est déjà noté : <b>${ar(was.amount)}</b>, pièce ${esc(was.ref)} du ${fdate(was.date)}.</p>`, $t`<button class="btn sec" onclick="closeModal()">Fermer</button><button class="btn pri" onclick="${was.grp ? `showPay('${was.grp}')` : `showReceipt('${was.id}')`}">${ic('receipt')} Voir le reçu</button>`);
  if (!m) return sheet('Personne inconnue sur cet appareil', $t`<p><b>${given(o.n)}</b> dit avoir payé <b>${ar(o.a)}</b>, mais cette personne n'est pas dans la liste de cet appareil.</p><p class="small muted" style="margin-top:8px">Ouvrez le lien sur l'appareil qui contient les données de l'association.</p>`, $t`<button class="btn pri" onclick="closeModal()">Compris</button>`);
  openPay(m.id, { sum: o.a, mode: o.mode, date: o.date, ref: o.ref, rid: o.rid, by: o.n });
}
function declInfo(o) { sheet('Paiement déclaré', $t`<p><b>${given(o.n)}</b> · ${ar(o.a)} · ${$x(o.mode)} · ${fdate(o.date)}</p><div class="alert wa">Ce lien est pour la personne qui gère l'argent de l'association. Si c'est vous : ouvrez-le sur l'appareil qui contient les données, avec votre compte.</div>`, $t`<button class="btn pri" onclick="closeModal()">Compris</button>`); }

/* ---------- Lire un message MVola, Orange Money ou Airtel Money ----------
   Les opérateurs changent souvent la forme de leurs messages : on se fie aux mots repères (« reçu », « frais », « solde », « réf. »), jamais à la place des mots.
   Rien n'est enregistré sans l'accord de la personne, qui voit ce qui a été compris. */
const smsNum = s => { const k = /^(.*)[.,]\d{1,2}$/.exec(s.trim()); return parseInt((k ? k[1] : s).replace(/\D/g, ''), 10) || 0; };
const SMS_NO = /^(ar|ariary|le|la|les|de|du|des|mvola|orange|money|airtel|ref|reference|vous|votre|vos|solde|nouveau|frais|trans|id|agent|telma|yas|client|numero|num|no|tel|a|au|aupres|par|vers|pour|the|from|to|an'i|amin'i|amin'ny|avy|ny|i|raison|motif|date|compte|beneficiaire|expediteur|et|est|recu|envoye|transfert|retrait|depot|paiement)$/i;
function smsName(s) {
  const w = s.replace(/[^A-Za-z' .-]/g, ' ').split(/\s+/).filter(Boolean); while (w.length && (SMS_NO.test(w[0]) || !/^[A-Z]/.test(w[0]))) w.shift(); while (w.length && (SMS_NO.test(w[w.length - 1]) || w[w.length - 1].length < 2)) w.pop();
  return w.length && w.length < 8 ? w.map(x => x === x.toUpperCase() ? x.toLowerCase().replace(/(^|[-'.])[a-z]/g, c => c.toUpperCase()) : x).join(' ').replace(/[.\s-]+$/, '') : '';
}
function smsOne(raw) {
  let s = String(raw || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u00a0\u202f\u2007\u2009\r\n\t]+/g, ' ').replace(/[’‘`´]/g, "'").replace(/^\s*\(?\d\s*\/\s*\d\)?\s+/, ' '), k;
  const x = { raw: String(raw).trim(), dir: '', amt: 0, fee: 0, bal: null, ref: '', date: '', tel: '', name: '', why: '' }, blank = (i, n) => { s = s.slice(0, i) + '~'.repeat(n) + s.slice(i + n); };
  // Référence
  if ((k = /(?:\bref(?:erence)?|\btrans(?:action)?\s*\.?\s*id|\bid\s*(?:de\s+)?(?:la\s+)?trans(?:action)?|\btxn?\s*\.?\s*id|\bn[°o]\s*(?:de\s+)?(?:la\s+)?trans(?:action)?|\blaharan[a-z']*(?:\s+ny)?\s*(?:transaction|fifanakalozana)?)\s*[:.#=-]?\s*([A-Z0-9][A-Z0-9.\-/]{4,29})/i.exec(s)) && (k[1].match(/\d/g) || []).length >= 4) { x.ref = k[1].replace(/[.\-/]+$/, ''); blank(k.index, k[0].length); }
  // Date : écrite dans le message, sinon cachée dans la référence (PP261224.1030.A12345)
  const day = (y, m, d) => { const v = `${y.length === 2 ? '20' + y : y}-${pad(m)}-${pad(d)}`; return isDay(v) && +m >= 1 && +m <= 12 && +d >= 1 && toDate(v).getDate() === +d && v <= today() && v > '2015' ? v : ''; };
  if ((k = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/.exec(s))) { x.date = day(k[3], k[2], k[1]); blank(k.index, k[0].length); } else if ((k = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(s))) { x.date = day(k[1], k[2], k[3]); blank(k.index, k[0].length); }
  if (!x.date && (k = /^[A-Z]{2}(\d{2})(\d{2})(\d{2})\.\d{4}\./i.exec(x.ref))) x.date = day(k[1], k[2], k[3]);
  while ((k = /\b\d{1,2}\s?[:h]\s?\d{2}(?::\d{2})?\b/.exec(s))) blank(k.index, k[0].length);
  // Motif écrit par la personne : lu à part, pour ne pas y chercher des mots repères
  if ((k = /\b(?:raison|motif|antony|libelle|description|reason)\s*:\s*(.{1,90}?)\s*(?=\.\s|\.?$|\bnouveau|\bsolde|\bref\b|\btrans|\bfrais|~|$)/i.exec(s))) { x.why = k[1].replace(/~+/g, '').trim(); blank(k.index, k[0].length); }
  // Numéro de l'autre personne, puis son nom à côté
  const mine = new Set(payHow().map(h => tel9(h[1]))), T = [...s.matchAll(/(?:\+?\b261[\s.]?|\b0)3\d(?:[\s.]?\d){7}(?!\d)|\b3\d{8}(?!\d)/g)], who = T.find(m => !mine.has(tel9(m[0])));
  if (who) { x.tel = '0' + tel9(who[0]); x.name = smsName((/[A-Za-z' .-]{2,60}\(?\s*[:,-]?\s*$/.exec(s.slice(0, who.index)) || [''])[0]) || smsName((/^[\s(),:;-]*([A-Z][A-Za-z' -]{1,50})/.exec(s.slice(who.index + who[0].length)) || [''])[0]); }
  else if ((k = /(?:\brecu de|\bde la part de|\benvoye a|\btransfere a|\bvers|\bavy amin'i|\bho an'i)\s+([A-Z][A-Za-z' -]{2,50})/.exec(s))) x.name = smsName(k[1]);
  T.forEach(m => blank(m.index, m[0].length));
  // Montants : le mot repère le plus proche avant (ou juste après) dit s'il s'agit de la somme, des frais ou du solde
  const l = s.toLowerCase().replace(/frais\s+(?:de\s+|d')[a-z]+(?:\s*[/&]\s*[a-z]+)?/g, m => 'frais'.padEnd(m.length, '~')), LAB = [['bal', /solde|balance|ambin|vola sisa/g], ['fee', /frais|\bfees?\b|\bsara[nr]|commission|timbre|\btaxe/g], ['net', /\bnet\b|\btotal\b|debite d/g], ['amt', /montant de|\brecu\b|envoye|transfer|retrait|retire|depot|depose|paye|paiement|nahazo|nandefa|nalefa|\bvola\b/g]], got = { bal: [], fee: [], net: [], amt: [] }; let last = 0;
  for (const m of l.matchAll(/(\bar(?:iary)?\b|\bmga\b)?\s*[:.]?\s*(\d{1,3}(?:[ .,]\d{3})+(?!\d)(?:[.,]\d{1,2}(?!\d))?|\d+(?:[.,]\d{1,2}(?!\d))?)\s*(ar(?:iary)?\b|mga\b)?/g)) {
    const from = m.index, end = from + m[0].length, ctx = l.slice(Math.max(last, from - 60), from), n = smsNum(m[2]); let best = ['', -1];
    for (const [c, re] of LAB) for (const w of ctx.matchAll(re)) if (w.index > best[1]) best = [c, w.index];
    if (!m[1] && !m[3] && !(best[0] === 'fee' || best[0] === 'bal')) continue; // un nombre sans « Ar » ne compte que juste après « frais » ou « solde »
    const c = /^\s*(?:(?:de |d')frais|(?:frais|sarany)~*\s*(?:[.,;)]|$))/.test(l.slice(end, end + 40)) ? 'fee' : best[0] || 'amt'; got[c].push(n); last = end;
  }
  x.amt = got.amt[0] || got.net[0] || 0; x.fee = got.fee.reduce((a, b) => a + b, 0); if (got.bal.length) x.bal = got.bal[got.bal.length - 1];
  // Sens : ce que dit le premier mot repère trouvé
  const at = re => { const f = re.exec(l); return f ? f.index : -1; };
  const W = at(/\bretrait|\bretire|withdr|cash ?out|nisintona|fisintom|nanala/), D = at(/\bdepot|\bdepose|cash ?in|nametraka|fametrahana|approvision/), I = at(/\brecu\b(?!\s+par)|received|nahazo|nandray|naharay|voaray|tafiditra|\bcredite|nalefan(?!ao|ay)/), O = at(/envoye|transfer|\bpaye|paiement|\bsent\b|nandefa|nalefa(?!n)|nalefana[oy]|handefa|\blasa\b|\bach[ae]t|\brecharg|\breglement|debite/);
  x.dir = W >= 0 && I < 0 && (O < 0 || W < O || /debite/.test(l.slice(O, O + 7))) ? 'w' : D >= 0 && (O < 0 || D < O) ? 'd' : I >= 0 ? 'i' : O >= 0 ? 'o' : W >= 0 ? 'w' : '';
  x.op = /mvola|telma|\byas\b/i.test(raw) ? 'MVola' : /orange/i.test(raw) ? 'Orange Money' : /airtel/i.test(raw) ? 'Airtel Money' : (payHow().map(h => h[0]).find(o => OPS[o]) || 'MVola');
  return x.amt > 0 && x.dir ? x : null;
}
// Plusieurs messages collés ensemble : un par paragraphe, ou un par ligne. Un message écrit sur plusieurs paragraphes est recollé
function smsRead(text) {
  const full = l => { const x = smsOne(l); return !!x && (!!x.ref || x.bal !== null); }, G = []; let has = false;
  for (const p of String(text || '').slice(0, 40000).split(/\n\s*\n/).flatMap(p => { const L = p.split('\n'); return L.length > 1 && L.filter(full).length > 1 ? L : [p]; }).map(p => p.trim()).filter(Boolean)) {
    const one = !!smsOne(p); if (!G.length || (one && has)) { G.push(p); has = one; } else { G[G.length - 1] += '\n' + p; has ||= one; }
  }
  return G.map(smsOne).filter(Boolean);
}
const SMS_DIR = { i: ['Argent reçu', '+'], o: ['Argent envoyé', '−'], w: ['Retrait en espèces', '⇄'], d: ['Dépôt sur Mobile Money', '⇄'] };
const telShow = n => String(n).replace(/^(\d{3})(\d{2})(\d{3})(\d{2})$/, '$1 $2 $3 $4');
const memberOfTel = n => { const k = tel9(n), L = k.length === 9 ? S.members.filter(m => !deceased(m) && tel9(m.phone) === k) : []; return L.length === 1 ? L[0] : null; };
const nameSort = s => plainName(s).split(' ').sort().join(' ');
const memberOfSms = x => (x.tel && memberOfTel(x.tel)) || (x.name && (findMember(x.name) || (L => L.length === 1 ? L[0] : null)(S.members.filter(m => !deceased(m) && nameSort(m.name) === nameSort(x.name))))) || null;
// Une opération pareille est-elle déjà notée ? (même sens, même somme, à un jour près)
const smsTwin = x => S.tx.find(t => t.amount === x.amt && Math.abs(dayDiff(t.date, x.date || today())) < 2 && (x.dir === 'i' ? t.type === 'in' && t.account === 'mobile' : x.dir === 'o' ? t.type === 'out' && t.account === 'mobile' : t.type === 'tr' && (x.dir === 'w' ? t.account : t.to) === 'mobile'));
let IB = null; // messages lus : { L, now, el } ; now : message dont l'opération est en cours de saisie, dans le formulaire el
function openInbox(text) {
  if (!IB || text) IB = { L: [], now: null }; IB.now = null;
  sheet('Lire un message reçu', $t`<div class="field" style="margin-bottom:10px"><label for="ib_t">Collez ici le message</label><textarea class="input" id="ib_t" rows="4" placeholder="Message de MVola, Orange Money ou Airtel Money, ou message « J'ai payé » d'un membre"></textarea></div>
    <div class="actions-row" style="margin-bottom:6px"><button class="btn sec" onclick="ibPaste()">${ic('copy')} Coller</button><button class="btn pri" onclick="ibRead()">${ic('check')} Lire</button></div><div id="ib_l"></div>`, $t`<button class="btn sec" onclick="closeModal()">Fermer</button>`, 'stick');
  if (text) { $('#ib_t').value = text; ibRead(); } else ibDraw();
}
async function ibPaste() { try { $('#ib_t').value = await navigator.clipboard.readText(); ibRead(); } catch { $('#ib_t').focus(); toast('Appuyez longuement dans la case, puis « Coller »'); } }
function ibRead() {
  const t = v('ib_t') || '', P = [...t.matchAll(/#p=([\w-]{8,8000})/g)].map(m => declOpen(m[1])).filter(Boolean); sheetDirty = false; if (!t.trim()) return toast('Collez d\'abord le message');
  if (/#r=[\w-]{8,}/.test(t)) { openReplies(); $('#rp_t').value = t; return repRead(); } // réponses à une nouvelle : actu.js
  if (P.length === 1) return declGo(P[0]);
  const L = P.length ? P.map(o => ({ decl: o })) : smsRead(t).map(x => ({ x, mid: (memberOfSms(x) || {}).id || '' })); if (!L.length) return toast('Aucune somme trouvée : copiez le message en entier');
  IB.L.push(...L.filter(a => !IB.L.some(b => a.x && b.x && a.x.raw === b.x.raw))); $('#ib_t').value = ''; ibDraw();
}
const ibDone = a => a.done || (a.decl ? declTx(a.decl) : txOfRef(a.x.ref));
function ibDraw() {
  const box = $('#ib_l'); if (!box) return; const one = payHow().length < 2;
  box.innerHTML = IB.L.length ? IB.L.map((a, i) => {
    const was = ibDone(a), pill = was && $t`<div class="actions-row"><span class="pill ok">Noté${was.ref ? ' : ' + esc(was.ref) : ''}</span><button class="btn ghost sm" onclick="ibDrop(${i})">Retirer de la liste</button></div>`;
    if (a.decl) return $t`<div class="rep ${was ? 'done' : ''}"><div class="rep-h"><b>${given(a.decl.n)} : ${ar(a.decl.a)}</b><small>${esc([$x(a.decl.mode), fdate(a.decl.date), refNote(a.decl.ref)].filter(Boolean).join(' · '))}</small></div>${pill || $t`<div class="actions-row"><button class="btn sec sm" onclick="ibDrop(${i})">Retirer</button><button class="btn pri sm" onclick="ibDecl(${i})">${ic('coins')} Vérifier et encaisser</button></div>`}</div>`;
    const x = a.x, tw = !was && smsTwin(x), m = mById(a.mid), after = balanceAt(undefined, 'mobile') + (was ? 0 : x.dir === 'i' || x.dir === 'd' ? x.amt : -x.amt) - (was ? 0 : x.fee);
    return $t`<div class="rep ${was ? 'done' : ''}"><div class="rep-h"><b>${SMS_DIR[x.dir][0]} : ${ar(x.amt)}</b><small>${esc([x.op, x.name, telShow(x.tel), x.date ? fdate(x.date) : '', refNote(x.ref)].filter(Boolean).join(' · '))}</small></div>
      ${x.fee ? $t`<p class="small">Frais : <b>${ar(x.fee)}</b></p>` : ''}${x.why ? $t`<p class="small muted">Motif : ${esc(x.why)}</p>` : ''}
      ${x.bal !== null && one ? $t`<p class="small ${x.bal === after ? 'good' : 'muted'}">Solde selon le message : <b>${ar(x.bal)}</b>${x.bal === after ? $t` — c'est juste` : $t` · dans l'application : ${ar(after)}`}</p>` : ''}
      ${tw ? $t`<div class="alert wa" style="margin:8px 0">Une opération pareille est déjà notée : ${esc(tw.ref)} du ${fdate(tw.date)}. Vérifiez avant de continuer.</div>` : ''}
      ${pill || (x.dir === 'i' ? $t`<select class="select" onchange="ibIs(${i},this.value)" aria-label="Qui a payé ?"><option value="">Qui a payé ?</option>${memberOptions(a.mid, members().filter(m => !deceased(m)))}</select>${m && !m.phone && x.tel ? $t`<label class="check"><input type="checkbox" ${a.keep ? 'checked' : ''} onchange="IB.L[${i}].keep=this.checked"> Retenir le ${esc(telShow(x.tel))} comme son numéro</label>` : ''}` : '') +
        $t`<div class="actions-row"><button class="btn ghost sm" onclick="ibDrop(${i})">Retirer</button>${x.dir === 'i' ? $t`<button class="btn sec sm" onclick="ibTx(${i})">Autre entrée</button><button class="btn pri sm" ${a.mid ? '' : 'disabled'} onclick="ibPay(${i})">${ic('coins')} Encaisser</button>` : x.dir === 'o' ? $t`<button class="btn sec sm" onclick="ibAide(${i})">C'est une aide</button><button class="btn pri sm" onclick="ibTx(${i})">${ic('up')} Noter la sortie</button>` : $t`<button class="btn pri sm" onclick="ibTx(${i})">${ic('swap')} ${x.dir === 'w' ? 'Noter le retrait' : 'Noter le dépôt'}</button>`}</div>`}</div>`;
  }).join('') + (IB.L.some(ibDone) ? $t`<button class="btn ghost sm" style="margin-top:8px" onclick="IB.L=IB.L.filter(a=>!ibDone(a));ibDraw()">Retirer ce qui est noté</button>` : '')
    : $t`<p class="small muted" style="margin-top:12px">Ouvrez le message sur le téléphone, copiez-le en entier, puis revenez ici et touchez « Coller ». L'application reconnaît la somme, les frais, la personne et la référence, et prépare l'opération. Vous vérifiez, puis vous enregistrez.</p>`;
}
function ibIs(i, id) { IB.L[i].mid = id; sheetDirty = false; ibDraw(); }
function ibDrop(i) { IB.L.splice(i, 1); ibDraw(); }
const ibOn = a => { IB.now = a; IB.el = $('#sheet .sheet-b'); };
function ibDecl(i) { const a = IB.L[i]; declGo(a.decl); ibOn(a); }
const ibPre = x => ({ msg: 1, amount: x.amt, mode: x.op, date: x.date || today(), note: [refNote(x.ref), x.why].filter(Boolean).join(' · '), acc: 'mobile', fee: x.fee });
function ibPay(i) {
  const a = IB.L[i], x = a.x, m = mById(a.mid); if (!m) return toast('Choisissez d\'abord la personne');
  if (a.keep && !m.phone && x.tel && can('people')) { m.phone = telShow(x.tel); save(); }
  openPay(m.id, { sum: x.amt, mode: x.op, date: x.date || today(), ref: x.ref }); ibOn(a);
}
function ibAide(i) { const a = IB.L[i]; openAide(a.mid || undefined, ibPre(a.x)); ibOn(a); }
function ibTx(i) {
  const a = IB.L[i], x = a.x, p = ibPre(x);
  if (x.dir === 'w') openTx('tr', '', Object.assign(p, { from: 'mobile', to: 'caisse' })); else if (x.dir === 'd') openTx('tr', '', Object.assign(p, { from: 'caisse', to: 'mobile' }));
  else openTx(x.dir === 'i' ? 'in' : 'out', '', Object.assign(p, { who: x.name, member: a.mid }));
  ibOn(a);
}
// L'opération préparée depuis un message vient d'être enregistrée : le message est réglé
const _addTxs = addTxs;
window.addTxs = function (L) {
  const r = _addTxs(L), a = IB && IB.now, n = a && (a.x ? a.x.amt : a.decl.a); if (a && (IB.el.isConnected || sum(r.filter(t => !t.link)) === n)) a.done = r[0]; if (a) IB.now = null; return r; // autre opération saisie entre-temps : le message reste à noter
};
const ibLeft = () => IB ? IB.L.filter(a => !ibDone(a)).length : 0;
// Sur le reçu : il reste des messages à noter
const ibHint = () => { const n = ibLeft(); return n ? $t`<div class="alert wa" style="margin-top:0">Il reste ${n} message(s) à noter. <button type="button" class="link" onclick="openInbox()">Continuer</button></div>` : ''; };

/* ---------- Bulletin du mois : un lien pour toute la famille, sans compte ---------- */
const BU_KEY = 'asso-famille-bulletin', BU_ALL = { s: 1, i: 1, c: 1, a: 1, e: 1, l: 0 };
let BU = null;
function buStats(ym) {
  const end = monthEnd(ym), at = end < today() ? end : today(), y = ym.slice(0, 4), T = S.tx.filter(t => t.date.startsWith(ym) && t.date <= at && !t.opening && !isLoan(t));
  const cats = type => { const M = new Map(); for (const t of T) if (t.type === type) M.set(t.cat, (M.get(t.cat) || 0) + t.amount); const L = [...M].sort((a, b) => b[1] - a[1]); return L.length > 6 ? [...L.slice(0, 5), ['Autres', sum(L.slice(5), x => x[1])]] : L; };
  const act = members().filter(m => memberActive(m, at)), pay = act.filter(m => !m.exempt), aids = S.tx.filter(t => t.type === 'out' && t.cat === 'Aide de solidarité' && t.date.startsWith(y) && t.date <= at);
  const acts = [...S.recurring.filter(r => r.start <= ym && (!r.end || r.end >= ym)).map(r => { const q = recMonth(r, ym), got = sum(S.tx.filter(t => t.type === 'in' && t.recur === r.id && t.date.startsWith(ym))); return [inDemo(r.title), q.ok, q.ms.length, Math.min(got, q.ms.length * rateAt(r, ym)), q.ms.length * rateAt(r, ym)]; }), ...S.collectes.filter(c => !c.closed).map(c => { const q = collecteStatus(c); return [inDemo(c.title), q.payers, q.members.length, q.received, q.expected]; })].filter(x => x[2]);
  return { at, acc: accounts().map(a => [a.name, balanceAt(at, a.id)]), tot: balanceAt(at), ci: cats('in'), co: cats('out'), up: [S.settings.fee ? pay.filter(m => cotisStatus(m, at).arrears === 0).length : 0, S.settings.fee ? pay.length : 0], acts: acts.slice(0, 8), aid: [aids.length, sum(aids)],
    ev: S.events.filter(e => e.date >= today() && !e.prive && e.only !== 'bureau').sort((a, b) => cmp(a.date, b.date)).slice(0, 4).map(e => [e.date, e.time || '', inDemo(e.title), inDemo(e.place || '')]), late: act.filter(m => obligations(m, at).total > 0).map(callName).sort((a, b) => a.localeCompare(b)) };
}
function buData() {
  const q = buStats(BU.ym), o = { v: 1, d: q.at, m: BU.ym }, w = BU.on; if (w.s) o.s = q.acc; if (w.i) { o.i = q.ci; o.o = q.co; } if (w.c && q.up[1]) o.c = q.up; if (w.c && q.acts.length) o.k = q.acts; if (w.a && q.aid[0]) o.a = q.aid; if (w.e && q.ev.length) o.e = q.ev; if (w.l && q.late.length) o.l = q.late;
  const by = (curUser() || {}).name || S.settings.tresorier; if (BU.msg) o.q = BU.msg.slice(0, 700); if (by) o.w = by; if (S.settings.demo) o.x = 1; return o;
}
const buLink = () => `${pubUrl()}kaonty.html#b=${b64u(JSON.stringify(buData()))}`;
function buText() {
  const q = buStats(BU.ym), w = BU.on;
  return [$t`*${S.settings.name}* — ${$t`Bulletin de ${ymLabel(BU.ym, true)}`}`, '', BU.msg, BU.msg && '', w.s && $t`Trésorerie totale : *${ar(q.tot)}*`, w.i && $t`Entrées : ${ar(sum(q.ci, x => x[1]))} · Sorties : ${ar(sum(q.co, x => x[1]))}`, w.c && q.up[1] && $t`Cotisations à jour : ${q.up[0]} sur ${q.up[1]}`, '', $x('Tout voir, sans compte :'), buLink()].filter((x, i, L) => x || (x === '' && L[i - 1] !== '')).join('\n');
}
function openBulletin(ym) {
  let on = {}; try { on = JSON.parse(localStorage.getItem(BU_KEY)) || {}; } catch { /* premier bulletin */ } BU = { ym: ym || ymOf(today()), msg: BU ? BU.msg : '', on: Object.assign({}, BU_ALL, on, { l: 0 }) };
  const L = Array.from({ length: 12 }, (_, i) => ymAdd(ymOf(today()), -i)), c = (k, l, d) => $t`<label class="check"><input type="checkbox" ${BU.on[k] ? 'checked' : ''} onchange="buSet('${k}',this.checked)"> <span>${l}${d ? $t`<small class="muted" style="display:block">${d}</small>` : ''}</span></label>`;
  sheet('Bulletin pour la famille', $t`<p class="small muted" style="margin:-6px 0 12px">Un lien à envoyer dans le groupe : chacun voit où en est l'association, sans compte. Il ne montre que ce que vous cochez.</p>
    <div class="field"><label for="bu_m">Mois</label><select class="select" id="bu_m" onchange="BU.ym=this.value;buDraw()">${L.map(x => opt(x, cap(ymLabel(x, true)), x === BU.ym)).join('')}</select></div>
    <div class="field checks"><label>Ce que la famille voit</label>${c('s', 'L\'argent de chaque caisse')}${c('i', 'Les entrées et sorties du mois')}${c('c', 'Combien ont payé (cotisations et activités)')}${c('a', 'Les aides versées cette année', 'Le total seulement, sans les noms')}${c('e', 'Les prochains rendez-vous')}${c('l', 'Les noms de ceux qui n\'ont pas payé', 'Cela peut blesser : un rappel personnel est souvent mieux')}</div>
    <div class="field"><label for="bu_t">Votre message (facultatif)</label><textarea class="input" id="bu_t" rows="3" maxlength="700" placeholder="Ex : Merci à tous. La fête aura lieu le 1er janvier.">${esc(BU.msg)}</textarea></div>
    <div class="field"><label>Le message</label><div class="msg-box" id="bu_p"></div></div>`,
    $t`<button class="btn sec" style="margin-right:auto" onclick="buSee()">Aperçu</button><button class="btn sec" onclick="buCopy()">Copier</button><button class="btn pri" onclick="buSend()">${ic('send')} Envoyer</button>`, 'stick');
  $('#bu_t').addEventListener('input', () => { BU.msg = v('bu_t').trim(); buDraw(); }); buDraw(); sheetDirty = false;
}
function buSet(k, on) { BU.on[k] = on ? 1 : 0; try { localStorage.setItem(BU_KEY, JSON.stringify(BU.on)); } catch { /* choix gardés jusqu'à la fermeture */ } buDraw(); }
function buDraw() { const e = $('#bu_p'); if (e) e.textContent = buText().replace(/#b=[\w-]{24,}/, m => m.slice(0, 16) + '…'); }
function buSee() { previewPage(buLink(), 'Bulletin pour la famille', $t`<button class="btn sec" style="margin-right:auto" onclick="openBulletin(BU.ym)">Retour</button><button class="btn pri" onclick="buSend()">${ic('send')} Envoyer</button>`); }
function buOut() { sheetDirty = false; if (BU.ym <= (S.settings.buAt || '')) return; S.settings.buAt = BU.ym; logAdd('Bulletin envoyé à la famille', 'settings', '', ymFr(BU.ym, true)); save(); drawLater = true; }
async function buSend() { shareText(demoMsg(buText()), 'Bulletin pour la famille', '', 2); buOut(); }
async function buCopy() { await pubCopy(demoMsg(buText()), 'Texte copié : collez-le dans WhatsApp ou Messenger'); buOut(); }
// Début de mois : le bulletin du mois passé est prêt à partir
const buAlert = () => { const p = ymAdd(ymOf(today()), -1); return S.settings.demo || !can('money') || +today().slice(8) > 10 || (S.settings.buAt || '') >= p || !S.tx.some(t => t.date.startsWith(p)) ? '' : $t`<div class="banner"><span>${ic('send')} <b>Bulletin de ${ymLabel(p, true)} :</b> prêt à envoyer à la famille.</span><span style="display:flex;gap:6px"><button class="btn gold sm" onclick="openBulletin('${p}')">Voir</button><button class="btn ghost sm" onclick="buSkip('${p}')">Plus tard</button></span></div>`; };
function buSkip(p) { S.settings.buAt = p; save(); render(); }

/* ---------- Reçu par « Partager » depuis une autre application du téléphone (Android) : sw.js met le contenu de côté ---------- */
const IN_CACHE = 'fizasojo-partage';
async function shareIn(keep = true) {
  let text = '', files = []; try {
    const c = await caches.open(IN_CACHE); for (const r of await c.keys()) { const x = await c.match(r), n = decodeURIComponent(x.headers.get('X-Nom') || ''); if (/\/texte$/.test(r.url)) text = await x.text(); else files.push(new File([await x.blob()], n || 'fichier', { type: x.headers.get('Content-Type') || '' })); await c.delete(r); }
  } catch { return; }
  if (!keep || (!text.trim() && !files.length)) return;
  const pics = files.filter(f => /^image\//.test(f.type)), doc = files.find(f => !/^(image|video)\//.test(f.type));
  if (doc) { const t = await doc.text(); try { const d = JSON.parse(t); if (d.members && d.tx && d.settings) return askRestore(d, `fichier « ${doc.name} »`); } catch { /* un texte, pas une sauvegarde */ } text ||= t.slice(0, 20000); }
  if (pics.length || files.some(f => /^video\//.test(f.type))) return shareMedia(files, text);
  if (/#r=[\w-]{8,}/.test(text)) { if (page !== 'actualites') go('actualites'); return openInbox(text); }
  if (/#p=[\w-]{8,}/.test(text) || smsRead(text).length) return openInbox(text);
  if (can('activities')) { openPost(); const e = $('#o_x') || $('#sheet textarea'); if (e) { e.value = text.trim().slice(0, 3000); e.dispatchEvent(new Event('input', { bubbles: true })); } }
}
// Des photos partagées : la preuve d'une dépense (preuve.js), ou une nouvelle à publier avec ces photos
function shareMedia(files, text, news) {
  if (!news && can('money') && files.every(f => /^image\//.test(f.type))) return openPhotoFor(files, text);
  if (!can('activities')) return denied('activities'); openPost(); const e = $('#sheet textarea'); if (e && text.trim()) e.value = text.trim().slice(0, 3000);
  setTimeout(() => { const vid = files.find(f => /^video\//.test(f.type)), P = files.filter(f => /^image\//.test(f.type)); if (P.length) postFiles({ files: P, value: '' }); else if (vid) postVideo({ files: [vid], value: '' }); }, 60);
}

/* ---------- Raccourcis de l'icône (appui long sur l'icône de l'application) ---------- */
const QUICK = { payer: () => can('money') ? openPay() : denied('money'), depense: () => can('money') ? openTx('out') : denied('money'), message: () => can('money') ? openInbox() : denied('money'), nouvelle: () => can('activities') ? openPost() : denied('activities'), partage: () => shareIn() };
