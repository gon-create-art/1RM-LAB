// Synchronisation avec le Google Sheet via le Google Apps Script (URL dans js/config.js).
//
// L'onglet SERIES du Sheet est la source de vérité. L'appli s'affiche tout de suite depuis le
// localStorage et se synchronise en arrière-plan :
//   - act(op)  : chaque action (ajout, modification, suppression d'une série) modifie d'abord S.l
//                (affichage immédiat), puis rejoint la file S.q ;
//   - flush()  : envoie toute la file du profil connecté en un seul appel 'batch' ; les opérations
//                confirmées (ou refusées) sont retirées de S.q, le reste attend le retour du réseau ;
//   - sync()   : flush() puis 'sync' : S.l (tous les profils) est remplacé par le contenu du Sheet,
//                puis les opérations encore en attente sont réappliquées par-dessus. Le catalogue
//                (onglet EXERCICES) arrive dans la même réponse : S.cat, puis rebuildCatalog().
// Opérations : { op: 'add', u, s: { id, d, e, w, r } } | { op: 'update', u, id, d, w, r } | { op: 'delete', u, id }

const CFG = Object.assign({}, window.CONFIG, window.CONFIG_LOCAL);  // config.js + config.local.js
const API = CFG.API || '';
const SYNC_MS = 5 * 60000;             // resynchro au retour sur l'appli après 5 min
let ME = '';                           // profil de la session (seul modifiable) ; jeton dans S.tk
let MC = API.indexOf('http') === 0;    // synchro configurée ?
let LS = 0;                            // horodatage de la dernière synchro

// Le profil affiché est-il modifiable avec la session en cours ?
const canEdit = () => !!ME && S.u === ME;

// Tout passe en POST : ni le mot de passe ni le jeton n'apparaissent dans une URL
const J = r => r.json();
const post = body => fetch(API, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain' },
  body: JSON.stringify(body)
}).then(J);
const login = k => post({ action: 'login', k });  // → { token, me, exp } ou { error }

// Réponse « session expirée » du script ?
const isExp = x => !!x && x.code === 'SESSION_EXPIREE';

// Opérations en attente du profil connecté (celles des autres attendent leur propriétaire)
const mine = () => S.q.filter(o => o.u === ME);

// Indicateur discret sur le bouton ⇅ : il tourne pendant un échange, et affiche le nombre de
// modifications pas encore envoyées.
let BZ = 0;
function ind(d) {
  BZ += d || 0;
  const b = $('#sy');
  b.classList.toggle('busy', BZ > 0);
  const n = ME ? mine().length : 0;
  if (n) b.dataset.n = n; else delete b.dataset.n;
  b.title = n ? n + ' modification' + (n > 1 ? 's' : '') + ' en attente d’envoi' : '';
}

// Applique une opération aux données locales
function applyOp(o) {
  const l = S.l[o.u] = S.l[o.u] || [];
  if (o.op === 'add') {
    if (!l.some(x => x.id === o.s.id)) l.push({ id: o.s.id, d: o.s.d, e: o.s.e, w: o.s.w, r: o.s.r });
  } else {
    const i = l.findIndex(x => x.id === o.id);
    if (i < 0) return;
    if (o.op === 'delete') l.splice(i, 1);
    else Object.assign(l[i], { d: o.d, w: o.w, r: o.r });
  }
  srt(l);
}

// Action de l'utilisateur : données locales d'abord, puis envoi en arrière-plan
function act(o) {
  const x = o.op === 'add' ? null : (S.l[o.u] || []).find(s => s.id === o.id);
  applyOp(o);
  // Une série migrée (m) n'est pas encore dans le Sheet sous cet id : elle sera envoyée au 1er sync.
  if (!(x && x.m)) S.q.push(o);
  save();
  ind();
  flush();
}

// Envoie la file du profil connecté (paquets de 200). Ne lève jamais d'erreur.
let FL = null, NS = false, ACK = 0;  // envoi en cours, resynchro nécessaire, compteur d'ops confirmées
function flush() {
  return FL || (FL = flush_().finally(() => { FL = null; if (NS && !SY) sync(); }));
}
async function flush_() {
  if (!MC || !S.tk || !mine().length) return;
  ind(1);
  try {
    for (;;) {
      const ops = mine().slice(0, 200);
      if (!ops.length) return;
      let x;
      try { x = await post({ action: 'batch', t: S.tk, ops }); } catch (e) { return; }  // hors ligne : on garde la file
      if (isExp(x)) { expire(); return; }
      if (!Array.isArray(x.results)) { tip(x.error || 'Synchronisation impossible.'); return; }
      // Une op refusée (droits, valeurs, série introuvable) ne passera jamais : on la retire aussi,
      // et une resynchro remet les données locales d'aplomb.
      const done = new Set(ops.slice(0, x.results.length)), err = x.results.find(r => !r.ok);
      S.q = S.q.filter(o => !done.has(o));
      ACK += done.size;
      save();
      if (err) { tip(err.error || 'Une modification a été refusée par le Sheet.'); NS = true; }
      if (!done.size) return;
    }
  } finally { ind(-1); }
}

// Remplace S.l par les séries du serveur, puis réapplique les opérations en attente
function merge(list) {
  const cn = {}, nk = s => norm(String(s)).trim(), key = o => o.d + '|' + o.e + '|' + o.w + '|' + o.r;
  A.forEach(a => cn[nk(a.n)] = a.n);
  const nl = {};
  U.forEach(u => nl[u] = []);
  list.forEach(s => { if (nl[s.u]) nl[s.u].push({ id: s.id, d: s.d, e: cn[nk(s.e)] || s.e, w: +s.w, r: +s.r }); });

  // Migration : une série locale d'avant la synchro par ID qui existe déjà dans le Sheet (même
  // profil, date, exercice, poids, reps) prend l'id du serveur ; sinon elle est envoyée (add).
  // Celles des autres profils ne sont gardées que si elles attendaient dans l'ancienne file (m = 2).
  for (const u in S.l) {
    if (!nl[u]) continue;
    const pris = new Set();
    (S.l[u] || []).forEach(o => {
      if (!o.m) return;
      const k = key(o), s = nl[u].find(s => !pris.has(s) && key(s) === k);
      if (s) pris.add(s);
      else if (u === ME || o.m === 2) S.q.push({ op: 'add', u, s: { id: o.id, d: o.d, e: o.e, w: o.w, r: o.r } });
    });
  }

  S.l = nl;
  S.q.forEach(applyOp);
  U.forEach(u => srt(S.l[u]));
}

// Synchronisation complète (manual = bouton ⇅ : un message dit toujours ce qui s'est passé)
let SY = null, MAN = false;
function sync(manual) {
  if (manual) MAN = true;
  return SY || (SY = sync_().finally(() => { SY = null; if (NS) sync(); }));
}
async function sync_() {
  if (!MC || !S.tk) return;
  LS = Date.now();
  ind(1);
  let msg = '', err = false;
  try {
    await flush();
    NS = false;
    if (!S.tk) return;                   // session expirée pendant l'envoi
    const a0 = ACK;
    let x;
    try { x = await post({ action: 'sync', t: S.tk }); } catch (e) {
      const n = mine().length;
      msg = 'Hors ligne : synchronisation impossible.' + (n ? ' ' + n + ' modification' + (n > 1 ? 's' : '') + ' en attente.' : '');
      return;
    }
    if (isExp(x)) { expire(); return; }
    if (!Array.isArray(x.series)) { msg = x.error || 'Synchronisation impossible.'; err = true; return; }

    const avant = JSON.stringify([S.l, S.cat]);
    if (Array.isArray(x.exercices) && x.exercices.length) S.cat = x.exercices;  // onglet EXERCICES vide ou absent : on garde l'actuel
    rebuildCatalog();                    // avant merge : les noms du Sheet sont rapprochés du catalogue
    merge(x.series);
    const ch = JSON.stringify([S.l, S.cat]) !== avant;
    save();
    if (ch) refresh();
    msg = ch ? 'Données mises à jour depuis le Sheet ✓' : 'Déjà à jour ✓';
    if (ACK !== a0) NS = true;           // une op confirmée pendant la lecture : on relit une fois
    if (mine().length) flush();          // séries d'avant la synchro à envoyer
  } finally {
    ind(-1);
    if (msg && (MAN || err)) tip(msg);
    MAN = false;
  }
}

// Re-render sans gêner une saisie en cours dans la recherche
function refresh() {
  if (S.v === 'h' && document.activeElement && document.activeElement.id === 'q') lst();
  else R();
  if ($('#hi')) hist();
}

// Active le bouton Sheet et la synchro (connexion, retour sur l'appli > 5 min, retour du réseau)
let VL = 0;
function initSheet() {
  if (!MC) return;
  $('#sy').hidden = false;
  ind();
  sync();
  if (!VL) {
    VL = 1;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && S.tk && Date.now() - LS > SYNC_MS) sync();
    });
    window.addEventListener('online', () => { if (S.tk) sync(); });
  }
}
