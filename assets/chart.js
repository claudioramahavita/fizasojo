/* ===== Graphique en colonnes groupées (SVG mesuré), info-bulle et vue tableau ===== */
'use strict';
const SERIES = [{ name: 'Entrées', color: 'var(--s1)' }, { name: 'Sorties', color: 'var(--s2)' }];
function niceStep(max, n = 4) { const raw = max / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
function chartCard(id, title, sub, rows, series = SERIES) {
  const legend = $t`<div class="legend">${series.map(s => $t`<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>`;
  const table = $t`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mois</th>${series.map(s => $t`<th class="n">${s.name}</th>`).join('')}<th class="n">Solde du mois</th></tr></thead><tbody>
    ${rows.map(r => $t`<tr><td>${esc(r.full)}</td>${r.v.map(x => $t`<td class="n">${ar(x)}</td>`).join('')}<td class="n ${r.v[0] - r.v[1] < 0 ? 'bad' : ''}">${arS(r.v[0] - r.v[1])}</td></tr>`).join('')}</tbody></table></div>`;
  afterHooks.push(() => drawChart(id, rows, series));
  return $t`<div class="card"><div class="card-h"><div><h3>${title}</h3><div class="sub">${sub}</div></div>
    <div class="tabs" role="tablist"><button class="on" onclick="pickTab(this,'${id}',0)">Graphique</button><button onclick="pickTab(this,'${id}',1)">Tableau</button></div></div>
    <div id="${id}-v0">${legend}<div class="chart" id="${id}" style="margin-top:10px"></div></div><div id="${id}-v1" style="display:none">${table}</div></div>`;
}
function pickTab(b, id, k) { pickChip(b); $(`#${id}-v0`).style.display = k ? 'none' : ''; $(`#${id}-v1`).style.display = k ? '' : 'none'; if (!k) drawChart(id); }
const chartData = {};
function drawChart(id, rows, series) {
  const el = document.getElementById(id); if (!el) return;
  if (rows) chartData[id] = Object.assign(chartData[id] || {}, { rows, series }); ({ rows, series } = chartData[id]);
  const W = Math.max(280, el.clientWidth), H = chartData[id].h || 230, L = 52, R = 6, T = 10, B = 28, ph = H - T - B, pw = W - L - R;
  const max = Math.max(1, ...rows.flatMap(r => r.v)), step = niceStep(max), top = Math.ceil(max / step) * step || step;
  const y = val => T + ph - val / top * ph, band = pw / rows.length, gap = 2;
  const bw = Math.max(4, Math.min(24, (band * 0.7 - gap * (series.length - 1)) / series.length)), grp = bw * series.length + gap * (series.length - 1);
  const every = band < 34 ? 2 : 1;
  let g = '';
  for (let v = 0; v <= top + 1e-6; v += step) g += $t`<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${compact(v)}</text>`;
  rows.forEach((r, i) => {
    const x0 = L + band * i + (band - grp) / 2;
    g += $t`<rect class="hit" x="${L + band * i}" y="${T}" width="${band}" height="${ph}" data-i="${i}" tabindex="0" aria-label="${esc(r.full)} : ${series.map((s, k) => $x(s.name) + ' ' + ar(r.v[k])).join(', ')}"/><g data-g="${i}">`;
    r.v.forEach((val, k) => {
      if (val <= 0) return;
      const x = x0 + k * (bw + gap), yy = y(val), h = T + ph - yy, rr = Math.min(4, h, bw / 2);
      g += $t`<path fill="${series[k].color}" d="M${x},${T + ph}V${yy + rr}Q${x},${yy} ${x + rr},${yy}H${x + bw - rr}Q${x + bw},${yy} ${x + bw},${yy + rr}V${T + ph}Z" pointer-events="none"/>`;
    });
    g += $t`</g>`;
    if ((rows.length - 1 - i) % every === 0) g += $t`<text x="${L + band * i + band / 2}" y="${H - 8}" text-anchor="middle">${esc(r.label)}</text>`;
  });
  g += $t`<line class="base" x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}"/>`;
  el.innerHTML = $t`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Entrées et sorties d'argent par mois">${g}</svg><div class="tip"></div>`;
  const tip = el.querySelector('.tip');
  const show = (rect, ev) => {
    const r = rows[+rect.dataset.i]; el.querySelectorAll('g.on').forEach(x => x.classList.remove('on')); el.querySelector(`g[data-g="${rect.dataset.i}"]`).classList.add('on');
    tip.innerHTML = $t`<div class="t">${esc(r.full)}</div>` + series.map((s, k) => $t`<div class="r"><span><em style="background:${s.color}"></em> ${s.name}</span><b>${ar(r.v[k])}</b></div>`).join('');
    tip.classList.add('show');
    const bx = +rect.getAttribute('x') + band / 2, left = Math.min(Math.max(0, bx - tip.offsetWidth / 2), W - tip.offsetWidth);
    tip.style.left = left + 'px'; tip.style.top = Math.max(0, y(Math.max(...r.v)) - tip.offsetHeight - 8) + 'px';
  };
  const hide = () => { tip.classList.remove('show'); el.querySelectorAll('g.on').forEach(x => x.classList.remove('on')); };
  el.querySelectorAll('.hit').forEach(h => { h.addEventListener('pointerenter', e => show(h, e)); h.addEventListener('focus', e => show(h, e)); h.addEventListener('pointerleave', hide); h.addEventListener('blur', hide); });
}
let rzT; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => Object.keys(chartData).forEach(id => drawChart(id)), 150); });
// Données mensuelles (hors soldes d'ouverture et virements internes)
function monthlyRows(fromYm, n) {
  return Array.from({ length: n }, (_, i) => {
    const ym = ymAdd(fromYm, i), list = S.tx.filter(t => t.date.startsWith(ym) && !t.opening && !isLoan(t));
    return { label: dloc(toDate(ym + '-01'), { month: 'short' }).replace('.', ''), full: cap(ymLabel(ym, true)),
      v: [list.filter(t => t.type === 'in').reduce((s, t) => s + t.amount, 0), list.filter(t => t.type === 'out').reduce((s, t) => s + t.amount, 0)] };
  });
}
