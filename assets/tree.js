/* ===== Arbre familial : vue arbre (descendance d'un ancêtre) et vue liste ===== */
'use strict';
const TW = 186, TH = 72, SG = 12, HG = 24, VG = 64;
// Ancêtres « de départ » : personnes sans parent connu, classées par taille de descendance
function treeRoots() {
  const cand = S.members.filter(p => !parentsOf(p).length).map(p => ({ p, desc: descendantsOf(p.id) })).sort((a, b) => b.desc.size - a.desc.size || byBirth(a.p, b.p)), out = [];
  for (const c of cand) {
    if (out.some(r => (r.p.spouses || []).includes(c.p.id))) continue; // conjoint d'un ancêtre déjà proposé : même branche
    // Conjoint venu d'une autre branche (ex. belle-fille) : déjà visible dans l'arbre de son conjoint
    if (spousesOf(c.p).some(s => parentsOf(s).length && [...c.desc].every(d => descendantsOf(s.id).has(d)))) continue;
    out.push({ p: c.p, n: c.desc.size });
  }
  return out;
}
function treeLayout(rootId) {
  const seen = new Set();
  const node = (id, depth) => {
    seen.add(id); const p = mById(id);
    const sp = spousesOf(p).filter(s => !seen.has(s.id)); sp.forEach(s => seen.add(s.id));
    const ch = [];
    for (const k of childrenOf(p)) if (!seen.has(k.id)) ch.push(node(k.id, depth + 1));
    const bw = TW * (1 + sp.length) + SG * sp.length, cw = ch.reduce((s, c) => s + c.w, 0) + HG * Math.max(0, ch.length - 1);
    return { p, sp, ch, bw, cw, w: Math.max(bw, cw), depth };
  };
  const root = node(rootId, 0), nodes = [];
  const place = (n, x, y) => { n.x = x + (n.w - n.bw) / 2; n.y = y; nodes.push(n); let cx = x + (n.w - n.cw) / 2; for (const c of n.ch) { place(c, cx, y + TH + VG); cx += c.w + HG; } };
  place(root, 0, 0);
  return { root, nodes, W: root.w, H: Math.max(...nodes.map(n => n.y)) + TH, count: seen.size, gens: Math.max(...nodes.map(n => n.depth)) + 1 };
}
function tCard(q, x, y) {
  const mem = isMember(q) && q.joined && !memberEnd(q);
  return $t`<button class="tcard ${q.gender === 'F' ? 'f' : q.gender === 'M' ? 'm' : ''} ${deceased(q) ? 'dead' : ''} ${mem ? 'mem' : ''}" style="left:${x}px;top:${y}px;width:${TW}px;height:${TH}px" onclick="openPersonCard('${q.id}')" title="${esc(optName(q))}">
    <span class="tav">${esc(initials(callName(q)))}${faceImg(q)}</span><span class="tt"><b>${esc(callName(q))}${deceased(q) ? ' †' : ''}</b>${q.nick ? $t`<small>${esc(q.name)}</small>` : ''}<small>${esc(lifeSpan(q))}</small></span>${mem ? $t`<i class="tbadge">Membre</i>` : ''}</button>`;
}
function treeHtml(L, card = tCard) {
  let lines = '', cards = '';
  for (const n of L.nodes) {
    [n.p, ...n.sp].forEach((q, i) => { cards += card(q, n.x + i * (TW + SG), n.y); });
    n.sp.forEach((_, i) => { const x1 = n.x + TW * (i + 1) + SG * i; lines += $t`<path class="ln sp" d="M${x1},${n.y + TH / 2}h${SG}"/>`; });
    if (n.ch.length) {
      const ox = n.sp.length ? n.x + TW + SG / 2 : n.x + TW / 2, oy = n.sp.length ? n.y + TH / 2 : n.y + TH, my = n.y + TH + VG / 2, xs = n.ch.map(c => c.x + TW / 2);
      lines += $t`<path class="ln" d="M${ox},${oy}V${my}M${Math.min(ox, ...xs)},${my}H${Math.max(ox, ...xs)}${xs.map((x, i) => `M${x},${my}V${n.ch[i].y}`).join('')}"/>`;
    }
  }
  return $t`<svg class="tree-lines" width="${L.W}" height="${L.H}" aria-hidden="true">${lines}</svg>${cards}`;
}
function treeZoom(k) {
  const wrap = $('#tree-wrap'); if (!wrap) return;
  const L = window.tL; let z = window.tz || 1;
  z = k === 'fit' ? Math.min(1, (wrap.clientWidth - 40) / L.W) : k === 'auto' ? Math.min(1, Math.max(matchMedia('(max-width:860px)').matches ? 0.62 : 0.5, (wrap.clientWidth - 40) / L.W)) : Math.min(1.6, Math.max(0.3, z + k));
  window.tz = z;
  $('#tree-size').style.width = L.W * z + 40 + 'px'; $('#tree-size').style.height = L.H * z + 40 + 'px';
  $('#tree-canvas').style.transform = `scale(${z})`;
  $('#tree-z').textContent = Math.round(z * 100) + ' %';
  if (k === 'auto' || k === 'fit') wrap.scrollLeft = Math.max(0, 20 + (L.root.x + L.root.bw / 2) * z - wrap.clientWidth / 2); // l'ancêtre au centre
}
Pages.arbre = () => {
  const view = window.tview || 'arbre', roots = treeRoots(), all = S.members;
  if (!all.length) return head('Arbre familial', 'Les ancêtres, les vivants et les liens entre eux') + $t`<div class="card"><div class="empty">L'arbre est vide. Commencez par l'ancêtre le plus ancien que vous connaissez.<br><br><button class="btn pri" onclick="openPerson()">${ic('plus')} Ajouter une personne</button></div></div>`;
  if (!mById(window.troot)) window.troot = (roots[0] || { p: all[0] }).p.id;
  const L = window.tL = treeLayout(window.troot);
  const nMem = all.filter(p => isMember(p) && p.joined && !memberEnd(p)).length, nDead = all.filter(deceased).length;
  const acts = $t`<button class="btn sec" onclick="openKin()">${ic('link')} Lien entre deux personnes</button><button class="btn pri" onclick="openPerson()">${ic('plus')} Ajouter une personne</button>`;
  const top = head('Arbre familial', 'Les ancêtres, les vivants et les liens entre eux', acts) + $t`
  <div class="actions-row mob">${acts}</div>
  <div class="grid g4" style="margin-bottom:16px">
    <div class="card tile"><div class="l">${ic('tree')} Personnes dans l'arbre</div><div class="v">${all.length}</div></div>
    <div class="card tile"><div class="l">${ic('users')} Membres de l'association</div><div class="v">${nMem}</div><div class="d">${all.length - nMem} sans obligation</div></div>
    <div class="card tile"><div class="l">Générations (branche affichée)</div><div class="v">${L.gens}</div></div>
    <div class="card tile"><div class="l">Disparus</div><div class="v">${nDead}</div><div class="d">en mémoire dans l'arbre</div></div></div>
  <div class="filters"><div class="tabs"><button class="${view === 'arbre' ? 'on' : ''}" onclick="window.tview='arbre';render()">Arbre</button><button class="${view === 'liste' ? 'on' : ''}" onclick="window.tview='liste';render()">Liste</button></div>`;
  if (view === 'liste') return top + treeListFilters() + '</div>' + treeList();
  afterHooks.push(() => treeZoom(window.tz ? 0 : 'auto'));
  return top + $t`<select class="select" onchange="window.troot=this.value;window.tz=0;render()" aria-label="Ancêtre de départ">${roots.map(r => opt(r.p.id, $t`Descendance de ${optName(r.p)}${r.n ? ` (${r.n})` : ''}`, r.p.id === window.troot)).join('')}${roots.some(r => r.p.id === window.troot) ? '' : opt(window.troot, $t`Descendance de ${optName(mById(window.troot))}`, true)}</select>
    <div class="actions-row" style="margin-left:auto"><button class="icon-btn" onclick="treeZoom(-0.15)" title="Réduire">${ic('zout')}</button><span class="small muted" id="tree-z" style="align-self:center;min-width:44px;text-align:center"></span><button class="icon-btn" onclick="treeZoom(0.15)" title="Agrandir">${ic('zin')}</button><button class="btn sec sm" onclick="treeZoom('fit')">Ajuster</button><button class="btn sec sm" onclick="printTree()">${ic('print')} Imprimer</button></div></div>
  <div class="legend" style="margin-bottom:10px"><span><i style="background:var(--gold)"></i>Membre de l'association</span><span><i style="background:#cfd4dc"></i>Non membre</span><span>† Décédé(e)</span><span class="muted">${L.count} personnes affichées sur ${all.length}${L.count < all.length ? ' : choisissez un autre ancêtre pour voir les autres branches' : ''}</span></div>
  <div class="tree-wrap" id="tree-wrap"><div id="tree-size"><div id="tree-canvas" style="width:${L.W}px;height:${L.H}px">${treeHtml(L)}</div></div></div>
  <p class="small muted" style="margin-top:8px">Touchez une personne pour voir sa fiche, ajouter un enfant, un conjoint ou un parent.</p>`;
};
function treeListFilters() {
  const f = window.tf || 'tous';
  return $t`<input class="input grow" type="search" placeholder="Rechercher un nom, un surnom, un foyer…" value="${esc(window.tq || '')}" oninput="seek(this,v=>{window.tq=v})">
  <div class="tabs">${[['tous', 'Tous'], ['membres', 'Membres'], ['non', 'Non membres'], ['dcd', 'Décédés']].map(([k, l]) => $t`<button class="${f === k ? 'on' : ''}" onclick="window.tf='${k}';render()">${l}</button>`).join('')}</div>`;
}
function treeList() {
  const f = window.tf || 'tous', q = flat((window.tq || '').trim());
  let list = S.members.slice().sort(byBirth);
  if (f === 'membres') list = list.filter(p => isMember(p) && p.joined); else if (f === 'non') list = list.filter(p => !(isMember(p) && p.joined)); else if (f === 'dcd') list = list.filter(deceased);
  if (q) list = list.filter(p => memberText(p).includes(q));
  return $t`<div class="card flat-m"><div class="tbl-wrap"><table class="tbl cards slim"><thead><tr><th>Personne</th><th>Vie</th><th>Parents</th><th>Conjoint(s)</th><th>Association</th><th></th></tr></thead><tbody>
  ${list.map(p => $t`<tr onclick="tapRow(event)&&openPersonCard('${p.id}')"><td class="main-cell" data-l="">${who(p, [p.nick ? p.name : $x(p.foyer || ''), lifeSpan(p)].filter(Boolean).join(' · '))}</td><td data-l="Vie">${esc(lifeSpan(p)) || '—'}</td>
    <td data-l="Parents">${esc(parentsOf(p).map(callName).join(' & ')) || '—'}</td><td data-l="Conjoint(s)">${esc(spousesOf(p).map(callName).join(', ')) || '—'}</td>
    <td data-l="Association" class="s-end">${isMember(p) && p.joined ? (memberEnd(p) ? $t`<span class="pill ne">Ancien membre</span>` : $t`<span class="pill go">Membre</span>`) : $t`<span class="pill ne">Non membre</span>`}</td>
    <td class="n" data-l=""><div class="row-act"><button class="icon-btn" title="Voir dans l'arbre" onclick="window.troot=rootOf('${p.id}');window.tview='arbre';window.tz=0;render()">${ic('tree')}</button><button class="icon-btn" title="Modifier" onclick="openPerson('${p.id}')">${ic('edit')}</button></div></td></tr>`).join('') || $t`<tr><td colspan="6"><div class="empty">Personne ne correspond</div></td></tr>`}
  </tbody></table></div></div>`;
}
function printTree() {
  const L = window.tL, scale = Math.min(1, 700 / L.W);
  printHtml($t`<div class="doc">${docHead('Arbre familial', $t`Descendance de ${esc(offName(mById(window.troot)))}`)}<div style="width:${L.W * scale}px;height:${L.H * scale}px"><div class="tree-print" style="position:relative;width:${L.W}px;height:${L.H}px;transform:scale(${scale});transform-origin:0 0">${treeHtml(L)}</div></div></div>`);
}
