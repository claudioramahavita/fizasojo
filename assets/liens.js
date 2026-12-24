/* ===== Liens de parenté : comment deux personnes sont de la même famille, et toute la parenté d'une personne =====
   Depuis l'une, on suit les parents, les enfants et les mariages jusqu'à l'autre, par le chemin le plus court.
   Les mots malgaches suivent l'usage : ils changent selon que l'on parle d'un homme ou d'une femme (rahalahy, anabavy, anadahy, rahavavy). */
'use strict';
Object.assign(IC, { link: '<path d="M9.5 14.5l5-5"/><path d="M11 7l1.3-1.3a4 4 0 0 1 5.9 5.6L16 13.5"/><path d="M13 17l-1.3 1.3a4 4 0 0 1-5.9-5.6L8 10.5"/>' });
const sexOf = id => (mById(id) || {}).gender || '', bySex = (g, m, f, n) => g === 'M' ? m : g === 'F' ? f : n, last = L => L[L.length - 1];

/* ---------- Le chemin ---------- */
// U : on monte à un parent ; D : on descend à un enfant ; S : mariage (un peu plus long, pour préférer le lien du sang)
function kinFrom(id, wed = true) {
  const out = new Map([[id, { c: 0 }]]), todo = [id], at = new Map(S.members.map(p => [p.id, p])), kids = new Map();
  for (const p of S.members) for (const f of new Set([p.father, p.mother])) if (f) kids.has(f) ? kids.get(f).push(p.id) : kids.set(f, [p.id]);
  while (todo.length) {
    let i = 0; for (let j = 1; j < todo.length; j++) if (out.get(todo[j]).c < out.get(todo[i]).c) i = j;
    const cur = todo.splice(i, 1)[0], c = out.get(cur).c, p = at.get(cur); if (!p) continue;
    const go = (q, m, w) => { if (!q || !at.has(q)) return; const n = out.get(q); if (n && n.c <= c + w) return; if (!n) todo.push(q); out.set(q, { c: c + w, p: cur, m }); };
    go(p.father, 'U', 10); go(p.mother, 'U', 10); (kids.get(cur) || []).forEach(q => go(q, 'D', 10)); if (wed) (p.spouses || []).forEach(q => go(q, 'S', 11));
  }
  return out;
}
function kinPath(from, id) { if (!from.has(id)) return null; const L = []; for (let x = id; x !== undefined; x = from.get(x).p) L.unshift({ id: x, m: from.get(x).m }); return L; }
// Le chemin découpé : liens du sang (on monte de a générations, puis on descend de b) et mariages
const bloodSeg = (up, down) => ({ a: up.length - 1, b: down.length, up, down, to: down.length ? last(down) : last(up) });
function kinSegs(path) {
  const L = []; let cur = null;
  path.forEach((x, i) => {
    if (!i) return; const from = path[i - 1].id;
    if (x.m === 'S') { L.push({ s: 1, to: x.id }); cur = null; return; }
    if (!cur || (x.m === 'U' && cur.down.length)) L.push(cur = { up: [from], down: [] });
    cur[x.m === 'U' ? 'up' : 'down'].push(x.id);
  });
  return L.map(s => s.s ? s : bloodSeg(s.up, s.down));
}
const segKey = s => s.s ? 'S' : `${s.a}.${s.b}`;

/* ---------- Les mots ---------- */
const kFar = n => 'arrière-'.repeat(n - 2), kUp = (n, g) => (n > 1 ? kFar(n) + 'grand-' : '') + bySex(g, 'père', 'mère', 'parent');
const kDown = (n, g) => n < 2 ? bySex(g, 'fils', 'fille', 'enfant') : kFar(n) + bySex(g, 'petit-fils', 'petite-fille', 'petit-enfant');
const kUncle = (n, g) => n < 3 ? bySex(g, 'oncle', 'tante', 'oncle ou tante') : kFar(n - 1) + bySex(g, 'grand-oncle', 'grand-tante', 'grand-oncle ou grand-tante');
const kNephew = (n, g) => n < 3 ? bySex(g, 'neveu', 'nièce', 'neveu ou nièce') : kFar(n - 1) + bySex(g, 'petit-neveu', 'petite-nièce', 'petit-neveu ou petite-nièce');
const kCousin = (n, g) => n === 2 ? bySex(g, 'cousin germain', 'cousine germaine', 'cousin(e) germain(e)') : n === 3 ? bySex(g, 'cousin issu de germains', 'cousine issue de germains', 'cousin(e) issu(e) de germains') : bySex(g, 'cousin éloigné', 'cousine éloignée', 'cousin(e) éloigné(e)');
const sibMg = (x, y) => { const a = sexOf(x), b = sexOf(y); return !a || !b ? 'mpiray tam-po' : a === 'M' ? (b === 'M' ? 'rahalahy' : 'anabavy') : b === 'M' ? 'anadahy' : 'rahavavy'; };
// Un lien du sang, en un mot si la langue en a un, sinon en plusieurs (« le cousin germain du père »)
function kinSteps(s, mg) {
  const { a, b, up, down } = s, g = sexOf(s.to), one = w => [{ to: s.to, w }], two = (x, y) => [...kinSteps(x, mg), ...kinSteps(y, mg)];
  if (!b) return !mg ? (a < 5 ? one(kUp(a, g)) : one('ancêtre')) : a === 1 ? one(bySex(g, 'ray', 'reny', 'ray na reny')) : a === 2 ? one(bySex(g, 'raibe', 'renibe', 'raibe na renibe')) : two(bloodSeg(up.slice(0, 3), []), bloodSeg(up.slice(2), []));
  if (!a) return !mg ? (b < 5 ? one(kDown(b, g)) : one(bySex(g, 'descendant', 'descendante', 'descendant'))) : one([bySex(g, 'zanakalahy', 'zanakavavy', 'zanaka'), 'zafikely', 'zafiafy', 'zafindohalika', 'zafinkitrokely', 'zafimpaladia'][b - 1] || 'taranaka');
  if (a === 1 && b === 1) return one(mg ? sibMg(up[0], s.to) : bySex(g, 'frère', 'sœur', 'frère ou sœur'));
  if (b === 1) return !mg && a < 5 ? one(kUncle(a, g)) : mg && a === 2 && g ? one(g === 'M' ? 'dadatoa' : 'nenitoa') : two(bloodSeg(up.slice(0, a), []), bloodSeg(up.slice(a - 1), down));
  if (a === 1) {
    const sib = mg && sibMg(up[0], down[0]);
    if (!mg && b < 5) return one(kNephew(b, g));
    if (mg && b < 4 && sib !== 'mpiray tam-po') return one((b === 2 ? 'zana' : 'zafin') + (sib[0] === 'r' ? '-d' : b === 2 ? "k'" : "'") + sib); // zana-drahalahy, zanak'anabavy, zafin-drahalahy…
    return two(bloodSeg(up, down.slice(0, 1)), bloodSeg(down.slice(0, 1), down.slice(1)));
  }
  if (a > b) return two(bloodSeg(up.slice(0, a - b + 1), []), bloodSeg(up.slice(a - b), down));
  if (b > a) return two(bloodSeg(up, down.slice(0, a)), bloodSeg([down[a - 1]], down.slice(a)));
  if (!mg) return one(kCousin(a, g));
  const x = sexOf(up[a - 1]), y = sexOf(down[0]), pre = ["zanak'olo-", "zafin'olo-", "zafiafin'olo-"][a - 2]; // selon les deux frères et sœurs dont ils descendent
  return one(pre ? pre + (!x || !y ? 'mpiray tam-po' : x !== y ? 'mpianadahy' : x === 'M' ? 'mpirahalahy' : 'mpirahavavy') : 'havana');
}
// Tout le chemin en mots, de la première personne à la seconde ; les alliances courantes ont leur propre mot
function kinWords(path, mg) {
  const segs = kinSegs(path), to = last(path).id, g = sexOf(to), key = segs.map(segKey).join(' ');
  const inlaw = mg ? bySex(g, 'zaodahy', 'zaobavy', 'ranaotra') : bySex(g, 'beau-frère', 'belle-sœur', 'beau-frère ou belle-sœur');
  const w = { 'S 1.1': inlaw, '1.1 S': inlaw, 'S 1.0': mg ? bySex(g, 'rafozandahy', 'rafozambavy', 'rafozana') : bySex(g, 'beau-père', 'belle-mère', 'beau-parent'), '0.1 S': mg ? bySex(g, 'vinantolahy', 'vinantovavy', 'vinanto') : bySex(g, 'gendre', 'belle-fille', ''),
    'S 0.1': mg ? 'zana-bady' : '', '2.1 S': mg ? '' : bySex(g, 'oncle par alliance', 'tante par alliance', ''), 'S 1.2': mg ? '' : bySex(g, 'neveu par alliance', 'nièce par alliance', '') }[key];
  const L = w ? [{ to, w }] : segs.flatMap(s => s.s ? [{ to: s.to, w: mg ? 'vady' : bySex(sexOf(s.to), 'mari', 'épouse', 'conjoint') }] : kinSteps(s, mg));
  return L.map(x => Object.assign(x, { g: sexOf(x.to) }));
}
const vowel = w => /^[aeiouyàâéèêëîïôœ]/i.test(w);
const theFr = x => vowel(x.w) ? 'l\'' : x.g === 'F' ? 'la ' : 'le ', ofFr = x => vowel(x.w) ? 'de l\'' : x.g === 'F' ? 'de la ' : 'du ';
// Génitif malgache : zafikely → zafikelin'i Jean, zanaka → zanak'i Jean, vady → vadin'ny raiben'i Jean
function ofMg(w, end) {
  const k = end ? 'i ' : 'ny ';
  if (/olo-|tam-po$/.test(w)) return `${w} amin'${k}`;
  if (/(ka|tra)$/.test(w)) return w.slice(0, -1) + (end ? `'${k}` : `y ${k}`);
  return (/na$/.test(w) ? w.slice(0, -1) : /y$/.test(w) ? w.slice(0, -1) + 'in' : w + 'n') + `'${k}`;
}
function kinPhrase(path, name, mg = isMg()) {
  const L = kinWords(path, mg).reverse();
  return mg ? L.map((x, i) => ofMg(x.w, i === L.length - 1)).join('') + name : L.map((x, i) => (i ? ofFr(x) : theFr(x)) + x.w).join(' ') + (vowel(name) ? ' d\'' : ' de ') + name;
}
const kName = p => p.anon ? $x(pubName(p)) : callName(p); // page publique : une personne sans nom reste sans nom
const kinSay = (path, a, b) => `${kName(b)} ${isMg() ? 'dia' : 'est'} ${kinPhrase(path, kName(a))}.`;
// Le mot seul, pour les listes : « Cousine germaine », « Anabavy »
const kinShort = path => { const L = kinWords(path, isMg()); return L.length === 1 ? cap(L[0].w) : ''; };

/* ---------- Tout savoir sur deux personnes ---------- */
function kinOf(a, b) {
  if (a === b) return { same: true };
  const go = kinPath(kinFrom(a), b), back = go && kinPath(kinFrom(b), a), segs = go ? kinSegs(go) : [], wed = segs.some(s => s.s), blood = wed ? kinPath(kinFrom(a, false), b) : go; // blood : même sang, même s'il y a aussi un mariage
  const two = p => { const L = p ? kinSegs(p) : []; return L.length === 1 && L[0].a && L[0].b ? L[0] : null; }, seg = two(blood);
  const common = seg ? parentsOf(mById(seg.up[seg.a - 1])).filter(x => parentsOf(mById(seg.down[0])).some(y => y.id === x.id)) : [];
  return { go, back, segs, wed, blood: wed && seg ? blood : null, common };
}
const kinCommon = L => (L.length > 1 ? $t`Ancêtres communs : ${L.map(p => esc(kName(p))).join($x(' et '))}` : $t`Ancêtre commun : ${esc(kName(L[0]))}`);

/* ---------- Le dessin : deux branches qui descendent des mêmes ancêtres, ou une seule ligne ---------- */
const kinTap = id => KN && KN.pub ? `pubPerson('${id}')` : `openPersonCard('${id}')`;
const kinChip = (p, on) => $t`<button type="button" class="kn${on ? ' on' : ''}${deceased(p) ? ' dead' : ''}" onclick="${kinTap(p.id)}">${p.anon ? `<span class="av">${ic('user')}</span>` : avatar(p)}<span><b>${esc(kName(p))}${deceased(p) ? ' †' : ''}</b>${lifeSpan(p) ? `<small>${esc(lifeSpan(p))}</small>` : ''}</span></button>`;
const kinWed = () => `<span class="kn-w">${ic('heart')} ${$x('mariage')}</span>`;
function kinArt(path, common) {
  const segs = kinSegs(path), A = path[0].id, B = last(path).id, chip = id => kinChip(mById(id), id === A || id === B), seg = segs.find(s => !s.s && s.a && s.b), n = segs.filter(s => !s.s).length;
  if (seg && n === 1 && segs.length <= 3) { // cousins, frères et sœurs, oncles… avec un mariage au bout, s'il y en a un
    const col = (L, wed) => `<div class="kn-c">${L.map(id => `<div>${chip(id)}</div>`).join('')}${wed ? `<div class="w">${kinWed()}${chip(wed)}</div>` : ''}</div>`;
    return $t`<div class="kn-x"><div class="kn-t">${(common.length ? common.map(p => p.id) : [seg.up[seg.a]]).map(chip).join('')}</div><div class="kn-2">${col(seg.up.slice(0, seg.a).reverse(), segs[0].s ? A : '')}${col(seg.down, last(segs).s ? B : '')}</div></div>`;
  }
  // Une seule ligne : le plus ancien en haut quand c'est une lignée
  const up = path.filter(x => x.m === 'U').length > path.filter(x => x.m === 'D').length, L = up ? path.map((x, i) => ({ id: x.id, m: i + 1 < path.length ? { U: 'D', D: 'U', S: 'S' }[path[i + 1].m] : '' })).reverse() : path.map(x => ({ id: x.id, m: x.m }));
  const lab = (x, i) => { const g = sexOf(x.id); return i ? `<span class="kn-l">${x.m === 'S' ? ic('heart') + ' ' : ''}${$x(x.m === 'S' ? bySex(g, 'son mari', 'son épouse', 'son conjoint') : x.m === 'D' ? bySex(g, 'son fils', 'sa fille', 'son enfant') : bySex(g, 'son père', 'sa mère', 'son parent'))}</span>` : ''; };
  return `<div class="kn-x one"><div class="kn-c">${L.map((x, i) => `<div>${lab({ id: x.id, m: x.m }, i)}${chip(x.id)}</div>`).join('')}</div></div>`;
}

/* ---------- La fenêtre « Lien de parenté » ---------- */
let KN = null; // { a, b, pub } : pub → l'arbre ouvert sur la page publique (code famille)
const kinRun = f => KN.pub ? asPublic(PUBS, f) : f();
const kinOpts = sel => $t`<option value="">Choisir…</option>` + S.members.filter(p => !p.anon).slice().sort((x, y) => kName(x).localeCompare(kName(y))).map(p => opt(p.id, optName(p) + (deceased(p) ? ' †' : ''), p.id === sel)).join('');
function openKin(a = '', b = '', pub = false) {
  const my = !a && !pub && me(); KN = { a: a || (my && my.mid) || '', b, pub };
  kinRun(() => sheet('Lien de parenté', $t`<div class="kn-f"><div class="field"><label for="kn_a">Première personne</label><select class="select" id="kn_a" onchange="KN.a=this.value;kinDraw()">${kinOpts(KN.a)}</select></div>
    <button type="button" class="icon-btn" onclick="kinSwap()" title="Échanger" aria-label="Échanger">${ic('swap')}</button>
    <div class="field"><label for="kn_b">Deuxième personne</label><select class="select" id="kn_b" onchange="KN.b=this.value;kinDraw()">${kinOpts(KN.b)}</select></div></div><div id="kn_r" aria-live="polite"></div>`, '', true));
  kinDraw();
}
function kinSwap() { [KN.a, KN.b] = [KN.b, KN.a]; $('#kn_a').value = KN.a; $('#kn_b').value = KN.b; kinDraw(); }
function kinDraw() {
  const box = $('#kn_r'); if (!box) return; sheetDirty = false;
  kinRun(() => {
    const a = mById(KN.a), b = mById(KN.b), one = a || b;
    if (!a || !b) { box.innerHTML = $t`<p class="muted kn-h">${S.members.length < 2 ? 'Ajoutez d\'abord des personnes dans l\'arbre familial.' : one ? $t`Choisissez une autre personne : l'application dit comment elle est de la famille avec ${esc(kName(one))}.` : 'Choisissez deux personnes : l\'application dit comment elles sont de la même famille.'}</p>${one ? $t`<button type="button" class="btn sec" onclick="openKinAll('${one.id}',${KN.pub})">${ic('users')} Toute la parenté de ${esc(kName(one))}</button>` : ''}`; return; }
    const K = kinOf(a.id, b.id);
    if (K.same) { box.innerHTML = $t`<p class="muted kn-h">C'est la même personne : choisissez-en une autre.</p>`; return; }
    if (!K.go) { box.innerHTML = $t`<div class="alert wa" style="margin-top:0"><b>Aucun lien trouvé dans l'arbre</b><div style="margin-top:4px">${esc(kName(a))} et ${esc(kName(b))} ne sont pas encore reliés. Il manque peut-être un parent ou un conjoint sur une fiche.</div></div>`; return; }
    box.innerHTML = $t`<div class="kn-s"><b>${esc(kinSay(K.go, a, b))}</b><span>${esc(kinSay(K.back, b, a))}</span></div>
      ${K.common.length ? $t`<p class="kn-n">${ic('tree')} ${kinCommon(K.common)}</p>` : ''}
      ${K.blood ? $t`<p class="kn-n">${ic('link')} Ils sont aussi parents par le sang : ${esc(kinSay(K.blood, a, b))}</p>` : ''}
      ${kinArt(K.go, K.blood ? [] : K.common)}
      <div class="actions-row kn-b">${KN.pub ? '' : $t`<button type="button" class="btn pri" onclick="kinShare()">${ic('msg')} Envoyer</button><button type="button" class="btn sec" onclick="closeModal();window.troot=rootOf('${K.common.length ? K.common[0].id : a.id}');window.tview='arbre';window.tz=0;go('arbre')">${ic('tree')} Voir dans l'arbre</button>`}<button type="button" class="btn sec" onclick="openKinAll('${a.id}',${KN.pub})">${ic('users')} Toute la parenté de ${esc(kName(a))}</button></div>`;
    mFill(box);
  });
  pruneActions($('#sheet'));
}
function kinShare() {
  const a = mById(KN.a), b = mById(KN.b), K = kinOf(a.id, b.id); if (!K.go) return;
  shareText($t`👪 *Lien de parenté*\n${kinSay(K.go, a, b)}\n${kinSay(K.back, b, a)}${K.common.length ? '\n' + $t`${K.common.length > 1 ? 'Ancêtres communs' : 'Ancêtre commun'} : ${K.common.map(kName).join($x(' et '))}` : ''}\n\n_${S.settings.name}_`, 'Lien de parenté', '', true);
}

/* ---------- Toute la parenté d'une personne, du plus proche au plus éloigné ---------- */
const KIN_G = [ // titre ; quels liens (a : on monte, b : on descend) ; fermé au départ
  ['Conjoint(s)', k => k === 'S'], ['Parents', (k, a, b) => a === 1 && !b], ['Grands-parents', (k, a, b) => a === 2 && !b], ['Ancêtres', (k, a, b) => a > 2 && !b],
  ['Frères et sœurs', (k, a, b) => a === 1 && b === 1], ['Enfants', (k, a, b) => !a && b === 1], ['Petits-enfants', (k, a, b) => !a && b === 2], ['Arrière-petits-enfants et leurs descendants', (k, a, b) => !a && b > 2],
  ['Oncles et tantes', (k, a, b) => a === 2 && b === 1], ['Grands-oncles et grands-tantes', (k, a, b) => a > 2 && b === 1], ['Neveux et nièces', (k, a, b) => a === 1 && b === 2], ['Petits-neveux et petites-nièces', (k, a, b) => a === 1 && b > 2],
  ['Cousins germains', (k, a, b) => a === 2 && b === 2], ['Autres cousins', (k, a, b) => a > 1 && b > 1], ['Belle-famille', (k, a, b, n) => n === 1, 1], ['Autres liens', () => true, 1]
];
function kinAll(id) {
  const from = kinFrom(id), G = KIN_G.map(() => []);
  for (const p of S.members) {
    if (p.id === id || !from.has(p.id) || p.anon) continue;
    const path = kinPath(from, p.id), segs = kinSegs(path), one = segs.length === 1 && !segs[0].s ? segs[0] : null, n = one ? 0 : segs.filter(s => s.s).length;
    G[KIN_G.findIndex(g => one ? g[1]('', one.a, one.b, 0) : g[1](segs.map(segKey).join(' '), 0, 0, n))].push({ p, path, c: from.get(p.id).c });
  }
  return G.map((L, i) => ({ t: KIN_G[i][0], shut: KIN_G[i][2], L: L.sort((x, y) => x.c - y.c || byBirth(x.p, y.p)) })).filter(g => g.L.length);
}
function openKinAll(id, pub = false) {
  KN = { a: id, b: '', pub };
  kinRun(() => {
    const p = mById(id); if (!p) return; const G = kinAll(id), n = sum(G, g => g.L.length);
    const row = x => { const s = kinShort(x.path); return $t`<button type="button" class="kn-r" onclick="openKin('${id}','${x.p.id}',${pub})">${avatar(x.p)}<span><b>${esc(kName(x.p))}${deceased(x.p) ? ' †' : ''}</b><small>${esc(s || cap(kinPhrase(x.path, kName(p))))}</small></span></button>`; };
    sheet($t`Parenté de ${esc(kName(p))}`, n ? $t`<p class="muted" style="margin:-4px 0 12px">${n} personne(s) de sa famille dans l'arbre. Touchez un nom pour voir le lien.</p>${G.map(g => $t`<details class="fold kn-g" ${g.shut && n > 12 ? '' : 'open'}><summary>${g.t} <span class="muted">${g.L.length}</span></summary><div class="kn-list">${g.L.map(row).join('')}</div></details>`).join('')}`
      : $t`<div class="empty">Personne n'est encore relié à ${esc(kName(p))}. Ajoutez ses parents, ses enfants ou son conjoint.</div>`, pub ? $t`<button class="btn sec" onclick="pubPerson('${id}')">Retour</button>` : $t`<button class="btn sec" onclick="openPersonCard('${id}')">Retour</button>`, true);
  });
}
// Boutons des fiches
const kinBtns = (id, pub = false) => $t`<button class="btn sec sm" onclick="openKin('${id}','',${pub})">${ic('link')} Lien avec…</button><button class="btn sec sm" onclick="openKinAll('${id}',${pub})">${ic('users')} Toute sa parenté</button>`;
