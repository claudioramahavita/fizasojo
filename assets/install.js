/* ---------- Installation sur le téléphone : une icône, une ouverture sans connexion, des données que le téléphone n'efface pas ---------- */
const LATER_KEY = 'asso-famille-installer'; // « Plus tard » : retenu sur cet appareil
let INSTALL = null; // proposition d'installation donnée par le navigateur (Android, ordinateur)
Object.assign(IC, { phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/>' });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/i.test(navigator.userAgent);
const installRefresh = () => { if (typeof chipRefresh === 'function') chipRefresh(); phoneCheck(); };
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL = e; installRefresh(); });
window.addEventListener('appinstalled', () => { INSTALL = null; toast('Application installée : ouvrez-la depuis son icône'); keepData().then(installRefresh); });

// Demande au navigateur de ne pas effacer ces données quand la place manque sur l'appareil
async function keepData() {
  try { return !!(navigator.storage && navigator.storage.persist) && (await navigator.storage.persisted() || ((installed() || !S.settings.demo) && await navigator.storage.persist())); } catch { return false; }
}
async function openInstall() {
  if (INSTALL) { const p = INSTALL; INSTALL = null; p.prompt(); await p.userChoice; return installRefresh(); }
  const li = isIOS()
    ? [$t`Ouvrez cette page dans <b>Safari</b>.`, $t`Touchez <b>Partager</b> (le carré avec une flèche vers le haut).`, $t`Choisissez <b>Sur l'écran d'accueil</b>, puis <b>Ajouter</b>.`, 'Ouvrez ensuite l\'application depuis son icône.']
    : [$t`Ouvrez cette page dans <b>Chrome</b>.`, $t`Touchez le menu <b>⋮</b>, en haut à droite.`, $t`Choisissez <b>Installer l'application</b> ou <b>Ajouter à l'écran d'accueil</b>.`, 'Ouvrez ensuite l\'application depuis son icône.'];
  sheet('Installer sur ce téléphone', $t`<div class="steps"><ol style="margin-top:0">${li.map(x => $t`<li>${x}</li>`).join('')}</ol></div>
    ${isIOS() ? $t`<div class="alert wa" style="margin-top:12px">Sur iPhone, l'application installée a sa propre mémoire. Installez-la <b>avant</b> de saisir vos données. Si vous avez déjà saisi ici, téléchargez une sauvegarde, puis restaurez-la dans l'application installée.</div>` : ''}`,
    $t`<button class="btn pri" onclick="closeModal()">Compris</button>`);
}
function installLater() { localStorage.setItem(LATER_KEY, '1'); installRefresh(); toast('Vous pourrez l\'installer plus tard : Plus → Stockage & sauvegarde'); }
// Bandeau d'accueil, seulement sur un téléphone où l'application n'est pas encore installée
function installBanner() {
  if (installed() || !isSecureContext || devName() !== 'téléphone' || localStorage.getItem(LATER_KEY)) return '';
  return $t`<div class="banner"><span>${ic('phone')} <b>Installez l'application sur ce téléphone :</b> elle aura son icône et s'ouvrira même sans connexion.</span><span style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn gold sm" onclick="openInstall()">Installer</button><button class="btn ghost sm" onclick="installLater()">Plus tard</button></span></div>`;
}

/* ---------- « Prêt pour les déplacements » : ce qui est en place sur cet appareil ---------- */
function phoneCard() {
  if (devName() !== 'téléphone') return '';
  afterHooks.push(phoneCheck);
  const row = (id, l) => $t`<div class="ds"><span>${l}</span><b id="${id}">…</b></div>`;
  return $t`<div class="card" style="margin-bottom:16px"><div class="card-h" style="margin-bottom:4px"><h3>Prêt pour les déplacements ?</h3><span id="ph_all"></span></div>
    <p class="small muted" style="margin-bottom:6px">Quand tout est vert, ce téléphone suffit : vous travaillez sans ordinateur et sans connexion.</p>
    ${row('ph_app', 'Application installée')}${row('ph_off', 'Ouverture sans connexion')}${row('ph_keep', 'Données protégées contre l\'effacement automatique')}<div id="ph_do"></div>
    ${isIOS() ? '' : $t`<p class="small muted" style="margin-top:10px">Dans Chrome, « Effacer les données de navigation » peut aussi effacer celles de l'application : faites d'abord une sauvegarde.</p>`}</div>`;
}
async function phoneCheck() {
  if (!$('#ph_app')) return;
  const app = installed(), off = !!(navigator.serviceWorker && navigator.serviceWorker.controller), keep = await keepData(), pill = (ok, y, n) => $t`<span class="pill ${ok ? 'ok' : 'wa'}">${ok ? y : n}</span>`;
  if (!$('#ph_app')) return; // la page a changé pendant la vérification
  $('#ph_app').innerHTML = pill(app, 'Oui', 'Pas encore'); $('#ph_off').innerHTML = pill(off, 'Prête', isSecureContext ? 'En préparation' : 'Adresse https nécessaire');
  $('#ph_keep').innerHTML = pill(keep, 'Oui', app ? 'Non garanti : sauvegardez souvent' : 'Après l\'installation'); $('#ph_all').innerHTML = app && off && keep ? $t`<span class="pill ok">Prêt</span>` : '';
  $('#ph_do').innerHTML = app || !isSecureContext ? '' : $t`<div class="actions-row" style="margin-top:10px"><button class="btn pri" onclick="openInstall()">${ic('phone')} Installer sur ce téléphone</button></div>`;
}
