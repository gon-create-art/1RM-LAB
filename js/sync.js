// Synchronisation avec le Google Sheet via le Google Apps Script (URL dans js/config.js).

const CFG = Object.assign({}, window.CONFIG, window.CONFIG_LOCAL);  // config.js + config.local.js
const API = CFG.API || '';
let KEY = '';                          // mot de passe validé (envoyé au script)
let ME = '';                           // profil auquel appartient ce mot de passe (seul modifiable)
let MC = API.indexOf('http') === 0;    // synchro configurée ?
let LS = 0;                            // horodatage de la dernière synchro

// Le profil affiché est-il modifiable avec le mot de passe saisi ?
const canEdit = () => !!ME && S.u === ME;

// Tout passe en POST : le mot de passe n'apparaît jamais dans une URL
const J = r => r.json();
const post = body => fetch(API, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain' },
  body: JSON.stringify(body)
}).then(J);
const send = o => post({ k: KEY, u: o.u, n: o.n, w: o.w, r: o.r, d: o.d });
const read = (k, u) => post({ action: 'read', k, u });  // → { me, values } ou { error }

// Envoie une série ; en cas d'échec réseau elle part dans la file S.q
async function push(n, w, r) {
  if (!MC || !canEdit()) return;
  const o = { u: S.u, n, w, r, d: today() };
  try {
    const x = await send(o);
    tip(x.ok ? 'Synchronisé avec le Google Sheet ✓' : (x.error || 'Synchronisation impossible.'));
  } catch (e) {
    (S.q = S.q || []).push(o);
    save();
    tip('Hors ligne : la série sera envoyée plus tard.');
  }
}

// Renvoie les séries en attente du profil connecté (les autres attendent leur propriétaire)
async function flush() {
  if (!MC || !KEY || !(S.q && S.q.length)) return;
  const l = S.q;
  S.q = [];
  for (const o of l) {
    if (o.u !== ME) { S.q.push(o); continue; }
    try { await send(o); } catch (e) { S.q.push(o); }
  }
  save();
}

// Importe les séries du Sheet pour le profil actif (a = silencieux si rien de neuf)
async function pull(a) {
  if (!MC || !KEY) return;
  try {
    await flush();
    const x = await read(KEY, S.u);
    if (x.error) { tip(x.error); return; }
    const by = {};
    A.forEach(z => by[norm(z.n)] = z.n);
    let n = 0;
    (x.values || []).forEach(v => {
      const nm = by[norm(String(v[0] || ''))], w = parseFloat(String(v[1]).replace(',', '.')), rp = parseInt(v[2], 10);
      if (!nm || !(w > 0) || !(rp >= 1 && rp <= 12)) return;
      const l = L().filter(o => o.e === nm).slice(-1)[0];
      if (l && l.w === w && l.r === rp) return;
      L().push({ d: today(), e: nm, w, r: rp });
      n++;
    });
    save();
    R();
    if (n || !a) tip(n ? n + ' série' + (n > 1 ? 's' : '') + ' importée' + (n > 1 ? 's' : '') + ' du Sheet.' : 'Déjà à jour.');
  } catch (e) {
    if (!a) tip('Synchronisation impossible.');
  }
}

// Active le bouton Sheet et la synchro au retour sur l'appli (> 1 min)
let VL = 0;
function initSheet() {
  if (!MC) return;
  $('#sy').hidden = false;
  LS = Date.now();
  pull(1);
  if (!VL) {
    VL = 1;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - LS > 60000) { LS = Date.now(); pull(1); }
    });
  }
}
