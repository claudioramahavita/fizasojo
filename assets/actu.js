/* ===== Actualités : nouvelles, événements, moments, discours, vidéos, avis des membres ; réactions et commentaires =====
   S.posts : les publications. S.echos : ce que chacun répond (k : r réaction, v choix, c commentaire).
   Un membre à distance n'écrit jamais dans les données : le lien du message ouvre « Réagir », sa réponse revient par WhatsApp,
   et une personne qui gère l'association la publie ou la refuse. */
'use strict';
Object.assign(IC, {
  news: '<path d="M4 5h13v13a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v9a2 2 0 0 1-2 2M7.5 9h6M7.5 12.5h6M7.5 16h4"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/>',
  vote: '<path d="M5 20v-8M12 20V5M19 20v-5"/>',
  talk: '<path d="M4 5h16v11H9.5L5 20v-4H4z"/>',
  top: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>'
});
PAGES.splice(PAGES.findIndex(p => p[0] === 'arbre'), 0, ['actualites', 'Actualités', 'news']);

const POSTS = {
  news: ['Nouvelle', 'news', 'Une information, une bonne nouvelle, un deuil'], event: ['Événement familial', 'cal', 'Annoncer un rendez-vous et savoir qui vient'], moment: ['Moment partagé', 'photo', 'Des photos de la famille'],
  speech: ['Discours', 'mic', 'Un kabary à lire, à garder et à partager'], video: ['Vidéo', 'play', 'Un lien, ou une courte vidéo de ce téléphone'], poll: ['Avis des membres', 'vote', 'Une question, et chacun choisit sa réponse']
};
const TONES = { info: 'Information', joie: 'Bonne nouvelle', deuil: 'Deuil' };
const SEES = { famille: ['La famille', 'lock', 'Dans l\'application, et avec le code famille si vous ouvrez cette rubrique'], tous: ['Tout le monde', 'globe', 'Aussi sur la page publique, si vous ouvrez la rubrique « Actualités »'], bureau: ['Le bureau seulement', 'shield', 'Seulement les comptes qui gèrent l\'association'] };
const EMO = ['❤️', '👍', '🙏', '👏', '😄', '😢'], EMO_L = ['J\'aime', 'D\'accord', 'Merci', 'Bravo', 'Joie', 'Tristesse'], EMO_D = [0, 2, 5], RSVP = ['Je viens', 'Peut-être', 'Je ne peux pas'];

const nCom = n => $t`${n} commentaire${n > 1 ? 's' : ''}`, nRep = n => $t`${n} réponse${n > 1 ? 's' : ''}`, nPub = n => $t`${n} publication${n > 1 ? 's' : ''}`;
const postById = id => S.posts.find(p => p.id === id);
const postSort = (a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || cmp(b.date, a.date) || cmp(b.at || '', a.at || '');
const postSees = p => p.see !== 'bureau' || !hasUsers() || can('activities');
const postList = () => S.posts.filter(postSees).sort(postSort);
const postQ = p => p.kind === 'event' ? RSVP : p.kind === 'poll' ? p.q || [] : [];
const postEv = p => p.ev ? evById(p.ev) : null;
const postEnd = p => p.kind === 'poll' && !!p.until && p.until < today() || p.kind === 'event' && !!postEv(p) && postEv(p).date < today(); // plus de réponse possible
const postKind = p => p.kind === 'news' && p.tone && p.tone !== 'info' ? TONES[p.tone] || 'Nouvelle' : (POSTS[p.kind] || POSTS.news)[0];
const postName = p => p.title ? inDemo(p.title) : $x(postKind(p));
const dayOf = iso => { const d = new Date(iso); return isNaN(d) ? today() : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const ago = d => { const n = dayDiff(d, today()); return n === 0 ? $x('Aujourd\'hui') : n === 1 ? $x('Hier') : n > 1 && n < 7 ? $t`Il y a ${n} jours` : fdateL(d); };
const safeUrl = u => typeof u === 'string' && /^https:\/\/[^\s"'<>\\]{4,600}$/.test(u) ? u : '';
// Texte écrit par une personne : protégé, avec ses paragraphes et ses liens
const postText = s => esc(String(s || '').trim()).replace(/https:\/\/[^\s<]+[^\s<.,;:!?)»]/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">${u.length > 46 ? u.slice(8, 50) + '…' : u.slice(8)}</a>`).split(/\n\s*\n/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');

/* ---------- Réponses : une personne a une seule réaction et un seul choix par publication ---------- */
const echoId = (k, post, key) => `${k}.${post}.${key}`, nameKey = n => 'n' + flat(n).replace(/[^a-z0-9]+/g, '').slice(0, 40);
const echoName = e => { const m = e.mid && mById(e.mid); return m ? callName(m) : e.n || '—'; };
function tally(p) {
  const o = { r: new Map(), c: [], v: postQ(p).map(() => []), n: 0 };
  for (const e of S.echos) if (e.post === p.id) { if (e.k === 'r') { if (EMO[e.t]) o.r.set(e.t, [...o.r.get(e.t) || [], e]); } else if (e.k === 'c') o.c.push(e); else if (e.k === 'v' && o.v[e.t]) { o.v[e.t].push(e); o.n++; } }
  o.c.sort((a, b) => cmp(a.at, b.at)); return o;
}
// Qui répond : la personne connectée, ou celle qui est choisie dans « Au nom de » ; sans compte, on demande une fois sur cet appareil
const ME_KEY = 'asso-famille-moi', asMember = m => ({ n: m.nick || m.name, mid: m.id, key: 'm' + m.id });
function findMember(name) { const n = flat(name).trim(); if (!n) return null; const L = S.members.filter(m => flat(m.name) === n || flat(m.nick) === n); return L.length === 1 ? L[0] : null; }
function me() {
  const f = modalOpen() && v('k_who'), u = curUser(); if (f && can('activities') && mById(f)) return asMember(mById(f));
  if (u) { const m = findMember(u.name); return m ? asMember(m) : { n: u.name, mid: '', key: 'u' + u.id }; }
  const m = mById(localStorage.getItem(ME_KEY)); return m ? asMember(m) : null;
}
let meNext = null;
function askMe(next) {
  if (!S.members.length) return toast('Ajoutez d\'abord un membre'); meNext = next;
  sheet('Qui êtes-vous ?', $t`<p class="muted" style="margin:-4px 0 12px">Votre nom sera écrit à côté de votre réponse. Il est demandé une seule fois sur cet appareil.</p><div class="field"><label for="me_id">Votre nom</label><select class="select" id="me_id"><option value="">Choisir…</option>${memberOptions('', S.members.filter(m => !deceased(m)))}</select></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="saveMe()">C'est moi</button>`);
}
function saveMe() { const id = v('me_id'), f = meNext; if (!id) return toast('Choisissez votre nom'); localStorage.setItem(ME_KEY, id); meNext = null; closeModal(); if (f) f(); }
// w : la personne ; toggle : un deuxième toucher retire la réponse
function echoSet(p, k, w, t, toggle) {
  const id = echoId(k, p.id, w.key), i = S.echos.findIndex(e => e.id === id), same = i >= 0 && S.echos[i].t === t; if (same && !toggle) return false;
  if (i >= 0) S.echos.splice(i, 1); if (!same) S.echos.push({ id, post: p.id, k, t, n: w.n, mid: w.mid || undefined, by: (curUser() || {}).id, at: new Date().toISOString() }); return true;
}
const again = (p, f) => { const open = modalOpen(); askMe(() => { f(); if (open) showPost(p.id); }); };
function react(id, i) { const p = postById(id), w = me(); if (!p || !EMO[i]) return; if (!w) return again(p, () => react(id, i)); echoSet(p, 'r', w, i, true); save(); postDraw(p); }
function vote(id, i) {
  const p = postById(id), w = me(); if (!p || !postQ(p)[i]) return; if (postEnd(p)) return toast('Les réponses sont closes'); if (!w) return again(p, () => vote(id, i));
  echoSet(p, 'v', w, i, true); save(); postDraw(p);
}
function saveComment(id) {
  const p = postById(id), t = (v('k_t') || '').trim(), w = me(); if (!p || p.noc) return; if (!t) return toast('Écrivez d\'abord votre commentaire');
  if (!w) return askMe(() => { showPost(id); $('#k_t').value = t; saveComment(id); });
  S.echos.push({ id: `c.${id}.${uid()}`, post: id, k: 'c', t: t.slice(0, 1000), n: w.n, mid: w.mid || undefined, by: (curUser() || {}).id, at: new Date().toISOString() });
  $('#k_t').value = ''; sheetDirty = false; save(); postDraw(p); toast('Commentaire publié');
}
const echoMine = e => can('activities') || !!curUser() && e.by === curUser().id;
function delEcho(id) { const e = S.echos.find(x => x.id === id); if (!e || !echoMine(e)) return denied('activities'); if (confirm($x('Supprimer ce commentaire ?'))) withUndo('Commentaire supprimé', () => { S.echos = S.echos.filter(x => x.id !== id); }); }
// Seules les parties qui changent sont redessinées : les photos ne clignotent pas
function postDraw(p) {
  for (const [k, f] of [['bar', barHtml], ['poll', pollHtml], ['coms', x => comsHtml(x, true)], ['last', x => comsHtml(x)]]) document.querySelectorAll(`[data-${k}="${p.id}"]`).forEach(e => { e.innerHTML = f(p); if (typeof pruneActions === 'function') pruneActions(e); });
}

/* ---------- Une publication à l'écran ---------- */
function barHtml(p) {
  const T = tally(p), w = me(), my = w && S.echos.find(e => e.id === echoId('r', p.id, w.key)), L = EMO.map((_, i) => i).filter(i => p.tone !== 'deuil' || EMO_D.includes(i) || T.r.has(i));
  return L.map(i => { const n = (T.r.get(i) || []); return $t`<button type="button" class="${my && my.t === i ? 'on' : ''}" onclick="react('${p.id}',${i})" title="${esc(n.map(echoName).join(', ')) || EMO_L[i]}" aria-label="${$x(EMO_L[i])} : ${n.length}" aria-pressed="${!!my && my.t === i}">${EMO[i]}${n.length ? ` <b>${n.length}</b>` : ''}</button>`; }).join('');
}
function pollHtml(p) {
  const Q = postQ(p); if (!Q.length) return ''; const T = tally(p), w = me(), my = w && S.echos.find(e => e.id === echoId('v', p.id, w.key)), end = postEnd(p);
  return Q.map((q, i) => $t`<button type="button" class="${my && my.t === i ? 'on' : ''}" ${end ? 'disabled' : ''} onclick="vote('${p.id}',${i})" aria-pressed="${!!my && my.t === i}"><i style="width:${T.n ? T.v[i].length / T.n * 100 : 0}%"></i><span>${esc($x(q))}</span><b>${T.v[i].length}</b></button>`).join('')
    + $t`<p class="small muted">${T.n ? nRep(T.n) : 'Pas encore de réponse'}${end ? $t` · terminé` : p.until ? $t` · jusqu'au ${fdate(p.until)}` : ''}${p.anon ? $t` · choix cachés` : ''}</p>`;
}
const inDemo = v => S.settings.demo ? $x(v) : v, hereX = v => PUBS.from === 'ici' ? inDemo(v) : v; // seuls les textes de l'exemple sont traduits : ce qu'une personne écrit reste tel quel
const comHtml = (e, all) => $t`<div class="po-c"><span class="av">${esc(initials(echoName(e)))}${e.mid ? faceImg(mById(e.mid)) : ''}</span><div><b>${esc(echoName(e))}</b> <small>${ago(dayOf(e.at))}</small><div class="po-ct">${postText(inDemo(e.t))}</div></div>${all && echoMine(e) ? $t`<button class="icon-btn" onclick="delEcho('${esc(e.id)}')" title="Supprimer" aria-label="Supprimer">${ic('trash')}</button>` : ''}</div>`;
function comsHtml(p, all) {
  const L = tally(p).c; if (all) return L.map(e => comHtml(e, true)).join('') || (p.noc ? '' : $t`<p class="small muted">Aucun commentaire pour le moment.</p>`);
  return (L.length > 2 ? $t`<button type="button" class="link" onclick="showPost('${p.id}')">Voir les ${L.length} commentaires</button>` : '') + L.slice(-2).map(e => comHtml(e)).join('');
}
function phGrid(L, act) {
  if (!L.length) return ''; const n = Math.min(L.length, 4), more = L.length - n;
  return `<div class="phs n${n}">${L.slice(0, n).map((x, i) => $t`<button type="button" class="ph" ${n === 1 && x.w ? `style="aspect-ratio:${Math.max(.8, Math.min(1.9, x.w / x.h)).toFixed(3)}"` : ''} onclick="${act(i)}" aria-label="Agrandir la photo">${phImg(x, n === 1)}${more && i === n - 1 ? `<span class="ph-n">+${more}</span>` : ''}</button>`).join('')}</div>`;
}
const vidLen = s => `${Math.floor(s / 60)}:${pad(s % 60)}`;
const ytId = u => { const m = /^https:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/.exec(u || ''); return m ? m[1] : ''; };
const vidHost = u => ytId(u) ? 'YouTube' : pubHost(u);
const vidCard = (x, act) => x.vid ? $t`<button type="button" class="po-v" style="aspect-ratio:${Math.max(.9, Math.min(1.8, (x.vid.w || 16) / (x.vid.h || 9))).toFixed(3)}" onclick="${act}" aria-label="Lire la vidéo"><img data-m="${esc(x.vid.id)}" data-v="1" alt=""><span>${ic('play')}</span>${x.vid.sec ? `<small>${vidLen(x.vid.sec)}</small>` : ''}</button>`
  : safeUrl(x.url) ? $t`<button type="button" class="po-v link-v" onclick="${act}"><span>${ic('play')}</span><b>Regarder la vidéo</b><small>${esc(vidHost(x.url))}${navigator.onLine ? '' : $t` · demande internet`}</small></button>` : '';
function playVid(id) { const p = postById(id); if (p) playMedia(p); }
async function playMedia(p) {
  const head1 = $t`<div class="vw-h"><b>${esc(p.title || '')}</b>${p.vid ? $t`<button class="icon-btn" onclick="vidSend('${esc(p.id)}')" title="Envoyer la vidéo" aria-label="Envoyer la vidéo">${ic('share')}</button>` : ''}<button class="icon-btn" onclick="viewerOff()" aria-label="Fermer">${ic('x')}</button></div>`, u = safeUrl(p.url), yt = ytId(u);
  if (p.vid) { const m = await mRead(p.vid.id); if (!m) return toast('Cette vidéo est restée sur l\'appareil où elle a été ajoutée'); const url = URL.createObjectURL(m.b); viewer('pix', head1 + `<div class="vw-b"><video src="${url}" controls autoplay playsinline></video></div>`, () => URL.revokeObjectURL(url)); return; }
  if (!u) return; if (!navigator.onLine) return toast('Il faut internet pour regarder cette vidéo');
  if (!yt) return window.open(u, '_blank', 'noopener,noreferrer');
  viewer('pix', head1 + $t`<div class="vw-b"><iframe src="https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&playsinline=1" title="Vidéo" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div><p class="vw-f"><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">Ouvrir dans YouTube</a></p>`);
}
async function vidSend(id) { const p = postById(id); if (p && p.vid) sendFiles(await mFiles([p.vid]), ''); }
const postPhotos = (id, i) => { const p = postById(id); if (p) viewPhotos(p.ph || [], i, p.title || ''); };
function openPhotos(id, i) { postPhotos(id, i); }
function postBody(p, all) {
  const e = postEv(p), text = inDemo(p.text || ''), long = !all && (text.length > 420 || text.split('\n').length > 9);
  return $t`${p.kind === 'speech' && (p.speaker || p.occ) ? $t`<p class="po-sp">${ic('mic')}<span>${esc([p.speaker, p.occ].filter(Boolean).map($x).join(' · '))}</span></p>` : ''}
    ${e && p.kind === 'event' ? $t`<button type="button" class="po-ev" onclick="showEvent('${e.id}')">${evDay(toDate(e.date))}<span><b>${evDate(e)}</b><small>${esc(evWhere(e))}</small></span></button>` : e ? $t`<p class="po-sp">${ic('cal')}<span>${esc($x(e.title))} · ${fdate(e.date)}</span></p>` : ''}
    ${text ? $t`<div class="po-x ${long ? 'cut' : ''} ${p.kind === 'speech' && all ? 'kb' : ''}">${postText(text)}</div>` : ''}${long || p.kind === 'speech' && text && !all ? $t`<div class="po-m">${long ? $t`<button type="button" class="link" onclick="showPost('${p.id}')">Lire la suite</button>` : ''}${p.kind === 'speech' ? $t`<button type="button" class="btn sec sm" onclick="readBig('${p.id}')">${ic('eye')} Lire en grand</button>` : ''}</div>` : ''}
    ${phGrid(p.ph || [], i => `openPhotos('${p.id}',${i})`)}${vidCard(p, `playVid('${p.id}')`)}
    ${postQ(p).length ? $t`<div class="po-q" data-poll="${p.id}">${pollHtml(p)}</div>` : ''}<div class="po-r" data-bar="${p.id}">${barHtml(p)}</div>`;
}
const postHead = (p, edit) => { const see = SEES[p.see] || SEES.famille; return $t`<div class="po-h"><span class="po-i">${ic((POSTS[p.kind] || POSTS.news)[1])}</span><div><b>${postKind(p)}</b><small>${ago(p.date)}${p.un ? ` · ${esc(p.un)}` : ''} · <span class="nowrap">${ic(see[1])} ${see[0]}</span></small></div>${p.pin ? $t`<span class="po-pin" title="En haut de la page">${ic('top')}</span>` : ''}${edit ? $t`<button type="button" class="icon-btn" onclick="openPost('${p.id}')" title="Modifier" aria-label="Modifier">${ic('edit')}</button>` : ''}</div>`; };
const postCls = p => `post k-${POSTS[p.kind] ? p.kind : 'news'} ${p.tone === 'deuil' ? 'deuil' : p.tone === 'joie' ? 'joie' : ''}`;
function postCard(p) {
  const T = tally(p), b = (act, i, l) => $t`<button type="button" onclick="${act}">${ic(i)}<span>${l}</span></button>`;
  return $t`<article class="card ${postCls(p)}">${postHead(p, true)}<button type="button" class="po-t" onclick="showPost('${p.id}')">${esc(postName(p))}</button>${postBody(p)}
    <div class="po-l" data-last="${p.id}">${comsHtml(p)}</div>
    <div class="po-a">${p.noc ? '' : b(`showPost('${p.id}',1)`, 'talk', T.c.length ? $t`Commenter (${T.c.length})` : 'Commenter')}${b(`openPostShare('${p.id}')`, 'share', 'Envoyer')}</div></article>`;
}
function showPost(id, talk) {
  const p = postById(id); if (!p || !postSees(p)) return; const T = tally(p), adm = can('activities'), w = me(), who = EMO.map((x, i) => T.r.has(i) ? `${x} ${T.r.get(i).map(e => esc(echoName(e))).join(', ')}` : '').filter(Boolean), Q = postQ(p);
  const act = members().filter(m => memberActive(m, today())), said = new Set(T.v.flat().map(e => e.mid)), quiet = Q.length && !postEnd(p) ? act.filter(m => !said.has(m.id)) : [];
  sheet(esc(postName(p)), $t`<div class="${postCls(p)}">${postHead(p)}${postBody(p, true)}</div>
    ${who.length ? $t`<p class="small muted po-who">${who.join(' &nbsp; ')}</p>` : ''}
    ${Q.length && T.n && !p.anon ? $t`<details class="steps" style="margin-top:10px"><summary><b>Qui a répondu quoi</b></summary>${Q.map((q, i) => T.v[i].length ? $t`<p class="ev-n"><b>${esc($x(q))} (${T.v[i].length}) :</b> ${T.v[i].map(e => esc(echoName(e))).join(', ')}</p>` : '').join('')}${quiet.length ? $t`<p class="ev-n muted"><b>Pas encore répondu (${quiet.length}) :</b> ${quiet.map(m => esc(callName(m))).join(', ')}</p>` : ''}</details>` : ''}
    <h4 style="margin:16px 0 8px">Commentaires</h4><div data-coms="${p.id}">${comsHtml(p, true)}</div>
    ${adm ? $t`<div class="field" style="margin-top:12px"><label for="k_who">Je réponds au nom de</label><select class="select" id="k_who" onchange="sheetDirty=false;postDraw(postById('${p.id}'))"><option value="">${w ? $t`Moi (${esc(w.n)})` : 'Moi'}</option>${memberOptions('', S.members.filter(m => !deceased(m)))}</select><div class="hint">Pour noter la réponse d'une personne qui vous l'a dite de vive voix ou par téléphone.</div></div>` : ''}
    ${p.noc ? $t`<p class="small muted">Les commentaires sont fermés pour cette publication.</p>` : $t`<form class="po-f" onsubmit="saveComment('${p.id}');return false"><textarea class="input" id="k_t" rows="2" maxlength="1000" placeholder="Écrire un commentaire…" aria-label="Écrire un commentaire"></textarea><button class="btn pri" onclick="event.preventDefault();saveComment('${p.id}')">${ic('talk')} Publier</button></form>`}`,
    $t`<button class="btn sec" style="margin-right:auto" onclick="openPost('${p.id}')">${ic('edit')} Modifier</button>${p.kind === 'speech' && p.text ? $t`<button class="btn sec" onclick="readBig('${p.id}')">${ic('eye')} Lire en grand</button>` : ''}<button class="btn sec" onclick="printPosts('${p.id}')">${ic('print')} Imprimer</button><button class="btn pri" onclick="openPostShare('${p.id}')">${ic('share')} Envoyer</button>`, 'wide');
  mFill($('#sheet')); if (talk && $('#k_t')) setTimeout(() => { $('#k_t').scrollIntoView({ block: 'center' }); $('#k_t').focus(); }, 90);
}

/* ---------- Publier ou modifier ---------- */
let PO = null; // saisie en cours : photos et vidéo déjà rangées, type choisi
function openPost(id, kind, pre) {
  const p = id ? postById(id) : Object.assign({ kind: kind || 'news', title: '', text: '', date: today(), see: 'famille' }, pre); if (!p) return; PO = { id: id || '', kind: p.kind, ph: (p.ph || []).slice(), vid: p.vid || null, busy: 0 };
  const t = today(), evs = S.events.slice().sort((a, b) => cmp(a.date, b.date)), near = evs.filter(e => e.date >= t || e.id === p.ev).concat(p.ev || kind === 'moment' ? [] : evs.filter(e => e.date < t).slice(-3).reverse()), f = (k, h) => $t`<div data-for="${k}">${h}</div>`, chip = (on, v, l, i = '') => $t`<button type="button" class="${on ? 'on' : ''}" data-v="${v}" onclick="pickChip(this);postForm()">${i ? ic(i) + ' ' : ''}${l}</button>`;
  sheet(id ? 'Modifier la publication' : 'Publier', $t`
    ${id ? '' : $t`<div class="field"><label>Que voulez-vous partager ?</label><div class="chips kinds" id="o_k">${Object.entries(POSTS).map(([k, x]) => chip(k === p.kind, k, x[0], x[1])).join('')}</div><div class="hint" id="o_kh"></div></div>`}
    ${f('news', $t`<div class="field"><label>Nature de la nouvelle</label><div class="chips" id="o_n">${Object.entries(TONES).map(([k, l]) => chip((p.tone || 'info') === k, k, l)).join('')}</div></div>`)}
    ${f('event', $t`<div class="field"><label for="o_ev">Quel rendez-vous ?</label><select class="select" id="o_ev" onchange="postEvPick()"><option value="">Choisir…</option>${near.map(e => opt(e.id, `${fdate(e.date)} · ${$x(e.title)}`, e.id === p.ev)).join('')}</select><div class="hint">La date, l'heure et le lieu viennent de l'agenda. Chacun pourra répondre « Je viens » ou « Je ne peux pas ».</div>${id ? '' : $t`<button type="button" class="btn sec sm" style="margin-top:8px" onclick="openEvent()">${ic('plus')} Nouveau rendez-vous</button>`}</div>`)}
    <div class="field"><label for="o_t" id="o_tl"></label><input class="input" id="o_t" maxlength="140" value="${esc($x(p.title || ''))}"></div>
    ${f('speech', $t`<div class="f2"><div class="field"><label for="o_sp">Qui parle ?</label><input class="input" id="o_sp" maxlength="80" list="o_spl" value="${esc(p.speaker || '')}"><datalist id="o_spl">${S.members.filter(m => !deceased(m)).map(m => `<option value="${esc(m.name)}">`).join('')}</datalist></div><div class="field"><label for="o_oc">À quelle occasion ?</label><input class="input" id="o_oc" maxlength="80" value="${esc($x(p.occ || ''))}" placeholder="Ex : Mariage, réunion"></div></div>`)}
    <div class="field"><label for="o_x" id="o_xl"></label><textarea class="input" id="o_x" rows="4" maxlength="20000">${esc($x(p.text || ''))}</textarea></div>
    ${f('poll', $t`<div class="field"><label for="o_q">Réponses possibles (une par ligne)</label><textarea class="input" id="o_q" rows="3" placeholder="Oui&#10;Non">${esc((p.q || []).map($x).join('\n'))}</textarea>${id && S.echos.some(e => e.post === id && e.k === 'v') ? $t`<div class="hint">Des personnes ont déjà répondu : gardez l'ordre des lignes, ajoutez seulement à la fin.</div>` : ''}</div><div class="field"><label for="o_u">Réponses jusqu'au (facultatif)</label><input class="input" type="date" id="o_u" value="${p.until || ''}"></div><label class="check"><input type="checkbox" id="o_an" ${p.anon ? 'checked' : ''}> Ne pas montrer qui a choisi quoi</label>`)}
    ${f('video', $t`<div class="field"><label for="o_v">Lien de la vidéo (YouTube, Facebook…)</label><input class="input" id="o_v" type="url" value="${esc(p.url || '')}" placeholder="https://"></div><div class="field"><button type="button" class="btn sec" onclick="$('#o_vf').click()">${ic('play')} Choisir une vidéo de ce téléphone</button><input type="file" id="o_vf" accept="video/*" hidden onchange="postVideo(this)"><div class="hint">${VID_MO} Mo au plus. Elle reste sur cet appareil : elle ne va ni dans la sauvegarde, ni sur Google Drive.</div></div>`)}
    <div class="field"><div class="po-ph" id="o_ph"></div><button type="button" class="btn sec" onclick="$('#o_pf').click()">${ic('photo')} Ajouter des photos</button><input type="file" id="o_pf" accept="image/*" multiple hidden onchange="postFiles(this)"></div>
    <div class="field"><label>Qui peut voir ?</label><div class="chips kinds" id="o_s">${Object.entries(SEES).map(([k, x]) => chip(p.see === k, k, x[0], x[1])).join('')}</div><div class="hint" id="o_sh"></div></div>
    <details class="fold" ${p.pin || p.noc || p.date !== t ? 'open' : ''}><summary>Date et autres réglages</summary><div class="field"><label for="o_d">Date</label><input class="input" type="date" id="o_d" value="${p.date}"></div>
      <label class="check"><input type="checkbox" id="o_pin" ${p.pin ? 'checked' : ''}> Garder en haut de la page</label><label class="check"><input type="checkbox" id="o_noc" ${p.noc ? 'checked' : ''}> Fermer les commentaires</label></details>`,
    $t`${id ? $t`<button class="btn danger" style="margin-right:auto" onclick="delPost('${id}')">${ic('trash')} Supprimer</button>` : ''}<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" id="o_go" onclick="savePost()">${id ? 'Enregistrer' : 'Publier'}</button>`, 'stick');
  postForm();
}
// Montre seulement les champs utiles au type choisi ; ce qui est déjà écrit reste
function postForm() {
  if (!PO || !$('#o_t')) return; const k = PO.kind = PO.id ? PO.kind : dv('o_k') || PO.kind, see = dv('o_s'), pics = PO.ph.length > 0;
  document.querySelectorAll('#sheet [data-for]').forEach(e => { e.hidden = e.dataset.for !== k; }); if ($('#o_kh')) $('#o_kh').textContent = $x(POSTS[k][2]);
  $('#o_tl').textContent = $x({ poll: 'Votre question *', moment: 'Titre (facultatif)', speech: 'Titre du discours *' }[k] || 'Titre *'); $('#o_xl').textContent = $x({ speech: 'Texte du discours', moment: 'Racontez ce moment (facultatif)', poll: 'Explication (facultatif)' }[k] || 'Texte'); $('#o_x').rows = k === 'speech' ? 10 : 4;
  $('#o_sh').textContent = $x(SEES[see][2]) + (see === 'tous' ? '. ' + $x(pics ? 'Demandez l\'accord des personnes sur les photos, et évitez les enfants.' : pubOn().includes('actus') ? 'Cette rubrique est ouverte.' : 'Cette rubrique est fermée pour le moment.') : '');
}
function postEvPick() { const e = evById(v('o_ev')); if (e && !v('o_t').trim()) $('#o_t').value = $x(e.title); }
const phRow = () => { const e = $('#o_ph'); if (!e || !PO) return; e.innerHTML = PO.ph.map((x, i) => $t`<span class="ph">${phImg(x)}<button type="button" onclick="postPhDel(${i})" aria-label="Retirer cette photo">${ic('x')}</button></span>`).join('') + (PO.vid ? $t`<span class="ph vid"><img data-m="${esc(PO.vid.id)}" data-v="1" alt="">${ic('play')}<button type="button" onclick="postPhDel(-1)" aria-label="Retirer la vidéo">${ic('x')}</button></span>` : '') + (PO.busy ? $t`<span class="ph wait">Préparation…</span>` : ''); $('#o_go').disabled = PO.busy > 0; mFill(e); postForm(); };
function postPhDel(i) { if (!PO) return; if (i < 0) PO.vid = null; else PO.ph.splice(i, 1); sheetDirty = true; phRow(); }
async function postAdd(inp, one) {
  const L = [...inp.files], F = PO; inp.value = ''; if (!L.length || !F) return; F.busy++; sheetDirty = true; phRow();
  try { for (const f of L) await one(f, F); } catch (e) { toast(e.message || 'Photo illisible'); } finally { F.busy--; if (PO === F) phRow(); }
}
function postFiles(inp) {
  const left = PH_MAX - PO.ph.length; if (inp.files.length > left) toast($t`${PH_MAX} photos au plus par publication`); let n = 0;
  return postAdd(inp, async (f, F) => { if (++n > left) return; const x = await phAdd(f); F.ph.push(x); if (PO === F) phRow(); });
}
function postVideo(inp) { return postAdd(inp, async (f, F) => { F.vid = await vidAdd(f); if ($('#o_v')) $('#o_v').value = ''; }); }
function savePost() {
  if (!PO || !$('#o_t') || PO.busy) return; const was = PO.id ? postById(PO.id) : {}, k = PO.kind, q = evLines(v('o_q')), old = new Map((was.q || []).map(x => [$x(x), x])), url = (v('o_v') || '').trim(), used = PO.id ? Math.max(-1, ...S.echos.filter(e => e.post === PO.id && e.k === 'v').map(e => e.t)) : -1;
  const o = { kind: k, title: vt('o_t', was.title), text: vt('o_x', was.text) || undefined, date: v('o_d') || today(), see: dv('o_s') || 'famille', pin: $('#o_pin').checked || undefined, noc: $('#o_noc').checked || undefined, ph: PO.ph.length ? PO.ph : undefined,
    tone: k === 'news' && dv('o_n') !== 'info' ? dv('o_n') : undefined, ev: k === 'event' ? v('o_ev') || undefined : was.ev || PO.ev, speaker: k === 'speech' ? v('o_sp').trim() || undefined : undefined, occ: k === 'speech' ? vt('o_oc', was.occ) || undefined : undefined,
    q: k === 'poll' ? q.map(x => old.get(x) || x) : undefined, until: k === 'poll' ? v('o_u') || undefined : undefined, anon: k === 'poll' && $('#o_an').checked || undefined, url: k === 'video' && !PO.vid ? url || undefined : undefined, vid: k === 'video' && PO.vid || undefined };
  if (k === 'event' && !o.ev) return toast('Choisissez le rendez-vous'); if (!o.title && k === 'moment' && (o.ph || o.text)) o.title = inFr(() => `Moment du ${fdate(o.date)}`);
  if (!o.title) return toast(k === 'poll' ? 'Écrivez votre question' : 'Le titre est obligatoire'); if (k === 'moment' && !o.ph && !o.text) return toast('Ajoutez une photo ou un texte'); if (k === 'speech' && !o.text && !o.ph) return toast('Écrivez le texte du discours, ou ajoutez sa photo');
  if (k === 'poll' && (q.length < 2 || q.length > 8)) return toast('Donnez de 2 à 8 réponses possibles'); if (k === 'poll' && used >= q.length) return toast('Une réponse déjà choisie par quelqu\'un ne peut pas être retirée');
  if (k === 'video' && !o.vid && !o.url) return toast('Collez un lien ou choisissez une vidéo'); if (o.url && !safeUrl(o.url)) return toast('Le lien doit commencer par https://');
  const id = PO.id || uid(), fresh = !PO.id; if (fresh) S.posts.push(Object.assign({ id, at: new Date().toISOString(), by: (curUser() || {}).id, un: (curUser() || {}).name || undefined }, o)); else Object.assign(was, o);
  PO = null; sheetDirty = false; save(); closeModal(); render(); if (fresh) openPostShare(id, true); else { showPost(id); toast('Publication enregistrée'); }
}
function delPost(id) {
  const p = postById(id), n = S.echos.filter(e => e.post === id && e.k === 'c').length; if (!p) return;
  if (confirm($x('Supprimer cette publication ?') + (n ? '\n' + $t`Commentaires supprimés avec elle : ${n}` : ''))) { PO = null; withUndo('Publication supprimée', () => { S.posts = S.posts.filter(x => x.id !== id); S.echos = S.echos.filter(e => e.post !== id); }); }
}

/* ---------- Envoyer à la famille (WhatsApp, Messenger…), avec un lien pour répondre ---------- */
const b64u = s => to64(utf8(s)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64u = s => new TextDecoder('utf-8', { fatal: true }).decode(of64(s.replace(/-/g, '+').replace(/_/g, '/')));
const RT_KEY = 'asso-famille-reponses'; let SH = null; // envoi en cours : { id, files }
// Le lien ouvre valio.html, une toute petite page qui a le même format : les deux changent ensemble
const invite = (p, tel) => `${pubUrl()}valio.html#v=${b64u(JSON.stringify([1, p.id, postName(p).slice(0, 90), postQ(p).map(x => $x(x).slice(0, 60)), p.tone === 'deuil' ? 1 : 0, tel ? waNumber(tel) : '', p.until || (p.kind === 'event' && postEv(p) ? postEv(p).date : ''), p.noc ? 1 : 0]))}`;
function postMsg(p, tel, link) {
  const e = postEv(p), Q = postQ(p), text = inDemo(p.text || ''), url = safeUrl(p.url);
  return [$t`*${S.settings.name}* — ${postKind(p)}`, `*${postName(p)}*`, p.kind === 'speech' ? [p.speaker, p.occ].filter(Boolean).map($x).join(' · ') : '', e && p.kind === 'event' ? '📅 ' + [evDate(e), evWhere(e)].filter(Boolean).join(' · ') : '',
    text ? '\n' + (text.length > 3000 ? text.slice(0, 3000) + '…' : text) : '', url ? '\n▶️ ' + url : '', Q.length && p.kind === 'poll' ? '\n' + Q.map((x, i) => `${i + 1}. ${$x(x)}`).join('\n') : '', link ? '\n' + $x(Q.length ? 'Pour répondre, touchez ce lien :' : 'Pour réagir ou commenter, touchez ce lien :') + '\n' + invite(p, tel) : ''].filter(Boolean).join('\n');
}
function openPostShare(id, fresh) {
  const p = postById(id); if (!p) return; const n = (p.ph || []).filter(x => x.id).length + (p.vid ? 1 : 0), tel = S.settings.phone, mine = tel && localStorage.getItem(RT_KEY) === 'tel'; SH = { id, files: null };
  sheet(fresh ? 'C\'est publié' : 'Envoyer à la famille', $t`${fresh ? $t`<div class="alert ok" style="margin-top:0">La publication est dans l'application. Envoyez-la maintenant à la famille, par exemple dans votre groupe WhatsApp.</div>` : ''}
    ${p.see === 'bureau' ? $t`<div class="alert wa" style="margin-top:0">Cette publication est réservée au bureau : ne l'envoyez pas dans le groupe de la famille.</div>` : ''}
    <label class="check"><input type="checkbox" id="s_l" checked onchange="shareDraw()"> Ajouter un lien pour répondre</label>
    <div class="field" id="s_w" style="margin-top:8px"><label>Où doivent arriver les réponses ?</label><div class="chips" id="s_t"><button type="button" class="${mine ? '' : 'on'}" data-v="" onclick="pickChip(this);shareDraw()">Dans le groupe</button>${tel ? $t`<button type="button" class="${mine ? 'on' : ''}" data-v="tel" onclick="pickChip(this);shareDraw()">Au ${esc(tel)}</button>` : ''}</div><div class="hint">Vous recevez des messages. Copiez-les, puis touchez « Réponses reçues » dans Actualités pour les ajouter. Dans un groupe, vous pouvez en copier plusieurs à la fois.</div></div>
    <label class="small muted">Aperçu du message</label><div class="msg-box" id="s_m"></div>`,
    $t`<button class="btn sec" style="margin-right:auto" onclick="postCopy()">${ic('copy')} Copier</button><button class="btn ${n ? 'sec' : 'pri'}" onclick="postSend(false)">${ic('share')} ${n ? 'Texte seulement' : 'Envoyer'}</button>${n ? $t`<button class="btn pri" id="s_p" onclick="postSend(true)" disabled>${ic('photo')} ${p.vid ? 'Avec la vidéo' : $t`Avec les photos (${n})`}</button>` : ''}`);
  sheetDirty = false; shareDraw(); if (n) mFiles([...(p.ph || []), ...(p.vid ? [p.vid] : [])]).then(f => { if (!SH || SH.id !== id) return; SH.files = f; const b = $('#s_p'); if (b) { if (canSend(f)) b.disabled = false; else b.hidden = true; } });
}
const shareTxt = () => { const p = SH && postById(SH.id); return p ? postMsg(p, dv('s_t') === 'tel' ? S.settings.phone : '', $('#s_l').checked) : ''; };
function shareDraw() { if (!SH || !$('#s_m')) return; localStorage.setItem(RT_KEY, dv('s_t') || 'groupe'); $('#s_w').hidden = !$('#s_l').checked; $('#s_m').textContent = shareTxt().replace(/#v=[\w-]{24,}/, m => m.slice(0, 16) + '…'); sheetDirty = false; }
const demoMsg = t => S.settings.demo ? $x('EXEMPLE — données fictives') + '\n' + t : t;
async function postCopy() { await pubCopy(demoMsg(shareTxt()), 'Texte copié : collez-le dans WhatsApp ou Messenger'); }
async function postSend(pics) {
  const t = shareTxt(); if (!t) return; if (!pics) return shareText(demoMsg(t), 'Actualités', '', 2);
  const files = SH.files; try { await navigator.clipboard.writeText(demoMsg(t)); } catch { /* copie refusée : le texte part quand même avec les photos */ }
  if (await sendFiles(files, demoMsg(t))) toast('Si le texte manque sous les photos, collez-le : il est déjà copié');
}

/* ---------- « Réagir » : la petite page ouverte par le lien du message, sur le téléphone de n'importe quel membre ---------- */
const MY_KEY = 'asso-famille-mon-nom', txt = (x, n) => typeof x === 'string' ? x.replace(/[\u0000-\u0008\u000b-\u001f\u200b\u200c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n).replace(/[\ud800-\udbff]$/, '') : '', isDay = x => /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : '';
function inviteOpen(s) {
  try { const a = JSON.parse(un64u(s)); if (!Array.isArray(a) || a[0] !== 1 || !/^[\w-]{1,24}$/.test(a[1]) || !txt(a[2], 90)) return null; return { id: a[1], t: txt(a[2], 90), q: (Array.isArray(a[3]) ? a[3] : []).slice(0, 8).map(x => txt(x, 60)).filter(Boolean), deuil: !!a[4], tel: /^\d{8,15}$/.test(a[5]) ? a[5] : '', end: isDay(a[6]), noc: !!a[7] }; } catch { return null; }
}
let RE = null; // réponse en préparation
function openReact(o) {
  RE = Object.assign({ r: -1, v: -1 }, o); const end = o.end && o.end < today(), L = EMO.map((_, i) => i).filter(i => !o.deuil || EMO_D.includes(i)); let my = ''; try { my = localStorage.getItem(MY_KEY) || ''; } catch { /* mémoire refusée */ }
  sheet(o.id ? esc($x(o.t)) : 'Partager une nouvelle', $t`${o.id ? $t`<div class="po-r big" id="re_r">${L.map(i => $t`<button type="button" onclick="rePick('r',${i},this)" aria-label="${$x(EMO_L[i])}">${EMO[i]}</button>`).join('')}</div>` : $t`<p class="muted" style="margin:-4px 0 12px">Une naissance, un diplôme, un souvenir : écrivez-le ici. La personne qui gère l'application le publiera.</p>`}
    ${o.q.length ? end ? $t`<p class="small muted" style="margin:10px 0">Les réponses sont closes depuis le ${fdate(o.end)}.</p>` : $t`<div class="po-q" id="re_v" style="margin-top:14px">${o.q.map((q, i) => $t`<button type="button" onclick="rePick('v',${i},this)"><span>${esc($x(q))}</span></button>`).join('')}</div>` : ''}
    ${o.noc ? '' : $t`<div class="field" style="margin-top:14px"><label for="re_c">${o.id ? 'Commentaire (facultatif)' : 'Votre nouvelle'}</label><textarea class="input" id="re_c" rows="${o.id ? 3 : 5}" maxlength="${o.id ? 600 : 1000}"></textarea></div>`}
    <div class="field"><label for="re_n">Votre nom *</label><input class="input" id="re_n" maxlength="60" autocomplete="name" value="${esc(my)}"><div class="hint">Celui que la famille connaît.</div></div>
    <p class="small muted">Votre réponse part dans un message WhatsApp. Elle apparaît dans l'application quand la personne qui la gère l'a ajoutée.</p>`,
    $t`<button class="btn sec" style="margin-right:auto" onclick="reSend(true)">${ic('copy')} Copier</button><button class="btn pri" onclick="reSend()">${ic('share')} Envoyer</button>`);
}
function rePick(k, i, b) { const on = RE[k] === i; RE[k] = on ? -1 : i; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b && !on)); sheetDirty = true; }
async function reSend(copy) {
  if (!RE) return; const n = txt(v('re_n'), 60), c = txt(v('re_c') || '', 1000); if (RE.r < 0 && RE.v < 0 && !c) return toast(RE.id ? 'Touchez un cœur, une réponse, ou écrivez un commentaire' : 'Écrivez d\'abord votre nouvelle'); if (!n) { $('#re_n').focus(); return toast('Écrivez votre nom'); }
  if (!ownData()) try { localStorage.setItem(MY_KEY, n); } catch { /* mémoire refusée : le nom sera redemandé */ }
  const link = `${pubUrl()}#r=${b64u(JSON.stringify([1, RE.id, uid(), n, RE.r, RE.v, c]))}`;
  const msg = [`*${RE.id ? RE.t : $x('Nouvelle de la famille')}*`, `${n}${RE.r >= 0 ? ' ' + EMO[RE.r] : ''}${RE.v >= 0 ? ` : *${$x(RE.q[RE.v])}*` : ''}`, c, '', $x('Lien pour la personne qui gère l\'application :'), link].filter((x, i) => x || i === 3).join('\n'), tel = RE.tel; sheetDirty = false;
  if (copy) await pubCopy(msg, 'Réponse copiée : collez-la dans WhatsApp ou Messenger');
  else if (tel) window.open(`https://wa.me/${tel}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  else if (navigator.share) { try { await navigator.share({ text: msg }); } catch (e) { if (e.name === 'AbortError') return; await pubCopy(msg, 'Réponse copiée : collez-la dans WhatsApp ou Messenger'); } }
  else window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  RE = null; sheet('Merci !', $t`<p>Votre réponse est prête dans le message : il reste à l'envoyer.</p><p class="small muted" style="margin-top:8px">La personne qui gère l'application l'ajoutera ensuite.</p>`, $t`<button class="btn sec" style="margin-right:auto" onclick="openReact({id:'',t:'',q:[],tel:'${tel}'})">${ic('edit')} Partager une nouvelle</button><button class="btn pri" onclick="closeModal()">Terminé</button>`);
}

/* ---------- Réponses reçues : rien n'est publié sans l'accord de la personne qui gère ---------- */
function repOpen(s) {
  try {
    const a = JSON.parse(un64u(s)), int = x => Number.isInteger(x) ? x : -1; if (!Array.isArray(a) || a[0] !== 1 || !/^[a-z0-9]{4,16}$/.test(a[2])) return null;
    const r = { post: /^[\w-]{1,24}$/.test(a[1]) ? a[1] : '', rid: a[2], n: txt(a[3], 60), r: EMO[a[4]] ? int(a[4]) : -1, v: int(a[5]), c: txt(a[6], 1000) }; return r.n && (r.r >= 0 || r.v >= 0 || r.c) && (r.post || r.c) ? r : null;
  } catch { return null; }
}
let RL = []; // réponses à relire
function repState(r) { // new : à relire ; done : déjà publiée ; lost : publication inconnue ici ; none : rien à publier
  if (!r.post) return S.posts.some(p => p.id === 'r' + r.rid) ? 'done' : 'new'; const p = postById(r.post); if (!p) return 'lost'; const w = repWho(r), has = (k, t) => S.echos.some(e => e.id === echoId(k, p.id, w.key) && e.t === t);
  const vo = postQ(p)[r.v] ? r.v : -1, c = p.noc ? '' : r.c; if (r.r < 0 && vo < 0 && !c) return 'none'; // plus rien à publier : choix retiré, commentaires fermés
  return (r.r < 0 || has('r', r.r)) && (vo < 0 || has('v', vo)) && (!c || S.echos.some(e => e.id === `c.${p.id}.${r.rid}`)) ? 'done' : 'new';
}
const repWho = r => { const m = r.mid === undefined ? findMember(r.n) : mById(r.mid); return m ? asMember(m) : { n: r.n, mid: '', key: nameKey(r.n) }; };
function openReplies(add) {
  if (add) { const have = new Set(RL.map(r => r.rid)); RL.push(...add.filter(r => !have.has(r.rid))); }
  sheet('Réponses reçues', $t`<div class="field" style="margin-bottom:10px"><label for="rp_t">Collez ici les messages reçus</label><textarea class="input" id="rp_t" rows="3" placeholder="Dans WhatsApp : appui long sur un message, choisissez les autres, puis « Copier »"></textarea></div>
    <div class="actions-row" style="margin-bottom:6px"><button class="btn sec" onclick="repPaste()">${ic('copy')} Coller</button><button class="btn pri" onclick="repRead()">${ic('check')} Lire les réponses</button></div><div id="rp_l"></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Fermer</button><button class="btn pri" id="rp_all" onclick="repAll()"></button>`, 'stick');
  repDraw();
}
async function repPaste() { try { const t = await navigator.clipboard.readText(); $('#rp_t').value = t; repRead(); } catch { $('#rp_t').focus(); toast('Appuyez longuement dans la case, puis « Coller »'); } }
function repRead() {
  const t = v('rp_t') || '', L = [...t.matchAll(/#r=([\w-]{8,8000})/g)].map(m => repOpen(m[1])).filter(Boolean), have = new Set(RL.map(r => r.rid)), add = L.filter(r => !have.has(r.rid) && have.add(r.rid)); sheetDirty = false;
  if (!L.length) return toast(t.trim() ? 'Aucune réponse trouvée : copiez le message en entier, avec son lien' : 'Collez d\'abord les messages'); RL.push(...add); $('#rp_t').value = ''; repDraw(); toast($t`Réponses lues : ${L.length}`);
}
function repDraw() {
  const box = $('#rp_l'); if (!box) return; const n = RL.filter(r => repState(r) === 'new').length, all = $('#rp_all'); all.hidden = n < 2; all.textContent = $t`Tout publier (${n})`;
  box.innerHTML = RL.length ? $t`<p class="small muted" style="margin:10px 0">Vérifiez que chaque message vient bien de la personne : n'importe qui peut écrire un nom.</p>` + RL.map((r, i) => {
    const p = r.post && postById(r.post), st = repState(r), w = repWho(r), q = p && postQ(p)[r.v];
    return $t`<div class="rep ${st}"><div class="rep-h"><b>${given(r.n)}</b><small>${p ? esc(postName(p)) : r.post ? 'Publication inconnue sur cet appareil' : 'Propose une nouvelle'}</small></div>
      <p>${r.r >= 0 ? EMO[r.r] + ' ' : ''}${q ? $t`<b>${esc($x(q))}</b>` : ''}</p>${r.c ? $t`<div class="po-ct">${postText(r.c)}</div>` : ''}
      ${st === 'new' ? $t`<select class="select" onchange="repIs(${i},this.value)" aria-label="Qui est-ce ?"><option value="">Personne hors de la liste</option>${memberOptions(w.mid, S.members.filter(m => !deceased(m)))}</select><div class="actions-row"><button class="btn sec sm" onclick="repDrop(${i})">Refuser</button><button class="btn pri sm" onclick="repTake(${i})">${ic('check')} Publier</button></div>`
        : $t`<div class="actions-row"><span class="pill ${st === 'done' ? 'ok' : 'wa'}">${st === 'done' ? 'Publiée' : st === 'none' ? 'Rien à publier : la publication a changé' : 'Ouvrez l\'application qui contient cette publication'}</span><button class="btn ghost sm" onclick="repDrop(${i})">Retirer de la liste</button></div>`}</div>`; }).join('') : $t`<p class="small muted" style="margin-top:12px">Une réponse arrive dans un message WhatsApp qui se termine par un lien. Touchez ce lien, ou copiez un ou plusieurs messages et collez-les ici.</p>`;
}
function repIs(i, id) { RL[i].mid = id; sheetDirty = false; repDraw(); }
function repDrop(i) { RL.splice(i, 1); repDraw(); }
function repPut(r) {
  const p = r.post && postById(r.post), w = repWho(r), at = new Date().toISOString(), by = (curUser() || {}).id;
  if (!r.post) { S.posts.push({ id: 'r' + r.rid, at, by, un: w.n, kind: 'news', title: inFr(() => `Nouvelle de ${w.n}`), text: r.c, date: today(), see: 'famille' }); return; }
  if (!p) return; if (r.r >= 0) echoSet(p, 'r', w, r.r); if (r.v >= 0 && postQ(p)[r.v]) echoSet(p, 'v', w, r.v);
  const id = `c.${p.id}.${r.rid}`; if (r.c && !p.noc && !S.echos.some(e => e.id === id)) S.echos.push({ id, post: p.id, k: 'c', t: r.c, n: w.n, mid: w.mid || undefined, by, at });
}
function repDone(L) { L.forEach(repPut); save(); render(); repDraw(); toast(L.length > 1 ? $t`${L.length} réponses publiées` : 'Réponse publiée'); }
function repTake(i) { repDone([RL[i]]); }
function repAll() { repDone(RL.filter(r => repState(r) === 'new')); }
// Réponse ouverte sur un appareil qui n'a pas les données (ou sans le droit de publier)
function repInfo(r) {
  sheet($t`Réponse de ${given(r.n)}`, $t`<p>${r.r >= 0 ? EMO[r.r] : ''}</p>${r.c ? $t`<div class="po-ct">${postText(r.c)}</div>` : ''}<div class="alert wa">Cette réponse s'ajoute dans l'application de la personne qui gère l'association. Si c'est vous : copiez le message, ouvrez l'application, puis Actualités → « Réponses reçues » → « Coller ».</div>`, $t`<button class="btn pri" onclick="closeModal()">Compris</button>`);
}

/* ---------- Lien ouvert depuis un message : #v= pour réagir, #r= pour une réponse reçue, #p= pour un paiement déclaré ; ou raccourci de l'icône (#payer…) ---------- */
let LINK = null;
function linkRead() {
  const m = /^#(v|r|p)=([\w-]{8,8000})/.exec(location.hash) || /^#(payer|depense|message|nouvelle|partage)$/.exec(location.hash); if (!m) return false; const k = m[2] ? m[1] : 'q', o = k === 'q' ? m[1] : { v: inviteOpen, r: repOpen, p: declOpen }[k](m[2]);
  LINK = o ? { k, o } : null; if (!o) setTimeout(() => toast('Ce lien est incomplet : demandez qu\'on vous le renvoie'), 500);
  if (o && k !== 'v' && hasUsers() && !curUser()) setEntry('membres'); // la personne qui gère : code PIN d'abord
  if (!Pages[page]) page = 'dashboard'; history.replaceState(history.state, '', '#' + page); return true;
}
function linkGo() {
  if (!LINK || modalOpen() || (isLocked() && (LINK.k !== 'v' || page !== 'bienvenue'))) return; viewerOff(); const { k, o } = LINK, // sans code PIN, on peut répondre à une nouvelle : rien de l'appareil n'est montré
    mine = ownData() && !atDoor() && (!hasUsers() || !!curUser()); LINK = null;
  if (k === 'q') return mine ? QUICK[o]() : o === 'partage' && shareIn(false); if (k === 'p') return mine && can('money') ? declGo(o) : declInfo(o);
  if (k === 'r') { if (!mine || !can('activities')) return repInfo(o); if (page !== 'actualites') go('actualites'); return openReplies([o]); }
  const p = mine && postById(o.id); if (!p || !postSees(p)) return openReact(o); if (page !== 'actualites') go('actualites'); showPost(p.id);
}

/* ---------- Lire un discours en grand : gros texte, défilement, écran toujours allumé ---------- */
const RD_KEY = 'asso-famille-lecture'; let RD = null;
function readBig(id) {
  const p = postById(id); if (!p) return; let o; try { o = JSON.parse(localStorage.getItem(RD_KEY)) || {}; } catch { o = {}; }
  viewer('read', $t`<div class="vw-h"><b>${esc(p.title)}</b><button class="rd-s" onclick="rdSet(-2)" aria-label="Texte plus petit">A−</button><button class="rd-s" onclick="rdSet(2)" aria-label="Texte plus grand">A+</button><button class="icon-btn" onclick="rdSet(0)" title="Fond clair ou sombre" aria-label="Fond clair ou sombre">${ic('sun')}</button><button class="icon-btn" id="rd_p" data-first onclick="rdRun()" title="Faire défiler" aria-label="Faire défiler">${ic('play')}</button><button class="icon-btn" onclick="viewerOff()" aria-label="Fermer">${ic('x')}</button></div>
    <div class="rd-b" id="rd_b"><div>${p.speaker || p.occ ? $t`<p class="rd-w">${esc([p.speaker, p.occ].filter(Boolean).map($x).join(' · '))}</p>` : ''}${postText(inDemo(p.text))}</div></div>`, () => { cancelAnimationFrame(RD.t); if (RD.lock) RD.lock.release().catch(() => {}); RD = null; });
  RD = { size: Math.min(60, Math.max(18, o.size || 26)), dark: !!o.dark, run: false, t: 0, lock: null }; rdSet(null); rdWake();
}
function rdSet(d) { if (!RD) return; if (d) RD.size = Math.min(60, Math.max(18, RD.size + d)); if (d === 0) RD.dark = !RD.dark; const b = $('#rd_b'); b.style.fontSize = RD.size + 'px'; $('#viewer').classList.toggle('dark', RD.dark); if (d !== null) localStorage.setItem(RD_KEY, JSON.stringify({ size: RD.size, dark: RD.dark })); }
function rdRun() {
  if (!RD) return; const b = $('#rd_b'); RD.run = !RD.run; $('#rd_p').innerHTML = ic(RD.run ? 'pause' : 'play'); let y = b.scrollTop, was = performance.now();
  const step = now => { if (!RD || !RD.run) return; if (Math.abs(b.scrollTop - y) > 3) y = b.scrollTop; y += (now - was) / 1000 * RD.size * .5; was = now; b.scrollTop = y; if (b.scrollTop + b.clientHeight >= b.scrollHeight - 1) return rdRun(); RD.t = requestAnimationFrame(step); }; // environ une ligne toutes les trois secondes
  if (RD.run) RD.t = requestAnimationFrame(step);
}
async function rdWake() { try { const l = await navigator.wakeLock.request('screen'); if (RD) RD.lock = l; else l.release(); } catch { /* appareil sans cette fonction */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && RD) rdWake(); });

/* ---------- Imprimer une publication, ou le journal de la famille pour ceux qui n'ont pas de téléphone ---------- */
function postPaper(p) {
  const e = postEv(p), T = tally(p), Q = postQ(p);
  return $t`<div class="pp"><p class="pp-k">${postKind(p)} · ${fdateL(p.date)}</p><h3>${esc(postName(p))}</h3>${p.speaker || p.occ ? $t`<p><b>${esc([p.speaker, p.occ].filter(Boolean).map($x).join(' · '))}</b></p>` : ''}${e && p.kind === 'event' ? $t`<p><b>${evDate(e)}${evWhere(e) ? ' · ' + esc(evWhere(e)) : ''}</b></p>` : ''}${postText(inDemo(p.text || ''))}
    ${(p.ph || []).length ? `<div class="pp-g n${Math.min(3, p.ph.length)}">${p.ph.map(x => `<span>${phImg(x, true)}</span>`).join('')}</div>` : ''}${p.url ? `<p>${esc(p.url)}</p>` : ''}
    ${Q.length && T.n ? $t`<p>${Q.map((q, i) => `${esc($x(q))} : <b>${T.v[i].length}</b>`).join(' · ')}</p>` : ''}${T.c.length ? $t`<div class="pp-c">${T.c.map(c => `<p><b>${esc(echoName(c))} :</b> ${esc(inDemo(c.t))}</p>`).join('')}</div>` : ''}</div>`;
}
async function printPosts(id, list, sub) {
  const L = list || [postById(id)].filter(Boolean); if (!L.length) return; toast('Préparation de l\'impression…');
  $('#print').innerHTML = $t`<div class="paper"><div class="doc">${docHead(list ? 'Journal de la famille' : postKind(L[0]), sub || '')}${L.map(postPaper).join('')}</div></div>`;
  await Promise.race([mFill($('#print')), new Promise(r => setTimeout(r, 8000))]); setTimeout(() => window.print(), 60);
}
function openJournal() {
  const L = [...new Set(postList().filter(p => p.see !== 'bureau').map(p => ymOf(p.date)))].slice(0, 24); if (!L.length) return toast('Aucune publication à imprimer');
  sheet('Journal de la famille', $t`<p class="muted" style="margin:-4px 0 12px">Les publications d'un mois, avec leurs photos et leurs commentaires, à imprimer ou à enregistrer en PDF. Utile pour ceux qui n'ont pas de téléphone.</p><div class="field"><label for="j_m">Mois</label><select class="select" id="j_m">${L.map(m => opt(m, cap(ymLabel(m, true)))).join('')}</select></div>`,
    $t`<button class="btn sec" onclick="closeModal()">Annuler</button><button class="btn pri" onclick="printJournal()">${ic('print')} Imprimer ou PDF</button>`);
}
function printJournal() { const m = v('j_m'); printPosts('', postList().filter(p => p.see !== 'bureau' && ymOf(p.date) === m).sort((a, b) => cmp(a.date, b.date)), cap(ymLabel(m, true))); closeModal(); }

/* ---------- La page, l'accueil et le rappel des nouveautés ---------- */
const SEEN_KEY = 'asso-famille-vu';
const newPosts = () => { const t = localStorage.getItem(SEEN_KEY), u = (curUser() || {}).id; return t ? S.posts.filter(p => postSees(p) && (p.at || '') > t && (!u || p.by !== u)).length : 0; };
Pages.actualites = () => {
  const F = window.af || (window.af = { k: '', lim: 8 }), all = postList(), L = all.filter(p => !F.k || p.kind === F.k), kinds = Object.keys(POSTS).filter(k => all.some(p => p.kind === k)), t = today(), up = S.events.filter(e => e.date >= t).sort((a, b) => cmp(a.date, b.date)).slice(0, 4), B = bdays(21), wait = RL.filter(r => repState(r) === 'new').length;
  localStorage.setItem(SEEN_KEY, new Date().toISOString()); afterHooks.push(() => mFill($('#main')));
  const acts = $t`<button class="btn sec" onclick="openReplies()">${ic('msg')} Réponses reçues${wait ? ` (${wait})` : ''}</button><button class="btn sec" onclick="openJournal()">${ic('print')} Imprimer</button>`;
  return head('Actualités', 'Nouvelles, événements, discours et moments de la famille', acts) + $t`<div class="actions-row mob">${acts}</div>
  <div class="grid g21 actu"><div class="actu-side">
      <div class="card"><div class="card-h"><h3>À venir</h3><button class="btn ghost sm" onclick="go('agenda')">Agenda</button></div>${up.map(e => $t`<div class="ev" onclick="showEvent('${e.id}')">${evDay(toDate(e.date))}<div><b>${esc($x(e.title))}</b><small>${esc([ago2(e.date), evWhere(e)].filter(Boolean).join(' · '))}</small></div></div>`).join('') || $t`<p class="small muted">Aucun rendez-vous prévu.</p>`}</div>
      ${B.length ? $t`<div class="card"><div class="card-h"><h3>Anniversaires</h3></div>${B.map(bdItem).join('')}</div>` : ''}</div>
    <div class="feed">${can('activities') ? $t`<div class="card po-new"><button type="button" class="po-ask" onclick="openPost()">${ic('edit')}<span>Quoi de neuf dans la famille ?</span></button><div class="chips">${Object.entries(POSTS).map(([k, x]) => $t`<button type="button" onclick="openPost('','${k}')">${ic(x[1])} ${x[0]}</button>`).join('')}</div></div>` : ''}
      ${kinds.length > 1 ? $t`<div class="chips po-flt"><button class="${F.k ? '' : 'on'}" onclick="window.af={k:'',lim:8};render()">Tout</button>${kinds.map(k => $t`<button class="${F.k === k ? 'on' : ''}" onclick="window.af={k:'${k}',lim:8};render()">${POSTS[k][0]}</button>`).join('')}</div>` : ''}
      ${L.slice(0, F.lim).map(postCard).join('') || $t`<div class="card"><div class="empty">Rien pour le moment. Partagez une première nouvelle : une naissance, une fête, un souvenir…</div></div>`}
      ${L.length > F.lim ? $t`<button class="btn sec block" onclick="window.af.lim+=10;render()">Afficher plus (${L.length - F.lim} restantes)</button>` : ''}</div></div>`;
};
const ago2 = d => { const n = dayDiff(today(), d); return n === 0 ? $x('Aujourd\'hui') : n === 1 ? $x('Demain') : $t`Dans ${n} jours`; };
function newsCard() {
  const L = postList().slice(0, 3), add = can('activities'); if (!L.length && !add) return '';
  return $t`<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Dernières nouvelles</h3><button class="btn ghost sm" onclick="go('actualites')">Tout voir</button></div>
    ${L.map(p => { const T = tally(p), r = [...T.r.values()].reduce((s, x) => s + x.length, 0); return $t`<div class="ev" onclick="showPost('${p.id}')"><span class="po-i">${ic((POSTS[p.kind] || POSTS.news)[1])}</span><div><b>${esc(postName(p))}</b><small>${[ago(p.date), r ? `❤️ ${r}` : '', T.c.length ? nCom(T.c.length) : '', T.n ? nRep(T.n) : ''].filter(Boolean).join(' · ')}</small></div></div>`; }).join('') || $t`<p class="small muted">Partagez une première nouvelle avec la famille : une naissance, une fête, un souvenir…</p>`}${add ? $t`<button class="btn sec sm block" style="margin-top:10px" onclick="openPost()">${ic('edit')} Quoi de neuf dans la famille ?</button>` : ''}</div>`;
}
// Dans la fiche d'un rendez-vous : l'annoncer, voir qui vient, puis partager les moments
const evPost = id => S.posts.find(p => p.kind === 'event' && p.ev === id);
function evNews(e, step) {
  const p = evPost(e.id), T = p && tally(p), M = S.posts.filter(x => x.ev === e.id && x.kind !== 'event' && postSees(x)), past = e.date <= today();
  return (past && !p ? '' : step(!!p, 'Annoncer dans les actualités', T && T.n ? $t`${T.v[0].length} viennent · ${T.v[1].length} peut-être · ${T.v[2].length} ne peuvent pas` : 'Chacun répond « Je viens » ou « Je ne peux pas »', p ? `showPost('${p.id}')` : `openPost('','event',{ev:'${e.id}',title:evById('${e.id}').title,see:'${e.only ? 'bureau' : 'famille'}'})`, p ? 'Voir' : 'Annoncer'))
    + (past ? step(M.length > 0, 'Partager les moments', M.length ? nPub(M.length) : 'Photos, vidéo ou discours de ce jour', M.length ? `showPost('${M[0].id}')` : `openPost('','moment',{ev:'${e.id}',title:evById('${e.id}').title,date:'${e.date}'})`, M.length ? 'Voir' : 'Partager') : '');
}
// L'appel d'une réunion : ceux qui ont répondu « Je ne peux pas » sont proposés comme excusés
const evNo = id => { const p = evPost(id); return new Set(p ? tally(p).v[2].map(e => e.mid).filter(Boolean) : []); };

/* ---------- Ce qui peut sortir : page publique (« Tout le monde ») et page de la famille (code) ---------- */
function pubPosts(fam) {
  return S.posts.filter(p => p.see === 'tous' || fam && p.see === 'famille').sort(postSort).slice(0, 15).map(p => {
    const T = tally(p), e = postEv(p), show = e && p.kind === 'event' && (fam || !e.prive);
    return { i: p.id, k: p.kind, o: p.tone || '', t: postName(p), x: (p.text || '').slice(0, 8000), d: p.date, sp: p.speaker || '', oc: p.occ || '', u: safeUrl(p.url), e: show ? { d: e.date, h: [e.time, e.place].filter(Boolean).join(' · ') } : null,
      ph: (p.ph || []).slice(0, fam ? 4 : 2).map(x => x.art ? { art: x.art } : { id: x.id, w: x.w, h: x.h }), q: postQ(p), v: T.v.map(x => x.length), r: [...T.r].map(([i, x]) => [i, x.length]), nc: p.noc ? 1 : 0, un: p.until || (show ? e.date : ''), c: fam ? T.c.slice(-20).map(c => ({ n: echoName(c), t: c.t })) : [] }; // sans le code : ni nom, ni commentaire
  });
}
function postsClean(L) {
  const n = x => Number.isInteger(x) && x >= 0 ? Math.min(x, 1e5) : 0, arr = (x, m) => (Array.isArray(x) ? x : []).slice(0, m), JPG = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;
  return arr(L, 20).filter(o => o && typeof o === 'object' && typeof o.i === 'string' && /^[\w-]{1,24}$/.test(o.i) && txt(o.t, 140)).map(o => ({ i: o.i, k: POSTS[o.k] ? o.k : 'news', o: TONES[o.o] ? o.o : '', t: txt(o.t, 140), x: typeof o.x === 'string' ? o.x.slice(0, 8000) : '', d: isDay(o.d), sp: txt(o.sp, 80), oc: txt(o.oc, 80), u: safeUrl(o.u), e: o.e && isDay(o.e.d) ? { d: o.e.d, h: txt(o.e.h, 160) } : null,
    ph: arr(o.ph, 4).map(x => x && ([1, 2, 3].includes(x.art) ? { art: x.art } : typeof x.d === 'string' && x.d.length < 160000 && JPG.test(x.d) ? { d: x.d, w: n(x.w), h: n(x.h) } : typeof x.id === 'string' && /^[\w-]{4,24}$/.test(x.id) ? { id: x.id, w: n(x.w), h: n(x.h) } : null)).filter(Boolean),
    q: arr(o.q, 8).map(x => txt(x, 60)), v: arr(o.v, 8).map(n), r: arr(o.r, 6).filter(x => Array.isArray(x) && EMO[x[0]]).map(x => [x[0], n(x[1])]), nc: o.nc ? 1 : 0, un: isDay(o.un), c: arr(o.c, 20).filter(c => c && txt(c.t, 1000)).map(c => ({ n: txt(c.n, 60), t: txt(c.t, 1000) })) }));
}
// En ligne, une petite image voyage dans le fichier (environ 20 Ko) : une par publication, huit au plus, pour ménager les forfaits
async function pubPix(L) {
  let left = 8; for (const p of L || []) { const keep = []; for (const x of p.ph.slice(0, 1)) { if (x.art) { keep.push(x); continue; } const m = left > 0 && await mRead(x.id), t = m && await mTiny(m.s || m.b); if (t) { left--; keep.push({ d: 'data:image/jpeg;base64,' + await blob64(t), w: x.w, h: x.h }); } } p.ph = keep; } return L;
}
const wAt = i => (PUBS.d.posts || [])[i];
function wOpen(i) { const p = wAt(i); if (!p) return; sheet(esc(p.t), $t`<div class="post k-${p.k} ${p.o === 'deuil' ? 'deuil' : ''}">${wBody(p, i, true)}</div>${p.c.length ? $t`<h4 style="margin:16px 0 8px">Commentaires</h4>${p.c.map(c => $t`<div class="po-c"><span class="av">${esc(initials(c.n || '?'))}</span><div><b>${given(c.n)}</b><div class="po-ct">${postText(hereX(c.t))}</div></div></div>`).join('')}` : ''}`, PUBS.from === 'ici' ? '' : $t`<button class="btn pri" onclick="wReact(${i})">${ic('talk')} Répondre</button>`, 'wide'); mFill($('#sheet')); }
function wPhotos(i, j) { const p = wAt(i); if (p) viewPhotos(p.ph, j, p.t); }
function wPlay(i) { const p = wAt(i); if (p) playMedia({ title: p.t, url: p.u }); }
function wReact(i) { const p = i < 0 ? { i: '', t: '', q: [], o: '', un: '', nc: 0 } : wAt(i); if (p) openReact({ id: p.i, t: p.t, q: p.q, deuil: p.o === 'deuil', tel: waNumber(PUBS.d.tel), end: p.un, noc: !!p.nc }); }
function wBody(p, i, all) {
  const long = !all && (p.x.length > 320 || p.x.split('\n').length > 7), N = p.v.reduce((s, x) => s + x, 0);
  return $t`${p.sp || p.oc ? $t`<p class="po-sp">${ic('mic')}<span>${esc([p.sp, p.oc].filter(Boolean).map($x).join(' · '))}</span></p>` : ''}${p.e ? $t`<div class="po-ev">${evDay(toDate(p.e.d))}<span><b>${cap(dloc(toDate(p.e.d), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</b><small>${esc(p.e.h.split(' · ').map($x).join(' · '))}</small></span></div>` : ''}
    ${p.x ? $t`<div class="po-x ${long ? 'cut' : ''}">${postText(hereX(p.x))}</div>` : ''}${long ? $t`<button type="button" class="link" onclick="wOpen(${i})">Lire la suite</button>` : ''}${phGrid(p.ph, j => `wPhotos(${i},${j})`)}${vidCard({ url: p.u }, `wPlay(${i})`)}
    ${p.q.length ? $t`<div class="po-q">${p.q.map((q, j) => $t`<div><i style="width:${N ? p.v[j] / N * 100 : 0}%"></i><span>${esc($x(q))}</span><b>${p.v[j] || 0}</b></div>`).join('')}</div>` : ''}${p.r.length ? $t`<div class="po-r">${p.r.map(([e, n]) => `<span>${EMO[e]} <b>${n}</b></span>`).join('')}</div>` : ''}`;
}
function wNews(d, c) {
  const L = d.posts || [], lim = window.wn || 4, far = c.from !== 'ici';
  return L.length ? $t`<div class="w-news">${L.slice(0, lim).map((p, i) => $t`<article class="w-post post k-${p.k} ${p.o === 'deuil' ? 'deuil' : ''}"><p class="w-pk">${ic((POSTS[p.k] || POSTS.news)[1])} ${p.k === 'news' && p.o && p.o !== 'info' ? TONES[p.o] : POSTS[p.k][0]} · ${ago(p.d || today())}</p><button type="button" class="po-t" onclick="wOpen(${i})">${esc($x(p.t))}</button>${wBody(p, i)}
      <div class="po-a">${p.c.length ? $t`<button type="button" onclick="wOpen(${i})">${ic('talk')}<span>${nCom(p.c.length)}</span></button>` : ''}${far ? $t`<button type="button" onclick="wReact(${i})">${ic('heart')}<span>Répondre</span></button>` : ''}</div></article>`).join('')}</div>${L.length > lim ? $t`<button class="btn sec w-more" onclick="window.wn=${lim + 6};render()">Afficher plus (${L.length - lim} restantes)</button>` : ''}` : $t`<p class="w-none">Aucune nouvelle pour le moment.</p>`;
}
