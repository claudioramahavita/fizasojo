/* ===== Photos et vidéos : gardées sur l'appareil, à côté des données (IndexedDB) =====
   Une actualité ne contient que le numéro et la taille de ses photos. L'image est réduite ici, ce qui retire aussi le lieu écrit par l'appareil photo.
   Les photos partent dans le fichier de sauvegarde, et sur Google Drive quand il est relié. Une vidéo reste sur l'appareil où elle a été ajoutée. */
'use strict';
Object.assign(IC, {
  photo: '<rect x="3" y="5" width="18" height="14.5" rx="2.5"/><circle cx="8.5" cy="10" r="1.7"/><path d="m4 17.5 5-4.5 3.5 3 3-2.5 4.5 4"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z"/>',
  prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/>',
  pause: '<path d="M9 6v12M15 6v12"/>'
});
const MDB = 'fizasojo-medias', PH_BIG = 1280, PH_MINI = 480, PH_MAX = 12, VID_MO = 100, PH_KEEP = 30, GONE_KEY = 'asso-famille-photos-retirees'; // tailles en pixels ; photos par actualité ; taille maximale d'une vidéo ; jours où une photo retirée est encore gardée
const mega = n => n < 1e6 ? $t`${Math.max(1, Math.round(n / 1e3))} Ko` : $t`${(n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;

/* ---------- Le classeur : une fiche { id, k : photo ou video, b : image, s : petite image, z : taille } ---------- */
let mdb = null;
function mOpen() {
  return mdb ||= new Promise((ok, ko) => {
    const no = () => { mdb = null; ko(new Error('La mémoire des photos n\'est pas disponible sur cet appareil')); }; let r; try { r = indexedDB.open(MDB, 1); } catch { return no(); }
    r.onupgradeneeded = () => r.result.createObjectStore('m', { keyPath: 'id' }); r.onerror = r.onblocked = no;
    r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { r.result.close(); mdb = null; }; ok(r.result); };
  });
}
const mDo = (mode, fn) => mOpen().then(db => new Promise((ok, ko) => { const t = db.transaction('m', mode), q = fn(t.objectStore('m')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => ko(new Error('Mémoire de l\'appareil pleine : la photo ou la vidéo n\'a pas été gardée')); }));
const mGet = id => mDo('readonly', s => s.get(id)), mPut = o => mDo('readwrite', s => s.put(o)), mDel = id => mDo('readwrite', s => s.delete(id)), mKeys = () => mDo('readonly', s => s.getAllKeys());
// Photos et vidéos citées par les actualités, photos des reçus, photos des personnes
function mRefs(d = S) { const out = new Map(), add = L => (L || []).forEach(x => x.id && !x.art && out.set(x.id, x)); for (const t of Array.isArray(d.tx) ? d.tx : []) if (t.pics) add(t.pics); for (const m of d.members || []) if (m.photo) add([m.photo]); for (const p of d.posts || []) { add(p.ph); if (p.vid && p.vid.id) out.set(p.vid.id, Object.assign({ video: true }, p.vid)); } return out; }
const phRefs = d => [...mRefs(d).values()].filter(x => !x.video);

/* ---------- Ajouter ---------- */
const toJpeg = (c, q) => new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error('Photo trop grande pour cet appareil')), 'image/jpeg', q));
function mDraw(src, W, H, max) {
  const k = Math.min(1, max / Math.max(W, H)), c = document.createElement('canvas'), w = c.width = Math.max(1, Math.round(W * k)), h = c.height = Math.max(1, Math.round(H * k)), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); return c;
}
async function phAdd(file, id = uid(), ready = false) { // ready : photo déjà réduite (sauvegarde, Google Drive), gardée telle quelle
  const url = URL.createObjectURL(file), im = new Image();
  try {
    await new Promise((ok, ko) => { im.onload = ok; im.onerror = () => ko(new Error($t`Photo illisible : ${file.name || ''}`)); im.src = url; });
    const c = mDraw(im, im.naturalWidth, im.naturalHeight, PH_BIG), b = ready && file.size < 3e6 ? file : await toJpeg(c, .8), m = mDraw(c, c.width, c.height, ready && S.members.some(p => p.photo && p.photo.id === id) ? FACE_S : PH_MINI), s = await toJpeg(m, .74), o = { id, w: c.width, h: c.height, z: b.size };
    c.width = m.width = 0; await mPut({ id, k: 'photo', b, s, z: b.size }); return o; // toile vidée tout de suite : les vieux téléphones ont peu de mémoire
  } finally { URL.revokeObjectURL(url); }
}
// Image réduite encore une fois, pour la page en ligne
async function mTiny(b) { if (!b) return null; const url = URL.createObjectURL(b), im = new Image(); try { im.src = url; await im.decode(); return await toJpeg(mDraw(im, im.naturalWidth, im.naturalHeight, 420), .6); } catch { return null; } finally { URL.revokeObjectURL(url); } }
async function vidAdd(file) {
  if (!file.size || (file.type && !file.type.startsWith('video/'))) throw new Error('Ce fichier n\'est pas une vidéo lisible');
  if (file.size > VID_MO * 1e6) throw new Error($t`Vidéo trop lourde (${mega(file.size)}) : ${VID_MO} Mo au plus. Mettez-la sur YouTube ou Facebook, puis collez le lien.`);
  const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => null) : null; if (e && e.quota && e.quota - e.usage < file.size * 1.3) throw new Error('Pas assez de place sur cet appareil pour cette vidéo');
  const id = uid(), url = URL.createObjectURL(file), v = document.createElement('video'), o = { id, z: file.size, w: 16, h: 9, sec: 0 }; let s = null;
  v.muted = v.playsInline = true; v.preload = 'auto'; v.src = url;
  // Une image du début sert de couverture ; si le téléphone ne la donne pas, la vidéo est gardée quand même
  const seen = ev => new Promise((ok, ko) => { v.addEventListener(ev, ok, { once: true }); v.addEventListener('error', ko, { once: true }); setTimeout(ko, 5000); });
  try { await seen('loadeddata'); Object.assign(o, { w: v.videoWidth || 16, h: v.videoHeight || 9, sec: Math.round(v.duration) || 0 }); const go = seen('seeked'); v.currentTime = Math.min(1, (v.duration || 0) / 3); await go; s = await toJpeg(mDraw(v, o.w, o.h, PH_MINI), .74); } catch { /* pas de couverture */ }
  v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); await mPut({ id, k: 'video', b: file, s, z: file.size, type: file.type }); return o;
}

/* ---------- Montrer ---------- */
const mUrls = new Map(), mWait = new Map(); // adresses déjà préparées ; lectures en cours
function mRead(id) { if (!mWait.has(id)) mWait.set(id, mGet(id).catch(() => null).then(m => m || mFetch(id)).finally(() => mWait.delete(id))); return mWait.get(id); }
async function mUrl(id, big) {
  const k = (big ? 'b' : 's') + id; if (mUrls.has(k)) return mUrls.get(k);
  const m = await mRead(id), b = m && (big ? m.b : m.s || (m.k === 'video' ? null : m.b)); if (!b) return ''; if (mUrls.has(k)) return mUrls.get(k);
  const u = URL.createObjectURL(b); mUrls.set(k, u); return u;
}
// x : { id, w, h } gardée ici, { d } image de la page en ligne, ou { art } dessin de l'exemple
const phImg = (x, big, alt = '') => x.art ? phArt(x.art) : x.d ? `<img src="${esc(x.d)}" alt="${esc(alt)}">` : `<img data-m="${esc(x.id)}" ${big ? 'data-big="1"' : ''} alt="${esc(alt)}">`;
let faceLine = Promise.resolve(); // photos des personnes absentes de l'appareil : demandées une par une au Google Drive, pour ne pas bloquer un réseau faible
const faceUrl = async (id, big) => mUrls.has('s' + id) || await mGet(id).catch(() => null) ? mUrl(id, big) : drvOn() ? (faceLine = faceLine.then(() => mUrl(id, big), () => '')) : '';
const mFill = (root = document) => Promise.all([...root.querySelectorAll('img[data-m]')].map(async im => {
  const id = im.dataset.m, vid = im.dataset.v, face = im.dataset.f; im.removeAttribute('data-m'); const u = await (face ? faceUrl : mUrl)(id, !!im.dataset.big); if (u) { im.src = u; return im.decode().catch(() => {}); }
  if (!im.parentNode) return; if (face || (vid && await mRead(id))) return im.remove(); // visage : les initiales restent
  const n = document.createElement('span'); n.className = 'ph-lost'; n.innerHTML = ic(vid ? 'play' : 'photo') + `<span>${$x(vid ? 'Vidéo restée sur un autre appareil' : ST.mode === 'drive' ? 'Photo à charger avec internet' : 'Photo restée sur un autre appareil')}</span>`; im.replaceWith(n);
}));
// Dessins de l'exemple : aucune vraie photo dans l'application
function phArt(n) {
  if (n === 4) return `<svg viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${$x('Dessin de l\'exemple')}"><rect width="300" height="300" fill="#8a6f55"/><path d="M0 40h300M0 118h300M0 204h300M0 268h300" stroke="#7b6049" stroke-width="3"/><g transform="rotate(-4 150 150)"><path d="M72 22h156v252l-13-9-13 9-13-9-13 9-13-9-13 9-13-9-13 9-13-9-13 9-13-9-13 9z" fill="#fffdf6"/><path d="M104 48h92" stroke="#26364f" stroke-width="9"/><path d="M118 66h64" stroke="#9aa3b2" stroke-width="4"/><path d="M88 96h70M88 116h54M88 136h78M88 156h46" stroke="#8b94a5" stroke-width="5"/><path d="M184 96h28M190 116h22M178 136h34M192 156h20" stroke="#4a5670" stroke-width="5"/><path d="M88 176h124" stroke="#c9ced8" stroke-width="2" stroke-dasharray="5 4"/><path d="M88 196h40" stroke="#26364f" stroke-width="7"/><path d="M164 196h48" stroke="#26364f" stroke-width="7"/><path d="M96 238c14-22 20-18 16-2s10 6 18-6 8 14 18 4 14-10 22 0" fill="none" stroke="#27508f" stroke-width="3" stroke-linecap="round"/></g></svg>`;
  const sky = ['#f7c873,#e8825a', '#9fd3e8,#e9f4ee', '#2b3f6b,#8a5a83'][n - 1], sun = [[300, 150, 34, '#fff3cf'], [84, 74, 26, '#fff7da'], [316, 70, 20, '#fbeec6']][n - 1], hill = ['#7b4b3a', '#5f9a63', '#1d2747'][n - 1], tree = ['#4a2b24', '#5b4636', '#0f1730'][n - 1];
  const baobab = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" fill="${tree}"><path d="M-9 0C-7-40-8-70-6-96h12C8-70 7-40 9 0z"/><path d="M-4-92c-16-6-26-6-34-14 14 2 22 2 32 6-4-10-12-14-14-22 10 6 14 12 18 18 0-10-2-14 2-24 4 10 2 14 2 24 4-6 8-12 18-18-2 8-10 12-14 22 10-4 18-4 32-6-8 8-18 8-34 14z"/><ellipse cx="-34" cy="-108" rx="13" ry="6"/><ellipse cx="34" cy="-108" rx="13" ry="6"/><ellipse cx="-18" cy="-124" rx="12" ry="6"/><ellipse cx="18" cy="-124" rx="12" ry="6"/><ellipse cx="0" cy="-132" rx="12" ry="6"/></g>`;
  const people = Array.from({ length: 7 }, (_, i) => { const x = 118 + i * 27, h = [26, 32, 22, 34, 24, 31, 20][i]; return `<g fill="${n === 2 ? ['#b8433a', '#e0a83a', '#2f6f9f', '#f3efe6', '#7a4c8f', '#d9772f', '#3f8a5d'][i] : tree}"><circle cx="${x}" cy="${246 - h}" r="6.5"/><path d="M${x - 9} 262c0-${h - 6} 2-${h - 2} 9-${h - 2}s9 4 9 ${h - 2}z"/></g>`; }).join('');
  return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${$x('Dessin de l\'exemple')}"><defs><linearGradient id="sk${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky.split(',')[0]}"/><stop offset="1" stop-color="${sky.split(',')[1]}"/></linearGradient></defs><rect width="400" height="300" fill="url(#sk${n})"/><circle cx="${sun[0]}" cy="${sun[1]}" r="${sun[2]}" fill="${sun[3]}"/><path d="M0 222c70-34 128-26 190-8s140 12 210-20v106H0z" fill="${hill}" opacity=".55"/><path d="M0 252c90-24 160-10 230-6s120-6 170-18v72H0z" fill="${hill}"/>${n === 2 ? people : baobab(92, 262, 1.15) + baobab(330, 250, .78) + (n === 3 ? people : baobab(236, 256, .5))}</svg>`;
}

/* ---------- Plein écran : photos, vidéo, lecture d'un discours. Le bouton Retour du téléphone le ferme ---------- */
let vwEnd = null, VW = null; // à faire à la fermeture ; photos affichées
const viewerOn = () => !$('#viewer').hidden, winOpen = () => viewerOn() || $('#modal').classList.contains('open');
function viewer(cls, html, end) { viewerOff(); backMark(); const e = $('#viewer'); e.className = 'viewer ' + cls; e.innerHTML = html; e.hidden = false; document.body.classList.add('viewing'); vwEnd = end || null; const b = e.querySelector('[data-first]') || e.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
function viewerOff() { const e = $('#viewer'); if (e.hidden) return; e.hidden = true; e.innerHTML = ''; document.body.classList.remove('viewing'); VW = null; const f = vwEnd; vwEnd = null; if (f) f(); }
function viewPhotos(list, i = 0, title = '') {
  VW = null; viewer('pix', $t`<div class="vw-h"><b>${esc(title)}</b><span id="vw_n"></span><button class="icon-btn" id="vw_s" onclick="vwShare()" title="Envoyer cette photo" aria-label="Envoyer cette photo">${ic('share')}</button><button class="icon-btn" onclick="viewerOff()" aria-label="Fermer">${ic('x')}</button></div>
    <div class="vw-b" id="vw_b"></div>${list.length > 1 ? $t`<button class="vw-a l" onclick="vwGo(-1)" aria-label="Photo précédente">${ic('prev')}</button><button class="vw-a r" onclick="vwGo(1)" aria-label="Photo suivante">${ic('next')}</button>` : ''}`);
  VW = { list, i, title }; vwGo(0);
  const b = $('#vw_b'); let x0 = null; b.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  b.addEventListener('touchend', e => { if (x0 === null || (window.visualViewport && visualViewport.scale > 1.05)) return; const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 45) vwGo(d < 0 ? 1 : -1); });
}
function vwGo(d) { if (!VW) return; VW.i = (VW.i + d + VW.list.length) % VW.list.length; const x = VW.list[VW.i]; $('#vw_b').innerHTML = phImg(x, true, VW.title); $('#vw_n').textContent = VW.list.length > 1 ? `${VW.i + 1} / ${VW.list.length}` : ''; $('#vw_s').hidden = !x.id || !navigator.canShare; mFill($('#vw_b')); }
async function vwShare() { const x = VW && VW.list[VW.i]; if (x) sendFiles(await mFiles([x]), ''); }
document.addEventListener('keydown', e => { if (!viewerOn() || !VW) return; if (e.key === 'ArrowLeft') vwGo(-1); else if (e.key === 'ArrowRight') vwGo(1); });

/* ---------- Envoyer des photos ou une vidéo ---------- */
async function mFiles(list) { const out = []; for (const x of list) { const m = x.id && await mRead(x.id); if (m) { const v = m.k === 'video', t = v ? m.type || 'video/mp4' : 'image/jpeg'; out.push(new File([m.b], `${slug(S.settings.name)}-${x.id}.${v ? (t.split('/')[1] || 'mp4').replace('quicktime', 'mov').replace(/\W.*$/, '') : 'jpg'}`, { type: t })); } } return out; }
const canSend = files => { try { return files.length > 0 && !!navigator.canShare && navigator.canShare({ files }); } catch { return false; } };
async function sendFiles(files, text) {
  if (!canSend(files)) { toast('Cet appareil ne peut pas envoyer de photo depuis l\'application'); return false; }
  try { await navigator.share(text ? { files, text } : { files }); return true; } catch (e) { if (e.name !== 'AbortError') toast('Envoi impossible : réessayez'); return e.name === 'AbortError' ? null : false; }
}

/* ---------- Fichier de sauvegarde : les photos y sont, si on le veut ---------- */
let backPh = true; // case « Avec les photos »
const phSize = () => phRefs().reduce((s, x) => s + (x.z || 0), 0);
const phCheck = () => { const n = phRefs().length; return n ? $t`<label class="check" style="margin-top:10px"><input type="checkbox" ${backPh ? 'checked' : ''} onchange="backPh=this.checked"> Avec les photos (${n} · ${mega(phSize())})</label>` : ''; };
const blob64 = async b => to64(new Uint8Array(await b.arrayBuffer()));
// Une ligne par photo : le fichier est assemblé par morceaux, sans jamais tout tenir en mémoire deux fois
async function backupFile(type) {
  await verMark(); // l'autre appareil saura quelle version il a reçue (reunir.js)
  const js = backupJson(), parts = []; if (backPh) for (const x of phRefs()) { const m = await mGet(x.id).catch(() => null); if (m && m.b) parts.push((parts.length ? ',' : '') + JSON.stringify({ id: x.id, b: await blob64(m.b) })); }
  return new Blob(parts.length ? [js.slice(0, -1), ',"medias":[', ...parts, ']}'] : [js], { type });
}
async function mUnpack(L) { // toutes les photos sont d'abord écrites (rien n'est perdu si l'application se ferme), puis leurs petites images sont préparées
  const got = [];
  for (const x of Array.isArray(L) ? L : []) try { if (typeof x.id !== 'string' || !/^[\w-]{4,24}$/.test(x.id) || await mGet(x.id)) continue; const b = new Blob([of64(x.b)], { type: 'image/jpeg' }); await mPut({ id: x.id, k: 'photo', b, z: b.size }); got.push(x.id); } catch { /* photo abîmée : on garde les autres */ }
  if (got.length && page === 'actualites' && !modalOpen()) render();
  for (const id of got) try { const m = await mGet(id); if (m && !m.s) await phAdd(m.b, id, true); } catch (e) { if (/illisible/.test($fr(e.message))) await mDel(id).catch(() => 0); }
  return got.length;
}

/* ---------- Google Drive : une photo par fichier, envoyée une seule fois ; les autres appareils la chargent quand ils la montrent ---------- */
const drvOn = () => ST.mode === 'drive' && navigator.onLine && tokenOk() && !S.settings.demo;
async function gdBin(id) { const r = await fetch(`${GD_API}/files/${id}?alt=media`, { headers: { Authorization: 'Bearer ' + await gdToken() } }); if (!r.ok) throw new Error(`Google Drive a refusé la demande (erreur ${r.status})`); return r.blob(); }
async function gdPhotos(more = '') {
  const out = []; let pt = '';
  do { const q = new URLSearchParams({ q: `appProperties has { key='famille' and value='photo' }${more} and trashed=false`, fields: 'nextPageToken,files(id,createdTime,appProperties)', spaces: 'drive', pageSize: '500' }); if (pt) q.set('pageToken', pt); const r = await (await gdFetch(`${GD_API}/files?${q}`)).json(); out.push(...r.files || []); pt = r.nextPageToken; } while (pt);
  return out;
}
const mMiss = new Map(); // photo introuvable là-bas : on ne la redemande pas à chaque écran
async function mFetch(id) {
  if (!drvOn() || !/^[\w-]{4,24}$/.test(id) || Date.now() - (mMiss.get(id) || 0) < 120000) return null;
  try { const f = (await gdPhotos(` and appProperties has { key='ph' and value='${id}' }`))[0]; if (f) { await phAdd(await gdBin(f.id), id, true); return await mGet(id); } } catch { /* réseau faible : on réessaiera */ }
  mMiss.set(id, Date.now()); return null;
}
// Après chaque synchronisation des données : envoie les photos qui manquent là-bas, retire celles qui ne servent plus nulle part
let mBusy = false;
async function mSync() {
  if (mBusy || !drvOn()) return; mBusy = true;
  try {
    const ids = new Set(phRefs().map(x => x.id)), sent = ST.ph || [], here = new Set(await mKeys().catch(() => [])); if (![...ids].some(id => here.has(id) && !sent.includes(id)) && sent.every(id => ids.has(id))) return; // rien à envoyer ni à retirer
    const have = new Map((await gdPhotos()).map(f => [(f.appProperties || {}).ph, f])), dir = await gdFolder();
    for (const id of ids) if (!have.has(id)) { const m = await mGet(id).catch(() => null); if (m) { await gdUpload('', m.b, { name: `photo-${id}.jpg`, parents: [dir], mimeType: 'image/jpeg', appProperties: { famille: 'photo', ph: id } }); have.set(id, {}); } }
    for (const [id, f] of have) if (f.id && !ids.has(id) && Date.now() - Date.parse(f.createdTime) > 864e5) { await gdFetch(`${GD_API}/files/${f.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"trashed":true}' }); have.delete(id); }
    ST.ph = [...have.keys()].filter(id => ids.has(id)); stSave();
  } catch { /* réseau faible : on recommence à la prochaine synchronisation */ } finally { mBusy = false; }
}

/* ---------- Une photo retirée reste un mois, au cas où l'on revient en arrière ; ensuite elle est effacée ---------- */
async function mClean() {
  if (S.settings.demo || frozen) return; let gone; try { gone = JSON.parse(localStorage.getItem(GONE_KEY)) || {}; } catch { gone = {}; }
  const refs = mRefs(), t = today(), next = {};
  for (const id of await mKeys().catch(() => [])) if (!refs.has(id) && !String(id).startsWith('base:')) { // base: → versions envoyées par fichier (reunir.js)
    if (gone[id] && dayDiff(gone[id], t) > PH_KEEP) await mDel(id).catch(() => {}); else next[id] = gone[id] || t; }
  Object.keys(next).length ? localStorage.setItem(GONE_KEY, JSON.stringify(next)) : localStorage.removeItem(GONE_KEY);
}
window.addEventListener('load', () => setTimeout(() => mClean().catch(() => {}), 15000));
