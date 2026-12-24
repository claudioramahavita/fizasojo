/* ===== Données de démonstration (remplacées dès que l'association démarre avec ses vraies données) ===== */
'use strict';
function seedDemo() {
  const now = today(), Y = +now.slice(0, 4), L = Y - 1, fee = 10000, tx = [];
  const d = (y, m, day) => { const s = `${y}-${pad(m)}-${pad(day)}`; return s > now ? now : s; };
  const push = o => tx.push(Object.assign({ id: uid(), member: '', mode: 'Espèces', account: 'caisse' }, o));
  const M = [
    ['Rakoto Jean', 'Président(e)', `${L}-01-15`, 'mensuel', 0, 'Foyer Rakoto', '034 00 000 01'],
    ['Rasoa Marie', 'Trésorier(e)', `${L}-01-15`, 'annuel', 0, 'Foyer Rakoto', '034 00 000 02'],
    ['Randria Paul', 'Secrétaire', `${L}-06-01`, 'mensuel', 3, 'Foyer Randria', '034 00 000 03'],
    ['Rabe Hery', 'Membre', `${L}-03-10`, 'mensuel', 0, 'Foyer Rabe', '034 00 000 04'],
    ['Razafy Lalao', 'Membre', `${Y}-02-01`, 'annuel', 0, 'Foyer Randria', '034 00 000 05'],
    ['Ravelo Fanja', 'Membre', `${Y}-09-01`, 'mensuel', 0, 'Foyer Rabe', ''],
    ['Andria Solofo', 'Conseiller(e)', `${L}-05-20`, 'mensuel', 5, 'Foyer Andria', '034 00 000 06'],
    ['Rakotobe Tiana', 'Membre', `${L}-09-01`, 'mensuel', 0, 'Foyer Rakoto', '', true]
  ];
  const members = M.map(([name, role, joined, plan, late, foyer, phone, exempt], i) => ({
    id: uid(), no: i + 1, name, role, joined, plan, foyer, phone, exempt: !!exempt, note: exempt ? 'Étudiant : exonéré de cotisation' : '', _late: late, _mode: MODES[i % 3]
  }));
  const nicks = ['Dadabe Jean', 'Mère de Gabriel', '', 'Le mignon', '', 'Fanjasoa', 'Tonton Solo', 'Petit Tiana'];
  members.forEach((m, i) => { m.nick = nicks[i]; });
  const settings = Object.assign(defaultSettings(), { demo: true, demoVersion: DEMO_VERSION, president: 'Rakoto Jean', tresorier: 'Rasoa Marie', accountNo: '•••• 4821', phone: '034 00 000 00' });
  S = { settings, members, tx, debts: [], collectes: [], events: [], recurring: [], counts: [], posts: [], echos: [], goals: [], puts: [] };

  // Soldes d'ouverture
  push({ type: 'in', amount: 1800000, cat: 'Solde d\'ouverture', label: 'Solde d\'ouverture — Caisse d\'Épargne', date: `${L}-01-01`, account: 'banque', mode: 'Virement bancaire', opening: true });
  push({ type: 'in', amount: 150000, cat: 'Solde d\'ouverture', label: 'Solde d\'ouverture — Caisse (espèces)', date: `${L}-01-01`, opening: true });

  // Cotisations : chaque membre paie tout sauf ses mois de retard
  for (const m of members) {
    if (m.exempt) continue;
    const paidMonths = monthsDue(m, now) - m._late, mode = m._mode, account = MODE_ACCOUNT[mode];
    let ym = ymOf(m.joined), left = paidMonths;
    while (left > 0) {
      if (m.plan === 'annuel') {
        const n = Math.min(left, 12 - (+ym.slice(5)) + 1), y = +ym.slice(0, 4);
        push({ type: 'in', amount: n * fee, cat: 'Cotisation', label: `Cotisation annuelle ${y} (${n} mois)`, date: d(y, +ym.slice(5), 20), member: m.id, mode, account, months: n });
        ym = ymAdd(ym, n); left -= n;
      } else {
        const [y, mo] = ym.split('-').map(Number);
        push({ type: 'in', amount: fee, cat: 'Cotisation', label: `Cotisation ${ymFr(ym, true)}`, date: d(y, mo, 5), member: m.id, mode, account, months: 1 });
        ym = ymAdd(ym, 1); left--;
      }
    }
  }

  // Collectes pour les activités
  const c1 = { id: uid(), title: `Réfection du tombeau familial`, date: `${Y}-08-31`, amount: 50000, scope: 'all', note: 'Décision de l\'assemblée générale de janvier' };
  const c2 = { id: uid(), title: `Fête de fin d'année ${Y}`, date: `${Y}-12-20`, amount: 20000, scope: 'all', note: 'Repas familial et cadeaux des enfants' };
  S.collectes.push(c1, c2);
  members.forEach((m, i) => {
    if (memberActive(m, c1.date) && ![2, 6].includes(i)) push({ type: 'in', amount: c1.amount, cat: 'Contribution activité', label: c1.title, date: d(Y, 8, 10 + i), member: m.id, collecte: c1.id, mode: m._mode, account: MODE_ACCOUNT[m._mode] });
    if ([0, 1, 3, 5].includes(i)) push({ type: 'in', amount: c2.amount, cat: 'Contribution activité', label: c2.title, date: d(Y, 12, 1 + i), member: m.id, collecte: c2.id, mode: m._mode, account: MODE_ACCOUNT[m._mode] });
    if (i === 6) push({ type: 'in', amount: 10000, cat: 'Contribution activité', label: c2.title + ' (acompte)', date: d(Y, 12, 8), member: m.id, collecte: c2.id, mode: m._mode, account: MODE_ACCOUNT[m._mode] });
  });

  // Aides de solidarité versées selon le barème
  const aide = (i, aid, m, day, mode) => { const a = settings.aides.find(x => x.id === aid); push({ type: 'out', amount: a.amount, cat: 'Aide de solidarité', aide: aid, label: `${a.label} — ${members[i].name}`, date: d(Y, m, day), member: members[i].id, mode, account: MODE_ACCOUNT[mode] }); };
  aide(3, 'deces-p', 3, 12, 'Virement bancaire');
  aide(1, 'maladie', 8, 4, 'MVola');
  aide(0, 'naissance', 10, 15, 'Espèces');
  // Preuves : une signature et des reçus dessinés (aucune vraie photo dans l'application)
  const recu = [{ id: 'exemple-recu', art: 4, w: 300, h: 300 }], paid = S.tx[S.tx.length - 1]; paid.sig = { n: members[0].name, at: `${paid.date}T09:30:00.000Z`, a: paid.amount, d: 'M5 65l6-30 12-28 8-2-4 24-12 38-6 14 16-28 12-12 7 4-3 12 10-6 8-12 6 2-2 12 12-12 10-2 2 10 14-12 10 2 2 10 16-10 26-6 38-8M17 91l50-8 60-2 58-8', w: 198, h: 96 };

  // Dépenses, frais, intérêts, dépôts en banque
  push({ type: 'out', amount: 420000, cat: 'Dépense d\'activité', label: 'Réfection du tombeau — maçon et matériaux', date: d(Y, 9, 14), collecte: c1.id, account: 'banque', mode: 'Chèque', pics: recu });
  push({ type: 'out', amount: 95000, cat: 'Dépense d\'activité', label: 'Fête de fin d\'année — achats', date: d(Y, 12, 18), collecte: c2.id, pics: recu });
  for (const q of [3, 6, 9, 12]) for (const y of [L, Y]) push({ type: 'out', amount: 5000, cat: 'Frais bancaires', label: 'Frais de tenue de compte', date: d(y, q, 28), account: 'banque', mode: 'Virement bancaire' });
  push({ type: 'in', amount: 36000, cat: 'Intérêts bancaires', label: `Intérêts du livret ${L}`, date: `${L}-12-31`, account: 'banque', mode: 'Virement bancaire' });
  push({ type: 'out', amount: 60000, cat: 'Achats & fournitures', label: 'Registre, carnets de reçus, tampon', date: d(Y, 1, 20) });
  for (const [y, m, a] of [[L, 12, 250000], [Y, 6, 200000], [Y, 11, 150000]]) push({ type: 'tr', amount: a, cat: 'Mouvement entre caisses', label: 'Dépôt des espèces à la banque', date: d(y, m, 30), account: 'caisse', to: 'banque', mode: 'Espèces' });
  // Le Mobile Money est retiré en espèces (avec des frais), puis les espèces sont déposées à la banque
  const wd = uid(), dp = uid();
  push({ id: wd, type: 'tr', amount: 400000, cat: 'Mouvement entre caisses', label: 'Retrait Mobile Money en espèces', date: d(Y, 9, 26), account: 'mobile', to: 'caisse', mode: 'MVola', note: 'Retrait chez l\'agent MVola' });
  push({ type: 'out', amount: 4000, cat: 'Frais de retrait / transfert', label: 'Frais de retrait / transfert — Retrait Mobile Money en espèces', date: d(Y, 9, 26), account: 'mobile', mode: 'MVola', link: wd });
  push({ id: dp, type: 'tr', amount: 400000, cat: 'Mouvement entre caisses', label: 'Dépôt des espèces à la banque', date: d(Y, 9, 30), account: 'caisse', to: 'banque', mode: 'Espèces', note: 'Bordereau de versement n° 0457' });
  push({ type: 'out', amount: 200, cat: 'Frais de parking', label: 'Frais de parking — Dépôt des espèces à la banque', date: d(Y, 9, 30), account: 'caisse', mode: 'Espèces', note: 'Parking du vélo devant la banque', link: dp });
  // Participations de l'association à des opérations précises
  push({ type: 'out', amount: 300000, cat: 'Participation de l\'association', label: 'Participation à la construction de l\'église du village', payee: 'Comité de construction de l\'église', date: d(Y, 5, 12), account: 'banque', mode: 'Chèque', note: 'Décision de l\'assemblée du 3 mai' });

  // Activités mensuelles obligatoires : payées par trimestre, avec quelques retards
  const r1 = { id: uid(), title: 'Réunion mensuelle', amount: 2000, start: `${Y}-01`, end: '', scope: 'all', members: [], note: 'Participation au goûter de la réunion du premier dimanche' };
  const r2 = { id: uid(), title: 'Culte familial mensuel', amount: 3000, start: `${Y}-06`, end: '', scope: 'all', members: [], note: 'Offrande et organisation du culte' };
  S.recurring.push(r1, r2);
  const recLateBy = { 2: 3, 6: 4, 7: 2 };
  for (const r of [r1, r2]) members.forEach((m, i) => {
    if (!recConcerned(r, m)) return;
    let left = recMonthsDue(r, m, now) - (r === r1 ? recLateBy[i] || 0 : i === 6 ? 2 : 0), ym = recStart(r, m);
    while (left > 0) {
      const n = Math.min(3, left), [y, mo] = ym.split('-').map(Number), mode = MODES[i % 3];
      push({ type: 'in', amount: n * r.amount, cat: 'Activité mensuelle', label: `${r.title} — ${n > 1 ? `${ymFr(ym)} → ${ymFr(ymAdd(ym, n - 1))} (${n} mois)` : ymFr(ym, true)}`, date: d(y, mo, 7), member: m.id, recur: r.id, months: n, mode, account: MODE_ACCOUNT[mode] });
      ym = ymAdd(ym, n); left -= n;
    }
  });

  // Arbre familial : ancêtres, disparus et proches non membres (sans obligation)
  const P = (o) => { const p = Object.assign({ id: uid(), member: false, spouses: [], father: '', mother: '', foyer: '', phone: '', note: '' }, o); members.push(p); return p; };
  const [jean, marie, paul, hery, lalao, fanja, solo, tiana] = members;
  const andre = P({ name: 'Rakotomavo André', nick: 'Dadabe André', gender: 'M', birth: '1928', death: '1999', deceased: true, note: 'Ancêtre (exemple)' });
  const jeanne = P({ name: 'Ravaoarisoa Jeanne', nick: 'Bebe', gender: 'F', birth: '1932', death: '2012-07-14', deceased: true });
  const voahangy = P({ name: 'Rasoanirina Voahangy', nick: 'Neny Voahangy', gender: 'F', birth: '1950', death: '2020-03', deceased: true, father: andre.id, mother: jeanne.id, foyer: 'Foyer Rabe' });
  const pierre = P({ name: 'Rabe Pierre', nick: 'Dadan\'i Hery', gender: 'M', birth: '1948', foyer: 'Foyer Rabe', note: 'Ne cotise pas en raison de son âge' });
  const gabriel = P({ name: 'Rakotobe Gabriel', nick: 'Gaby', gender: 'M', birth: '1985', father: jean.id, mother: marie.id, foyer: 'Foyer Rakoto', note: 'Vit à l\'étranger' });
  push({ type: 'out', amount: 100000, cat: 'Participation de l\'association', label: 'Participation au mariage de Gaby', member: gabriel.id, date: d(Y, 10, 18), account: 'banque', mode: 'Virement bancaire' });
  const kanto = P({ name: 'Rabe Kanto', gender: 'F', birth: '2019-05-02', father: hery.id, foyer: 'Foyer Rabe' });
  const link = (a, b) => { a.spouses = [...(a.spouses || []), b.id]; b.spouses = [...(b.spouses || []), a.id]; };
  link(andre, jeanne); link(jean, marie); link(paul, lalao); link(voahangy, pierre);
  Object.assign(jean, { gender: 'M', birth: '1955', father: andre.id, mother: jeanne.id });
  Object.assign(marie, { gender: 'F', birth: '1958' });
  Object.assign(paul, { gender: 'M', birth: '1960', father: andre.id, mother: jeanne.id });
  Object.assign(solo, { gender: 'M', birth: '1965', father: andre.id, mother: jeanne.id });
  Object.assign(lalao, { gender: 'F', birth: '1963' });
  Object.assign(hery, { gender: 'M', birth: '1978', father: pierre.id, mother: voahangy.id });
  Object.assign(fanja, { gender: 'F', birth: '1995', father: paul.id, mother: lalao.id });
  Object.assign(tiana, { gender: 'M', birth: '2004', father: jean.id, mother: marie.id });

  // Dettes et prêts : un emprunt en partie remboursé, une aide promise en retard, une facture à payer, un prêt accordé ; et un mandataire absent
  const debt = o => { const x = Object.assign({ id: uid(), member: '', who: '', phone: '', amount: 0, due: '', note: '' }, o); S.debts.push(x); return x; };
  const e1 = debt({ kind: 'emprunt', member: solo.id, date: dayAdd(now, -20), due: dayAdd(now, 10), label: 'Achats pour la fête de fin d\'année' });
  push({ type: 'in', amount: 120000, cat: LOAN_IN, label: `Emprunt — ${e1.label}`, date: e1.date, member: solo.id, debt: e1.id });
  push({ type: 'out', amount: 50000, cat: LOAN_OUT, label: `Remboursement — ${e1.label}`, date: dayAdd(now, -5), member: solo.id, payee: '', debt: e1.id });
  debt({ kind: 'aide', member: fanja.id, aide: 'naissance', amount: 50000, date: dayAdd(now, -12), due: dayAdd(now, -3), label: `Naissance / baptême — ${fanja.name}` });
  debt({ kind: 'payer', who: 'Épicerie Ravinala', amount: 35000, date: dayAdd(now, -4), due: dayAdd(now, 8), label: 'Riz et boissons de la réunion', cat: 'Achats & fournitures', recur: r1.id });
  const p1 = debt({ kind: 'pret', member: hery.id, date: dayAdd(now, -45), due: dayAdd(now, 20), label: 'Soins de sa fille' });
  push({ type: 'out', amount: 100000, cat: LENT_OUT, label: `Prêt — ${p1.label}`, date: p1.date, member: hery.id, payee: '', debt: p1.id });
  push({ type: 'in', amount: 40000, cat: LENT_IN, label: `Remboursement — ${p1.label}`, date: dayAdd(now, -15), member: hery.id, debt: p1.id });
  settings.signers = [jean, marie, paul].map((m, i) => ({ id: uid(), name: m.name, away: i === 2 ? dayAdd(now, 6) : '' }));

  // Numérotation des pièces dans l'ordre chronologique
  tx.sort((a, b) => a.date.localeCompare(b.date));
  tx.forEach(t => { t.ref = nextRef(t.type, t.date); });
  members.forEach(m => { delete m._late; delete m._mode; });

  // Rendez-vous : une réunion passée avec ses présents et ses décisions, la prochaine avec son ordre du jour
  const act = members.filter(m => m.member !== false && memberActive(m, now)), last = dayAdd(now, -9), sunday = n => { let d = dayAdd(now, n); while (toDate(d).getDay()) d = dayAdd(d, 1); return d; };
  S.events.push(
    { id: uid(), title: 'Réunion mensuelle', date: last, time: '14:00', place: 'Chez Rakoto Jean', note: '', todo: 'Point sur les cotisations\nPréparation de la fête de fin d\'année', dec: 'Chaque foyer apporte une part de riz pour la fête\nLes cotisations en retard sont à régler avant la prochaine réunion', roll: true,
      here: act.filter((m, i) => i % 4 !== 3).map(m => m.id), exc: act.filter((m, i) => i % 8 === 3).map(m => m.id) },
    { id: uid(), title: 'Réunion mensuelle', date: sunday(12), time: '14:00', place: 'Chez Rakoto Jean', note: '', todo: 'Bilan de la fête de fin d\'année\nBudget de la nouvelle année\nÉlection du bureau' },
    { id: uid(), title: 'Assemblée générale annuelle', date: `${Y + 1}-02-14`, time: '09:00', place: 'Ambohimanarina', note: 'Bilan financier et élection du bureau' }
  );
  S.counts.push({ id: uid(), at: last + 'T13:10:00.000Z', date: last, acc: 'caisse', exp: balanceAt(last, 'caisse'), got: balanceAt(last, 'caisse'), by: 'Rasoa Marie', bills: demoBills(balanceAt(last, 'caisse')) });
  // Projets : le tombeau avance pas à pas, une réserve reste pour les aides
  const g1 = { id: uid(), at: `${Y}-10-01`, title: 'Agrandir le tombeau familial', amount: 3000000, date: `${Y + 1}-08-31`, note: 'Décision de la réunion d\'octobre' }, g2 = { id: uid(), at: `${Y}-10-01`, title: 'Réserve pour les aides', amount: 500000, date: '', note: 'De l\'argent qu\'on ne touche pas, pour pouvoir toujours aider' };
  S.goals.push(g1, g2); S.puts.push({ id: uid(), goal: g1.id, date: d(Y, 10, 4), a: 400000, by: 'Rasoa Marie' }, { id: uid(), goal: g1.id, date: d(Y, 11, 1), a: 150000, by: 'Rasoa Marie' }, { id: uid(), goal: g2.id, date: d(Y, 10, 4), a: 300000, by: 'Rasoa Marie' });
  seedPosts(now, members);
  return S;
}
// Actualités de l'exemple : une de chaque sorte, avec des dessins à la place des photos
function seedPosts(now, M) {
  const [jean, marie, paul, hery, lalao, fanja, solo, tiana] = M, at = (n, h = 8) => `${dayAdd(now, -n)}T${pad(h)}:00:00.000Z`;
  const post = (n, o) => { const p = Object.assign({ id: uid(), date: dayAdd(now, -n), at: at(n), un: marie.name, see: 'famille' }, o); S.posts.push(p); return p; };
  const echo = (p, k, t, L, n) => L.forEach((m, i) => S.echos.push({ id: k === 'c' ? `c.${p.id}.${uid()}` : `${k}.${p.id}.m${m.id}`, post: p.id, k, t, n: m.nick || m.name, mid: m.id, at: at(n, 9 + i) }));
  const ev = S.events[1], a = post(1, { kind: 'event', title: ev.title, ev: ev.id, text: 'Répondez avant samedi, pour prévoir les places et le repas.' });
  echo(a, 'v', 0, [jean, marie, solo, lalao], 1); echo(a, 'v', 1, [paul], 1); echo(a, 'v', 2, [fanja], 0); echo(a, 'c', 'J\'apporte le café et les gâteaux.', [lalao], 0);
  const b = post(3, { kind: 'poll', title: 'Où fêter la nouvelle année ?', q: ['Chez Rakoto Jean', 'À Ambohimanarina', 'Au bord du lac'], until: dayAdd(now, 6), un: paul.name });
  echo(b, 'v', 2, [fanja, lalao, tiana, hery], 2); echo(b, 'v', 0, [jean, solo], 1); echo(b, 'c', 'Au bord du lac, les enfants pourront jouer.', [fanja], 2);
  const c = post(12, { kind: 'news', tone: 'joie', title: `Naissance chez ${fanja.name}`, text: 'Un petit garçon est né. La maman et le bébé vont bien.\nVous pouvez leur rendre visite le dimanche après-midi.' });
  echo(c, 'r', 0, [jean, marie, lalao, hery], 11); echo(c, 'r', 3, [solo, paul], 11); echo(c, 'c', 'Bienvenue au petit ! Félicitations à toute la famille.', [marie], 11);
  const d = post(20, { kind: 'moment', title: 'Une journée tous ensemble', text: 'Trois générations réunies : le repas, les jeux des enfants et les histoires des anciens.', ph: [{ art: 1 }, { art: 2 }, { art: 3 }], see: 'tous' });
  echo(d, 'r', 0, [jean, fanja, tiana, lalao, paul], 19); echo(d, 'r', 4, [hery], 18); echo(d, 'c', 'Quelle belle journée ! À refaire bientôt.', [hery], 18);
  const e = post(26, { kind: 'speech', title: 'Ce qui nous unit', speaker: solo.name, occ: 'Réunion mensuelle', text: 'Chers parents, chers enfants,\n\nJe demande pardon à mes aînés de prendre la parole devant eux.\n\nNos anciens nous ont laissé un nom et une terre, mais surtout une façon de vivre : personne n\'est seul, ni dans la joie, ni dans la peine.\n\nQuand l\'un de nous est malade, nous allons le voir. Quand un enfant naît, nous nous réjouissons ensemble. Quand un proche nous quitte, nous portons la peine à plusieurs.\n\nQue nos enfants gardent cette habitude, et qu\'ils la donnent à leurs enfants.\n\nMerci à tous, et bonne santé à chacun.' });
  echo(e, 'r', 2, [jean, marie, paul], 25); echo(e, 'r', 3, [lalao, fanja], 25); echo(e, 'c', 'Merci Tonton, tes mots nous touchent.', [tiana], 25);
}
