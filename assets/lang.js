/* ===== Langues : malgache (au départ) ou français, au choix de chaque utilisateur, sur son appareil =====
   Les textes du code sont en français ; mg.js donne leur traduction malgache. Un texte absent de mg.js s'affiche en français.
   Les données (catégories, modes de paiement, libellés automatiques, journal) sont toujours enregistrées en français :
   seul l'affichage est traduit. Deux appareils peuvent donc utiliser des langues différentes avec les mêmes données. */
'use strict';
const LANG_KEY = 'asso-famille-langue', LANGS = { mg: 'Malagasy', fr: 'Français' };
let LANG = (() => { try { return LANGS[localStorage.getItem(LANG_KEY)] ? localStorage.getItem(LANG_KEY) : 'mg'; } catch { return 'mg'; } })();
const isMg = () => LANG === 'mg';

/* ---------- Dictionnaire (MG, MG_STORED, MG_FREE, MG_LOG et MG_DEMO viennent de mg.js, chargé juste avant) ---------- */
const $D = new Map(Object.entries(MG)), $BACK = new Map(), $memo = new Map(), $tpl = new Map();
for (const [fr, mg] of $D) if (!$BACK.has(mg)) $BACK.set(mg, fr);
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], MOIS_FRC = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MOIS_MG = ['Janoary', 'Febroary', 'Martsa', 'Aprily', 'Mey', 'Jona', 'Jolay', 'Aogositra', 'Septambra', 'Oktobra', 'Novambra', 'Desambra'], MOIS_MGC = ['Jan', 'Feb', 'Mar', 'Apr', 'Mey', 'Jon', 'Jol', 'Aog', 'Sep', 'Okt', 'Nov', 'Des'];
// Textes enregistrés dans les données (« Cotisation janvier 2026 »…) : reconnus grâce à leur modèle, du plus précis au plus général
const $lit = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $MON = [...new Set([...MOIS_FR, ...MOIS_FRC])].map($lit).join('|');
const $pats = (o, group) => Object.entries(o).filter(([k]) => /\{\d+\}/.test(k)).map(([k, mg]) => ({ re: new RegExp('^' + k.split(/\{\d+\}/).map($lit).join(group) + '$'), mg, w: k.replace(/\{\d+\}/g, '').length })).sort((a, b) => b.w - a.w);
const $FREE = '([\\s\\S]+?)', $PAT = [...$pats(MG_STORED, `((?:(?:${$MON}) )?\\d{4}|\\d+)`), ...$pats(MG_FREE, $FREE)], $PLOG = $pats(MG_LOG, $FREE), $DEMO = new Map(Object.entries(MG_DEMO)), $PDEMO = $pats(MG_DEMO, $FREE);
const $match = (list, v, f) => { for (const p of list) { const m = p.re.exec(v); if (m) return p.mg.replace(/\{(\d+)\}/g, (_, n) => f(m[+n + 1])); } };

// Noms de personnes, de foyers et de l'association : jamais traduits, même s'ils ressemblent à un mot du dictionnaire
let $names = null;
function $isName(v) {
  if (!$names) { $names = new Set(); if (typeof S === 'object' && S && S.settings) { [S.settings.name, S.settings.fullName, S.settings.president, S.settings.tresorier].forEach(x => $names.add(x)); (S.members || []).forEach(m => { $names.add(m.name); $names.add(m.nick); $names.add(m.foyer); }); (S.users || []).forEach(u => $names.add(u.name)); (S.debts || []).forEach(d => $names.add(d.who)); (S.posts || []).forEach(p => { $names.add(p.un); $names.add(p.speaker); }); (S.echos || []).forEach(e => $names.add(e.n)); (S.settings.signers || []).forEach(x => $names.add(x.name)); } }
  return $names.has(v);
}
// Nom reçu d'un autre téléphone (réponse, page en ligne) : protégé et jamais traduit, même s'il ressemble à un nom de l'exemple
const $given = new Set(), given = n => { if (n && !$given.has(n)) { $given.add(n); $memo.clear(); } return esc(n); };
function langReset() { $names = null; $memo.clear(); } // à chaque enregistrement : un nom a pu changer

const $unesc = s => s.replace(/&(amp|lt|gt|quot|#39);/g, (_, c) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[c]));
const $renum = (s, d) => s.replace(/\{(\d+)\}/g, (_, n) => `{${+n + d}}`);
// Cherche un modèle ; sinon le même texte sans l'icône ou la valeur placée au début ou à la fin
function $get(k) {
  let r = $D.get(k), m; if (r !== undefined) return r;
  if ((m = /^\{0\}(\s*)([\s\S]+)$/.exec(k)) && (r = $get($renum(m[2], -1))) !== undefined) return '{0}' + m[1] + $renum(r, 1);
  if ((m = /^([\s\S]*[^\s])(\s*)\{(\d+)\}$/.exec(k)) && !m[1].includes(`{${m[3]}}`) && (r = $D.get(m[1])) !== undefined) return r + m[2] + `{${m[3]}}`;
  return undefined;
}
// « janvier 2026 » → « Janoary 2026 » (le texte entier est un mois)
function $month(s) {
  const m = /^([A-Za-zéûÉ]+\.?) (\d{4})$/.exec(s); if (!m) return s;
  const l = m[1].toLowerCase(), i = MOIS_FR.indexOf(l), j = MOIS_FRC.indexOf(l);
  return i >= 0 && l.length > 4 ? `${MOIS_MG[i]} ${m[2]}` : j >= 0 ? `${MOIS_MGC[j]} ${m[2]}` : i >= 0 ? `${MOIS_MG[i]} ${m[2]}` : s;
}
function $find(v) {
  if (/&(amp|lt|gt|quot|#39);/.test(v)) { const u = $unesc(v), t = $find(u); return t === u ? v : esc(t); }
  if ($given.has(v)) return v;
  let r; const demo = typeof S === 'object' && S && S.settings && S.settings.demo;
  if (demo && (r = $DEMO.get(v) || $match($PDEMO, v, $x)) !== undefined) return r;
  if ($isName(v)) return v;
  if ((r = $D.get(v)) !== undefined) return r;
  const t = v.trim(); if (t !== v) return t ? v.replace(t, () => $x(t)) : v;
  if ((r = $match($PAT, v, $x)) !== undefined) return r;
  if (v.includes(' — ')) { const a = v.split(' — '), b = a.map($x); if (b.some((x, i) => x !== a[i])) return b.join(' — '); }
  return $month(v);
}
// Traduit un texte simple s'il est connu (sinon il est rendu tel quel : noms, montants, textes saisis…)
function $x(v) {
  if (LANG !== 'mg' || typeof v !== 'string' || v.length < 2 || v.length > 600 || v.includes('<')) return v;
  let r = $memo.get(v); if (r === undefined) { r = $find(v); if ($memo.size > 5000) $memo.clear(); $memo.set(v, r); }
  return r;
}
// Ligne du journal des actions : enregistrée en français, traduite morceau par morceau à l'affichage
function $log(v) {
  if (LANG !== 'mg' || typeof v !== 'string' || v.length < 2) return v;
  let r, m; if ($isName(v) || $D.has(v)) return $x(v);
  if ((r = $match($PLOG, v, $log)) !== undefined || (r = $match($PAT, v, $x)) !== undefined) return r;
  for (const sep of [' ; ', ' · ']) if (v.includes(sep)) return v.split(sep).map($log).join(sep);
  if ((m = /^([^:→]+?) : ([\s\S]+)$/.exec(v))) return `${$x(m[1])} : ${$log(m[2])}`;
  if (v.includes(' — ')) return v.split(' — ').map($log).join(' — ');
  if (v.includes(' → ')) return v.split(' → ').map($log).join(' → ');
  if (/^[^,]+ [−-]?\d[\d\s]*\sAr(, |$)/.test(v)) return v.split(', ').map(x => x.replace(/^(.+?)( [−-]?\d[\d\s]*\sAr)$/, (_, n, a) => $x(n) + a)).join(', ');
  if ((m = /^([\s\S]+) \(([^()]+)\)$/.exec(v))) return `${$log(m[1])} (${$log(m[2])})`;
  return $x(v);
}
// Chemin inverse : le texte français d'un libellé affiché en malgache (choix d'un bouton, libellé proposé…)
const $fr = s => { const p = typeof s === 'string' ? s.replace(/\u00a0/g, ' ') : s; return LANG === 'mg' && $BACK.has(p) ? $BACK.get(p) : p; };
// Fait un calcul en français, quelle que soit la langue affichée (textes à enregistrer dans les données)
function inFr(fn) { const l = LANG; LANG = 'fr'; try { return fn(); } finally { LANG = l; } }

/* ---------- $t`…` : gabarit traduit. Le texte entre deux balises est cherché dans le dictionnaire, avec {0}, {1}… à la place des valeurs ---------- */
const $INL = /^<(\/?)(b|i|em|strong|u)>$/, $INA = /^<(b|i|em|strong|u)\s/, $ATT = /(\s(?:placeholder|title|aria-label|data-l|alt)=")([^"]*)(")/g;
const $letters = s => /[A-Za-zÀ-ÿœŒ]/.test(s.replace(/\u0001\d+\u0001|<[^>]*>|&[a-z#0-9]+;/gi, ''));
let $keys = null; // outil de contrôle : liste des textes rencontrés
function $segment(txt, line) {
  let [, a, k, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(txt), w; const n = t => k.split(t).length - 1;
  for (;;) { // balises <b>, <i>… placées autour du texte : elles restent en dehors
    if ((w = /^<(b|i|em|strong|u)>([\s\S]*)<\/\1>$/.exec(k)) && n(`<${w[1]}>`) === 1) { a += `<${w[1]}>`; z = `</${w[1]}>` + z; k = w[2]; }
    else if ((w = /^(<\/(?:b|i|em|strong|u)>|<br>)([\s\S]*)$/.exec(k))) { a += w[1]; k = w[2]; }
    else if ((w = /^([\s\S]*)(<(?:b|i|em|strong|u)>|<br>)$/.exec(k))) { z = w[2] + z; k = w[1]; }
    else if ((w = /^<(b|i|em|strong|u)>([\s\S]*)$/.exec(k)) && !n(`</${w[1]}>`)) { a += `<${w[1]}>`; k = w[2]; }
    else if ((w = /^([\s\S]*)<\/(b|i|em|strong|u)>$/.exec(k)) && !n(`<${w[2]}>`)) { z = `</${w[2]}>` + z; k = w[1]; }
    else break;
    const s = /^(\s*)([\s\S]*?)(\s*)$/.exec(k); a += s[1]; z = s[3] + z; k = s[2];
  }
  if ($letters(k)) {
    const idx = [], key = k.replace(/\s+/g, ' ').replace(/\u0001(\d+)\u0001/g, (_, i) => `{${idx.push(i) - 1}}`);
    if ($keys) $keys.push([key, idx.map(Number)]);
    const r = LANG === 'mg' ? $get(key) : undefined;
    if (r !== undefined) k = r.replace(/\{(\d+)\}/g, (_, p) => `\u0001${idx[p]}\u0001`);
  }
  return a + k.replace(/\u0001/g, '\u0002') + z; // \u0002 : valeur affichée, à traduire si elle est connue
}
function $compile(st) {
  const src = st.reduce((s, q, i) => s + (i ? `\u0001${i - 1}\u0001` : '') + q, ''); let out = '', cur = '', last = 0;
  const flush = () => { if (cur) out += $segment(cur); cur = ''; };
  if (/<[a-z/!]/i.test(src)) {
    const stack = [];
    for (const m of src.matchAll(/<(?:"[^"]*"|'[^']*'|[^'">])*>/g)) {
      cur += src.slice(last, m.index); last = m.index + m[0].length;
      const tag = m[0], i = $INL.exec(tag); let hard = true;
      if (tag === '<br>') hard = false; else if (i) { if (i[1]) hard = stack.length ? stack.pop() : true; else { stack.push(false); hard = false; } } else if ($INA.test(tag)) stack.push(true);
      if (hard) { flush(); out += tag.replace($ATT, (_, a, v, z) => a + $segment(v) + z); } else cur += tag;
    }
    cur += src.slice(last); flush();
  } else out = src.split('\n').map(l => l ? $segment(l) : l).join('\n');
  // Morceaux : texte fixe, n (valeur affichée) ou -1 - n (valeur technique : lien, classe, action)
  return out.split(/([\u0001\u0002]\d+[\u0001\u0002])/).filter(Boolean).map(p => p[0] === '\u0002' ? +p.slice(1, -1) : p[0] === '\u0001' ? -1 - p.slice(1, -1) : p);
}
function $t(st, ...v) {
  if (LANG === 'fr') return st.reduce((s, q, i) => s + (i ? v[i - 1] : '') + q, '');
  let c = $tpl.get(st); if (!c) $tpl.set(st, c = $compile(st));
  let out = ''; for (const p of c) out += typeof p === 'string' ? p : p >= 0 ? $x(v[p]) : v[-1 - p];
  return out;
}

/* ---------- Dates et montants en malgache ---------- */
const JOURS_MG = ['Alahady', 'Alatsinainy', 'Talata', 'Alarobia', 'Alakamisy', 'Zoma', 'Sabotsy'];
function dloc(d, o) {
  if (LANG !== 'mg' || !['long', 'short', 'narrow'].some(x => o.month === x || o.weekday === x)) return d.toLocaleDateString('fr-FR', o);
  const m = o.month === 'narrow' ? MOIS_MG[d.getMonth()][0] : o.month === 'short' ? MOIS_MGC[d.getMonth()] : o.month === 'long' ? MOIS_MG[d.getMonth()] : o.month ? String(d.getMonth() + 1).padStart(2, '0') : '';
  return [o.weekday && JOURS_MG[d.getDay()], o.day && d.getDate(), m, o.year && d.getFullYear()].filter(Boolean).join(' ');
}
// Nombre en lettres : du plus petit au plus grand (« dimy arivo sy roa alina » pour 25 000)
function enLettresMg(n) {
  n = Math.round(Math.abs(n)); if (!n) return 'aotra';
  const U = ['', 'iray', 'roa', 'telo', 'efatra', 'dimy', 'enina', 'fito', 'valo', 'sivy'], D = ['', 'folo', 'roapolo', 'telopolo', 'efapolo', 'dimampolo', 'enimpolo', 'fitopolo', 'valopolo', 'sivifolo'];
  const C = ['', 'zato', 'roanjato', 'telonjato', 'efajato', 'dimanjato', 'eninjato', 'fitonjato', 'valonjato', 'sivinjato'], P = [[1e9, 'lavitrisa'], [1e6, 'tapitrisa'], [1e5, 'hetsy'], [1e4, 'alina'], [1e3, 'arivo']];
  const lt100 = x => { const t = Math.floor(x / 10), u = x % 10; return !t ? U[u] : !u ? D[t] : `${u === 1 ? 'iraika' : U[u]} ${t === 1 ? 'ambin\'ny folo' : 'amby ' + D[t]}`; };
  const lt1000 = x => { const c = Math.floor(x / 100), r = x % 100; return !c ? lt100(r) : !r ? C[c] : `${lt100(r)} ${c === 1 ? 'amby' : 'sy'} ${C[c]}`; };
  const out = []; let r = n;
  for (const [v, l] of P) { const q = Math.floor(r / v); r %= v; if (q) out.unshift(v === 1e3 && q === 1 ? 'arivo' : `${lt1000(q)} ${l}`); }
  if (r) out.unshift(lt1000(r));
  return out.join(' sy ');
}

/* ---------- Choix de la langue ---------- */
// Textes fixes de index.html, puis tout l'écran
function langPage() {
  document.documentElement.lang = LANG; document.title = $x('FIZASOJO — Gestion de l\'association familiale');
  document.querySelectorAll('[data-al]').forEach(e => e.setAttribute('aria-label', $x(e.dataset.al)));
  document.querySelectorAll('.side-lang').forEach(e => { e.innerHTML = langChoice() + `<button type="button" class="a-plus" onclick="setSize((SIZE+1)%3)" title="${$x('Taille du texte')}" aria-label="${$x('Taille du texte')}">A+</button>`; });
  document.querySelectorAll('.lang-other').forEach(e => { e.textContent = isMg() ? 'FR' : 'MG'; e.setAttribute('aria-label', isMg() ? 'Passer en français' : 'Hampiasa ny teny malagasy'); e.title = isMg() ? 'Français' : 'Malagasy'; });
}
function setLang(l) {
  l = LANGS[l] ? l : isMg() ? 'fr' : 'mg'; if (l === LANG) return;
  LANG = l; try { localStorage.setItem(LANG_KEY, l); } catch { /* mémoire du navigateur refusée : le choix dure jusqu'à la fermeture */ }
  $tpl.clear(); $memo.clear(); langPage(); closeModal(); render();
  toast(isMg() ? 'Teny malagasy no ampiasaina izao' : 'L\'application est maintenant en français');
}
/* ---------- Taille du texte : normal, grand ou très grand, au choix sur chaque appareil ---------- */
const SIZE_KEY = 'asso-famille-taille', SIZES = ['Normal', 'Grand', 'Très grand'];
let SIZE = 0; try { SIZE = Math.min(2, +localStorage.getItem(SIZE_KEY) || 0); } catch { /* mémoire refusée : taille normale */ }
const sizeShow = () => { document.documentElement.dataset.fs = SIZE; document.querySelectorAll('.size-seg button').forEach((b, i) => { b.classList.toggle('on', i === SIZE); b.setAttribute('aria-pressed', i === SIZE); }); };
function setSize(n) { SIZE = n; try { localStorage.setItem(SIZE_KEY, n); } catch { /* le choix dure jusqu'à la fermeture */ } sizeShow(); }
const sizeChoice = () => $t`<div class="seg size-seg" role="group" aria-label="Taille du texte">${SIZES.map((l, i) => $t`<button type="button" class="${i === SIZE ? 'on' : ''}" aria-pressed="${i === SIZE}" onclick="setSize(${i})"><b style="font-size:${[15, 20, 25][i]}px">A</b><small>${l}</small></button>`).join('')}</div>`;
sizeShow();
const langChoice = () => `<div class="seg lang-seg" role="group" aria-label="Fiteny / Langue">${Object.entries(LANGS).map(([k, l]) => `<button type="button" lang="${k}" class="${k === LANG ? 'on' : ''}" aria-pressed="${k === LANG}" onclick="setLang('${k}')">${l}</button>`).join('')}</div>`;
