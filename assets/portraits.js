/* ===== Photo de chaque personne et cartes de membre =====
   La photo est gardée comme les autres (media.js) : sur l'appareil, dans la sauvegarde et sur le Google Drive de l'association.
   Elle ne va jamais sur la page publique ni dans l'arbre ouvert avec le code famille (pubTree n'envoie que les noms et les liens). */
'use strict';
const FACE = 640, FACE_S = 192;
const faceImg = m => m && m.photo && m.photo.id ? `<img class="face" data-m="${esc(m.photo.id)}" data-f="1" alt="">` : ''; // posée sur les initiales : sans photo sur cet appareil, elles restent
const faceHead = (m, sub) => $t`<div class="who big">${m.photo ? $t`<button type="button" class="av-b" onclick="seeFace('${m.id}')" aria-label="Voir la photo">${avatar(m)}</button>` : avatar(m)}<div style="min-width:0"><b>${esc(callName(m))}</b><span>${esc(sub)}</span></div></div>`;
const faceBtn = m => $t`<button class="btn sec sm" onclick="openFace('${m.id}')">${ic('camera')} Photo</button>`;
function seeFace(id) { const p = mById(id); if (p && p.photo) viewPhotos([p.photo], 0, callName(p)); }

/* ---------- Choisir et cadrer ---------- */
let FC = null; // { id, c : image réduite, x, y : centre du cadre dans l'image, k : agrandissement }
function openFace(id) {
  const p = mById(id); if (!p) return; FC = { id, c: null, k: 1, x: 0, y: 0 };
  sheet($t`Photo de ${esc(callName(p))}`, $t`<div class="fc-v"><canvas id="fc_c" width="520" height="520" tabindex="0" role="img" aria-label="Photo à cadrer" hidden></canvas><div id="fc_o">${avatar(p)}</div></div>
    <div class="field" id="fc_z" hidden><label for="fc_k">Agrandir</label><input type="range" id="fc_k" min="1" max="4" step="0.01" value="1" oninput="faceZoom(+this.value)"><div class="hint">Faites glisser la photo pour mettre le visage au milieu.</div></div>
    <div class="actions-row fc-b"><button type="button" class="btn sec" onclick="$('#fc_f').click()">${ic('camera')} ${p.photo ? 'Choisir une autre photo' : 'Choisir une photo'}</button>${p.photo ? $t`<button type="button" class="btn danger" onclick="delFace('${id}')">${ic('trash')} Retirer</button>` : ''}</div>
    <input type="file" id="fc_f" accept="image/*" hidden onchange="faceLoad(this)">
    <p class="small muted" style="margin-top:14px">Demandez l'accord de la personne, ou celui des parents pour un enfant. Cette photo ne sort pas de la gestion : elle n'est jamais sur la page publique.</p>`,
    $t`<button class="btn sec" onclick="openPersonCard('${id}')">Annuler</button><button class="btn pri" id="fc_s" onclick="saveFace()" disabled>Enregistrer</button>`);
  const c = $('#fc_c'), at = new Map(); let gap = 0; // un doigt déplace, deux doigts agrandissent
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); at.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; });
  c.addEventListener('pointermove', e => {
    const was = at.get(e.pointerId); if (!was || !FC || !FC.c) return; const k = faceSide() / c.clientWidth; at.set(e.pointerId, [e.clientX, e.clientY]);
    if (at.size > 1) { const [a, b] = [...at.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) faceZoom(FC.k * d / gap); gap = d; } else { FC.x -= (e.clientX - was[0]) * k; FC.y -= (e.clientY - was[1]) * k; faceDraw(); }
  });
  ['pointerup', 'pointercancel'].forEach(ev => c.addEventListener(ev, e => { at.delete(e.pointerId); gap = 0; }));
  c.addEventListener('wheel', e => { e.preventDefault(); faceZoom(FC.k * Math.exp(-e.deltaY / 600)); }, { passive: false });
  c.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || !FC.c) return; e.preventDefault(); const s = faceSide() / 25; FC.x += d[0] * s; FC.y += d[1] * s; faceDraw(); });
}
const faceSide = () => Math.min(FC.c.width, FC.c.height) / FC.k; // côté du cadre, en pixels de l'image
async function faceLoad(inp) {
  const f = inp.files[0], now = FC; inp.value = ''; if (!f || !now) return; const url = URL.createObjectURL(f), im = new Image();
  try {
    await new Promise((ok, ko) => { im.onload = ok; im.onerror = ko; im.src = url; }); if (FC !== now || !$('#fc_c')) return;
    const c = mDraw(im, im.naturalWidth, im.naturalHeight, 1600); Object.assign(FC, { c, k: 1, x: c.width / 2, y: c.height > c.width ? c.height * .42 : c.height / 2 }); // photo debout : le visage est souvent un peu au-dessus du milieu
    $('#fc_c').hidden = $('#fc_z').hidden = false; $('#fc_o').hidden = true; $('#fc_k').value = 1; $('#fc_s').disabled = false; sheetDirty = true; faceDraw();
  } catch { toast('Photo illisible : essayez-en une autre'); } finally { URL.revokeObjectURL(url); }
}
function faceZoom(k) { if (!FC || !FC.c) return; FC.k = Math.min(4, Math.max(1, k)); $('#fc_k').value = FC.k; faceDraw(); }
function faceCut(n) { const s = faceSide(), c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(FC.c, FC.x - s / 2, FC.y - s / 2, s, s, 0, 0, n, n); return c; }
function faceDraw() { const s = faceSide() / 2, c = FC.c, e = $('#fc_c'); FC.x = Math.min(c.width - s, Math.max(s, FC.x)); FC.y = Math.min(c.height - s, Math.max(s, FC.y)); if (e) e.getContext('2d').drawImage(faceCut(520), 0, 0); }
async function saveFace() {
  const now = FC; if (!now || !now.c) return; const b = $('#fc_s'); b.disabled = true;
  try {
    const big = await toJpeg(faceCut(FACE), .84), s = await toJpeg(faceCut(FACE_S), .82), id = uid(); await mPut({ id, k: 'photo', b: big, s, z: big.size });
    if (isLocked() || FC !== now) return; const p = mById(now.id); if (!p) return; p.photo = { id, w: FACE, h: FACE, z: big.size }; FC = null; save(); closeModal(); render(); toast('Photo enregistrée'); openPersonCard(p.id);
  } catch (e) { b.disabled = false; toast(e.message); }
}
function delFace(id) { withUndo('Photo retirée', () => { delete mById(id).photo; }, () => openPersonCard(id)); }

/* ---------- Cartes de membre : format d'une carte bancaire, à imprimer et à découper ---------- */
const CARD = { who: '', year: '' }; // qui : tous, avec photo, ou une seule personne ; année écrite sur la carte
const cardNo = m => m.no ? $t`N° ${pad3(m.no)}` : '', pad3 = n => String(n).padStart(3, '0');
const byJoin = (a, b) => (a.joined || '').localeCompare(b.joined || '') || a.name.localeCompare(b.name);
function memberCard(m, year) {
  const s = S.settings, line = (l, x) => x ? $t`<div><span>${l}</span><b>${esc(x)}</b></div>` : '';
  return $t`<div class="mc"><div class="mc-h"><span class="mc-l">${esc(orgInitials())}</span><span><b>${esc(s.name)}</b><small>${esc(s.fullName || '')}</small></span><i>${year ? $t`Carte ${year}` : 'Carte de membre'}</i></div>
    <div class="mc-b"><div class="mc-p">${m.photo ? faceImg(m) : ''}<span>${m.photo ? '' : 'Photo'}</span></div><div class="mc-t"><strong>${esc(m.name)}</strong>${m.nick ? `<em>${esc($x(m.nick))}</em>` : ''}${line('Rôle', $x(m.role || 'Membre'))}${line('Foyer', $x(m.foyer || ''))}${line('Membre depuis', fdate(m.joined))}</div></div>
    <div class="mc-f"><b>${cardNo(m)}</b><span><i></i>${s.president ? $t`Président(e) : ${esc(s.president)}` : 'Le bureau'}</span></div></div>`;
}
REPORTS.push(['cartes', 'Cartes de membre', 'À imprimer et à découper, avec la photo', 'idcard']);
const cardList = () => members().filter(m => memberActive(m, today())).sort((a, b) => (a.no || 1e9) - (b.no || 1e9) || byJoin(a, b));
Rep.cartes = () => {
  const all = cardList(), L = CARD.who === 'photo' ? all.filter(m => m.photo) : CARD.who ? all.filter(m => m.id === CARD.who) : all, y = CARD.year === '-' ? '' : CARD.year || today().slice(0, 4);
  return { title: 'Cartes de membre', sub: $t`${L.length} cartes`, bare: true, body: L.length ? `<div class="mcs">${L.map(m => memberCard(m, y)).join('')}</div>` : $t`<div class="empty">Aucune carte : ajoutez d'abord des membres, ou une photo sur leur fiche.</div>`,
    sheets: [{ name: 'Cartes', cols: [8, 28, 20, 18, 18, 12], rows: [...xhead('Cartes de membre'), H(['N°', 'Nom officiel', 'Surnom', 'Rôle', 'Foyer', 'Membre depuis']), ...L.map(m => [m.no || '', m.name, m.nick || '', m.role, m.foyer || '', XD(m.joined)])] }], text: '' };
};
function cardTools() {
  const L = cardList(), y = +today().slice(0, 4), left = L.filter(m => !m.no).length;
  return $t`<select class="select" onchange="CARD.who=this.value;render()" aria-label="Quelles cartes">${opt('', $t`Tous les membres (${L.length})`, !CARD.who)}${opt('photo', $t`Avec une photo (${L.filter(m => m.photo).length})`, CARD.who === 'photo')}${L.map(m => opt(m.id, optName(m), CARD.who === m.id)).join('')}</select>
    <select class="select" onchange="CARD.year=this.value;render()" aria-label="Année de la carte">${[y, y + 1].map(n => opt(n, $t`Année ${n}`, String(n) === (CARD.year || String(y)))).join('')}${opt('-', 'Sans année', CARD.year === '-')}</select>${left ? $t`<button class="btn sec" onclick="numberAll()">${ic('list')} Donner un numéro à chacun</button>` : ''}`;
}
function numberAll() {
  const L = members().filter(m => m.joined && !m.no).sort(byJoin); if (!L.length) return; let n = Math.max(0, ...S.members.map(m => m.no || 0));
  if (!confirm($t`Donner un numéro à ${L.length} membre(s), dans l'ordre d'inscription ? Le numéro reste le même ensuite ; vous pouvez le changer sur la fiche.`)) return;
  withUndo('Numéros donnés', () => L.forEach(m => { m.no = ++n; }));
}
function openCard(id) { CARD.who = id; closeModal(); openReport('cartes'); }
