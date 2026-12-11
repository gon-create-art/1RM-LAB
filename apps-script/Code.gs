/**
 * 1RM Lab : pont entre l'appli web et le Google Sheet.
 *
 * SÉCURITÉ
 * - Un mot de passe par profil, stocké dans les Propriétés du script (jamais dans ce code).
 * - Le mot de passe n'est envoyé qu'une fois, à la connexion (action 'login'). Le script renvoie
 *   alors un jeton de session aléatoire valable 24 h, stocké dans les Propriétés du script
 *   (TOK_<jeton> = { u: profil, exp }). Toutes les autres requêtes utilisent ce jeton.
 * - Jeton absent, inconnu ou expiré → { error, code: 'SESSION_EXPIREE' } : l'appli redemande le mot de passe.
 * - Déconnexion (action 'logout') : le jeton est supprimé. Les jetons expirés sont purgés à chaque connexion.
 * - Changer un mot de passe ne coupe pas les sessions ouvertes : exécute deconnecterTout() pour cela.
 * - Lecture : n'importe quelle session valide permet de lire tous les profils.
 * - Écriture : uniquement sur le profil de la session (pour une modification ou une suppression,
 *   c'est le participant de la ligne existante dans SERIES qui est vérifié).
 * - Après MAX_ECHECS mots de passe faux, la connexion est bloquée pendant BLOCAGE_S secondes.
 * - Tout passe en POST : ni le mot de passe ni le jeton n'apparaissent dans une URL.
 *
 * INSTALLATION (une seule fois) :
 * 1. Dans le Sheet : Extensions > Apps Script. Remplace tout le code par ce fichier.
 * 2. Paramètres du projet (roue dentée) > Propriétés du script > ajouter :
 *      PWD_DYLAN, PWD_ION, PWD_KEVIN, PWD_SAMUEL
 *    avec un mot de passe différent pour chacun (le script refuse s'ils ne sont pas uniques).
 *    Les propriétés TOK_… sont créées automatiquement (sessions) : ne pas les modifier.
 * 3. Déployer > Nouveau déploiement > type « Application Web ».
 *    Exécuter en tant que : Moi. Qui a accès : Tout le monde. Autorise, puis copie l'URL (finit par /exec).
 * 4. Dans l'appli, mets cette URL dans js/config.js (champ API).
 * 5. Exécute une fois la fonction installerDeclencheur (photo mensuelle dans HISTORIQUE).
 * 6. Exécute une fois la fonction migrerSeries (donne un ID aux lignes de SERIES qui n'en ont pas).
 * 7. Exécute une fois la fonction creerOngletExercices (crée l'onglet EXERCICES, pré-rempli).
 *
 * DONNÉES
 * - L'onglet EXERCICES est le catalogue de l'appli : A Exercice | B Groupe | C Catégorie.
 *   Catégories : « Charge » (poids + reps 1 à 12), « Sans poids » (reps), « Durée » (secondes).
 *   Pour ajouter un exercice : une nouvelle ligne, visible dans l'appli à la synchro suivante.
 *   Les noms sont comparés sans accents, casse, espaces multiples ni partie entre parenthèses.
 *   Une écriture sur un exercice absent du catalogue est refusée avec un message explicite.
 * - L'onglet SERIES est la source de vérité : une ligne par série.
 *     A Date | B Participant | C Exercice | D Poids (kg) | E Reps | F 1RM estimé (kg) | G ID | H Modifié le
 *   Sans poids / Durée : D = 0, E = reps ou secondes, F vide.
 * - Après chaque écriture, la dernière série (par date) de chaque exercice touché est recopiée en
 *   colonnes B/C de l'onglet du profil (ligne trouvée par nom en colonne A, à partir de la ligne 5 ;
 *   « Planche (secondes) » correspond à « Planche » : la partie entre parenthèses est ignorée).
 *   Un exercice absent est ajouté tout en bas : aucune ligne n'est insérée ni déplacée, pour ne pas
 *   casser les onglets (JAMBE, DOS…) qui pointent vers des cellules fixes.
 *
 * Après une modification de ce code : Déployer > Gérer les déploiements > crayon > Nouvelle version
 * (garde la même URL).
 */
const USERS = ['DYLAN', 'ION', 'KEVIN', 'SAMUEL'];
const MAX_ECHECS = 10;
const BLOCAGE_S = 900;
const SESSION_MS = 24 * 3600 * 1000;           // durée de vie d'un jeton
const TOKEN_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;  // format Utilities.getUuid()

const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const props_ = () => PropertiesService.getScriptProperties();

// { PROFIL: motDePasse } lus dans les Propriétés du script
function motsDePasse_() {
  const props = props_();
  const m = {};
  USERS.forEach(u => { const p = props.getProperty('PWD_' + u); if (p) m[u] = p; });
  return m;
}

// Identifie le profil propriétaire du mot de passe : { me: PROFIL } ou { error }
function auth_(k) {
  const cache = CacheService.getScriptCache();
  if (cache.get('bloque')) return { error: 'Trop de tentatives : réessaie dans quelques minutes.' };

  const m = motsDePasse_(), vals = Object.values(m);
  if (vals.length !== USERS.length || new Set(vals).size !== vals.length) {
    return { error: 'Script mal configuré : il faut 4 mots de passe différents (PWD_<PROFIL>).' };
  }

  const me = USERS.find(u => m[u] === String(k || ''));
  if (me) return { me };

  const n = Number(cache.get('echecs') || 0) + 1;
  if (n >= MAX_ECHECS) { cache.put('bloque', '1', BLOCAGE_S); cache.remove('echecs'); }
  else cache.put('echecs', String(n), BLOCAGE_S);
  return { error: 'Mot de passe incorrect.' };
}

// Identifie le profil d'un jeton de session : { me: PROFIL } ou { error, code: 'SESSION_EXPIREE' }
function authToken_(t) {
  const expiree = { error: 'Session expirée, reconnecte-toi.', code: 'SESSION_EXPIREE' };
  if (!TOKEN_RE.test(String(t || ''))) return expiree;
  const props = props_(), cle = 'TOK_' + t, brut = props.getProperty(cle);
  if (!brut) return expiree;
  let s = null;
  try { s = JSON.parse(brut); } catch (x) {}
  if (!s || !(Number(s.exp) > Date.now()) || USERS.indexOf(s.u) < 0) {
    props.deleteProperty(cle);
    return expiree;
  }
  return { me: s.u };
}

// Supprime les jetons expirés (ou illisibles)
function purgerJetons_() {
  const props = props_(), tout = props.getProperties(), now = Date.now();
  Object.keys(tout).forEach(k => {
    if (k.indexOf('TOK_') !== 0) return;
    let exp = 0;
    try { exp = Number(JSON.parse(tout[k]).exp); } catch (x) {}
    if (!(exp > now)) props.deleteProperty(k);
  });
}

// À exécuter à la main (ex. après un changement de mot de passe) : ferme toutes les sessions.
function deconnecterTout() {
  const props = props_();
  props.getKeys().forEach(k => { if (k.indexOf('TOK_') === 0) props.deleteProperty(k); });
}

// Plus de lecture en GET : rien de sensible ne doit passer dans l'URL.
function doGet() {
  return out({ error: 'Méthode non supportée : mets l’appli à jour.' });
}

// Corps JSON :
//   connexion   { action: 'login', k }        → { token, me, exp }   (exp en ms depuis 1970)
//   déconnexion { action: 'logout', t }       → { ok: true }
//   lecture     { action: 'sync', t }         → { ok, me, series: [{ id, d: 'AAAA-MM-JJ', u, e, w, r }],
//                                                 exercices: [{ n, g, c }] }
//   écriture    { action: 'batch', t, ops }   → { ok, results: [{ id, ok, error? }] }
//     ops : { op: 'add', s: { id, d, e, w, r } } | { op: 'update', id, d, w, r } | { op: 'delete', id }
//   Session invalide → { error, code: 'SESSION_EXPIREE' }
function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return out({ error: 'Requête invalide.' }); }

  if (d.action === 'login') {
    const a = auth_(d.k);
    if (a.error) return out(a);
    purgerJetons_();
    const token = Utilities.getUuid(), exp = Date.now() + SESSION_MS;
    props_().setProperty('TOK_' + token, JSON.stringify({ u: a.me, exp }));
    return out({ token, me: a.me, exp });
  }

  if (d.action === 'logout') {
    if (TOKEN_RE.test(String(d.t || ''))) props_().deleteProperty('TOK_' + d.t);
    return out({ ok: true });
  }

  const a = authToken_(d.t);
  if (a.error) return out(a);
  if (d.action === 'sync') return out(sync_(a.me));
  if (d.action === 'batch') return out(batch_(a.me, d.ops));
  return out({ error: 'Action inconnue : mets l’appli à jour.' });
}

// ---------- Onglet SERIES ----------

const ENTETES = ['Date', 'Participant', 'Exercice', 'Poids (kg)', 'Reps', '1RM estimé (kg)', 'ID', 'Modifié le'];
const NB_COL = ENTETES.length;
const LIGNE1 = 5;                               // 1re ligne d'exercice dans les onglets de profil
const ID_RE = /^[A-Za-z0-9-]{8,64}$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const OCCUPE = { error: 'Sheet occupé, réessaie dans un instant.' };

const est_ = (w, r) => Math.round((r <= 1 ? w : (w * (1 + r / 30) + w * 36 / (37 - r)) / 2) * 10) / 10;
const num_ = v => parseFloat(String(v).replace(',', '.'));
const profil_ = v => String(v || '').trim().toUpperCase();
const entier_ = (r, max) => Math.floor(r) === r && r >= 1 && r <= max;

// Valeurs valides selon la catégorie de l'exercice
function valeursOk_(c, w, r) {
  if (c === 'charge') return w > 0 && w < 10000 && entier_(r, 12);
  return w === 0 && entier_(r, c === 'duree' ? 86400 : 10000);
}

// ---------- Onglet EXERCICES (catalogue) ----------

// Catégorie lue dans le Sheet → 'charge' | 'reps' | 'duree'
function cat_(c) {
  const s = norm(c);
  return s.indexOf('dur') === 0 ? 'duree' : s.indexOf('sans') === 0 ? 'reps' : 'charge';
}

// Nom d'exercice comparé sans accents, casse, espaces multiples ni partie entre parenthèses :
// « Planche (secondes) » = « planche » = « Planche ».
const alias_ = s => norm(String(s).replace(/\([^)]*\)/g, ' ')).replace(/\s+/g, ' ').trim();

const ERR_ONGLET = 'Onglet EXERCICES manquant : lance creerOngletExercices dans Apps Script.';
const ERR_ABSENT = 'Exercice absent de l’onglet EXERCICES : ajoute-le dans le Sheet.';

// Catalogue : { existe, liste: [{ n, g, c }] (ordre du Sheet), cats: { alias: 'charge'|'reps'|'duree' } }
function catalogue_() {
  const sh = SpreadsheetApp.getActive().getSheetByName('EXERCICES'), liste = [], cats = {};
  if (!sh) return { existe: false, liste, cats };
  sh.getDataRange().getValues().slice(1).forEach(r => {
    const n = String(r[0] || '').trim();
    if (!n) return;
    const c = String(r[2] || '').trim() || 'Charge';
    liste.push({ n, g: String(r[1] || '').trim(), c });
    if (!(alias_(n) in cats)) cats[alias_(n)] = cat_(c);
  });
  return { existe: true, liste, cats };
}

// Catégorie d'un exercice (comparaison par alias_), ou null s'il est absent du catalogue
const catDe_ = (cats, e) => cats[alias_(e)] || null;

// Pour une écriture : { c } ou { error } (onglet manquant, exercice absent)
function categorie_(cat, e) {
  if (!cat.existe) return { error: ERR_ONGLET };
  const c = catDe_(cat.cats, e);
  return c ? { c } : { error: ERR_ABSENT };
}

// À exécuter une fois à la main : crée l'onglet EXERCICES avec le catalogue de départ.
function creerOngletExercices() {
  const ss = SpreadsheetApp.getActive();
  if (ss.getSheetByName('EXERCICES')) { Logger.log('L’onglet EXERCICES existe déjà : rien n’a été modifié.'); return; }
  const charge = {
    'Jambes': ['Squat', 'Front squat', 'Squat Smith machine', 'Squat bulgare', 'Hack squat', 'Presse à cuisses', 'Fentes haltères', 'Step-up haltères', 'RDL', 'Soulevé de terre', 'Soulevé de terre sumo', 'Good morning', 'Hip thrust barre', 'Hip thrust machine', 'Kickback poulie', 'Leg extension', 'Leg curl', 'Leg curl allongé', 'Abducteurs', 'Adducteurs machine', 'Mollets debout machine', 'Mollets assis machine', 'Mollets à la presse'],
    'Dos': ['Traction', 'Traction supination', 'Tirage vertical', 'Tirage vertical prise serrée', 'Tirage horizontal', 'Rowing', 'Rowing barre', 'Rowing haltère unilatéral', 'Rowing T-bar', 'Pull-over poulie', 'Shrugs haltères', 'Shrugs barre', 'Extension lombaires'],
    'Pecs': ['Développé couché', 'Développé couché haltères', 'Développé couché machine', 'Développé incliné haltères', 'Développé incliné barre', 'Développé incliné machine', 'Développé décliné barre', 'Chest press', 'Pec deck', 'Écarté haltères', 'Écarté poulie vis-à-vis', 'Pull-over haltère', 'Pompes lestées'],
    'Épaules': ['Développé militaire machine', 'Développé militaire haltères', 'Développé militaire barre', 'Développé militaire Smith machine', 'Développé Arnold', 'Élévations latérales', 'Élévation latérale poulie', 'Élévations frontales', 'Oiseau haltères', 'Oiseau machine', 'Revers fly', 'Face pull', 'Tirage menton', 'Butterfly haltères'],
    'Bras': ['Curl biceps haltères', 'Curl biceps barre', 'Curl biceps machine', 'Curl marteau haltères', 'Curl incliné haltères', 'Curl pupitre', 'Curl poulie basse', 'Curl poignets', 'Triceps poulie', 'Triceps poulie inversé', 'Triceps poulie barre', 'Extension triceps corde', 'Extension triceps nuque haltère', 'Barre au front', 'Développé couché prise serrée', 'Dips assis machine', 'Dips lestés', 'Kickback triceps']
  };
  const lignes = [['Exercice', 'Groupe', 'Catégorie']];
  Object.keys(charge).forEach(g => charge[g].forEach(n => lignes.push([n, g, 'Charge'])));
  ['Crunch', 'Crunch inversé', 'Sit-up', 'Bicycle crunch', 'Russian twist', 'Relevé de jambes allongé',
   'Relevé de genoux suspendu', 'Relevé de jambes suspendu', 'Roue abdominale'].forEach(n => lignes.push([n, 'Abdos', 'Sans poids']));
  ['Planche', 'Planche latérale', 'Hollow body'].forEach(n => lignes.push([n, 'Abdos', 'Durée']));
  const sh = ss.insertSheet('EXERCICES');
  sh.getRange(1, 1, lignes.length, 3).setValues(lignes);
  sh.setFrozenRows(1);
  Logger.log((lignes.length - 1) + ' exercices ajoutés.');
}
const p2_ = n => ('0' + n).slice(-2);

// Onglet SERIES (créé au besoin, en-têtes G/H ajoutés au besoin)
function feuilleSeries_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName('SERIES');
  if (!sh) { sh = ss.insertSheet('SERIES'); sh.appendRow(ENTETES); return sh; }
  const h = sh.getRange(1, 7, 1, 2).getValues()[0];
  if (h[0] !== ENTETES[6] || h[1] !== ENTETES[7]) sh.getRange(1, 7, 1, 2).setValues([ENTETES.slice(6)]);
  return sh;
}

// Cellule de date → 'AAAA-MM-JJ' ('' si illisible). Accepte une date, ou un texte AAAA-MM-JJ / JJ/MM/AAAA.
function ymd_(v) {
  if (v instanceof Date) return isNaN(v) ? '' : Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const s = String(v || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + p2_(m[2]) + '-' + p2_(m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + p2_(m[2]) + '-' + p2_(m[1]);
  return '';
}

// 'AAAA-MM-JJ' valide ?
function dateOk_(s) {
  const m = DATE_RE.exec(String(s || ''));
  if (!m) return false;
  const d = new Date(+m[1], m[2] - 1, +m[3]);
  return d.getMonth() === m[2] - 1 && d.getDate() === +m[3];
}
// 'AAAA-MM-JJ' → date à midi (fuseau du script), pour éviter tout décalage de jour
const versDate_ = s => { const m = DATE_RE.exec(s); return new Date(+m[1], m[2] - 1, +m[3], 12); };

// Donne un ID aux lignes qui n'en ont pas (v = getDataRange().getValues(), modifié sur place).
// À appeler sous verrou. Renvoie le nombre d'ID créés.
function donnerIds_(sh, v) {
  let n = 0;
  const col = [];
  for (let i = 1; i < v.length; i++) {
    const row = v[i];
    while (row.length < NB_COL) row.push('');
    if (!row[6] && (row[1] || row[2])) { row[6] = Utilities.getUuid(); n++; }
    col.push([row[6]]);
  }
  if (n) sh.getRange(2, 7, col.length, 1).setValues(col);
  return n;
}

// Ligne de SERIES → { id, d, u, e, w, r } ou null si incomplète / incohérente avec la catégorie.
// En lecture, un exercice absent du catalogue n'est pas écarté : sa catégorie est déduite du poids.
function versSerie_(row, cats) {
  const id = String(row[6] || ''), d = ymd_(row[0]), u = profil_(row[1]), e = String(row[2] || '').trim();
  const w = num_(row[3]) || 0, r = parseInt(row[4], 10);
  const c = catDe_(cats, e) || (w > 0 ? 'charge' : 'reps');
  if (!id || !d || USERS.indexOf(u) < 0 || !e || !valeursOk_(c, w, r)) return null;
  return { id, d, u, e, w, r };
}

// À exécuter une fois à la main : donne un ID aux lignes existantes de SERIES.
function migrerSeries() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = feuilleSeries_();
    const n = donnerIds_(sh, sh.getDataRange().getValues());
    Logger.log(n + ' ligne(s) ont reçu un ID.');
  } finally { lock.releaseLock(); }
}

// Toutes les séries de tous les profils, en une lecture
function sync_(me) {
  const sh = feuilleSeries_();
  let v = sh.getDataRange().getValues();
  if (v.slice(1).some(r => !r[6] && (r[1] || r[2]))) {   // lignes sans ID (saisies à la main, ou avant migration)
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(20000)) return OCCUPE;
    try { v = sh.getDataRange().getValues(); donnerIds_(sh, v); } finally { lock.releaseLock(); }
  }
  const cat = catalogue_(), series = [];
  for (let i = 1; i < v.length; i++) { const s = versSerie_(v[i], cat.cats); if (s) series.push(s); }
  return { ok: true, me, series, exercices: cat.liste };
}

// Applique les opérations dans l'ordre, sous verrou, puis met à jour les onglets de profil
function batch_(me, ops) {
  if (!Array.isArray(ops) || ops.length > 500) return { error: 'Requête invalide.' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return OCCUPE;
  try {
    const sh = feuilleSeries_();
    const v = sh.getDataRange().getValues();
    donnerIds_(sh, v);

    // lignes : { row: [A..H], n: n° de ligne (0 = nouvelle), mod, del }
    const lignes = [], parId = {}, touches = {}, now = new Date();
    for (let i = 1; i < v.length; i++) {
      const L = { row: v[i].slice(0, NB_COL), n: i + 1 };
      lignes.push(L);
      if (L.row[6]) parId[L.row[6]] = L;
    }
    const touche = e => { touches[norm(e)] = String(e).trim(); };
    const cat = catalogue_();
    const refus = 'Modification refusée : ta session ne donne accès qu’au profil ' + me + '.';

    const results = ops.map(op => {
      op = op || {};
      const s = op.s || {}, id = String((op.op === 'add' ? s.id : op.id) || '');
      const ko = error => ({ id, ok: false, error });
      if (!ID_RE.test(id)) return ko('Identifiant invalide.');
      if (op.u != null && op.u !== me) return ko(refus);
      const L = parId[id];

      if (op.op === 'add') {
        if (L) return { id, ok: true };                 // déjà présent : ignoré (idempotence)
        const e = String(s.e || '').trim(), w = Number(s.w), r = Number(s.r);
        if (!e || e.length > 100) return ko('Valeurs invalides.');
        const k = categorie_(cat, e);
        if (k.error) return ko(k.error);
        const c = k.c;
        if (!dateOk_(s.d) || !valeursOk_(c, w, r)) return ko('Valeurs invalides.');
        const N = { row: [versDate_(s.d), me, e, w, r, c === 'charge' ? est_(w, r) : '', id, now], n: 0 };
        lignes.push(N);
        parId[id] = N;
        touche(e);
        return { id, ok: true };
      }

      if (op.op === 'update' || op.op === 'delete') {
        if (!L) return op.op === 'delete' ? { id, ok: true } : ko('Série introuvable (supprimée ailleurs ?).');
        if (profil_(L.row[1]) !== me) return ko(refus);
        if (op.op === 'delete') { L.del = true; delete parId[id]; touche(L.row[2]); return { id, ok: true }; }
        const w = Number(op.w), r = Number(op.r);
        const k = categorie_(cat, L.row[2]);
        if (k.error) return ko(k.error);
        const c = k.c;
        if (!dateOk_(op.d) || !valeursOk_(c, w, r)) return ko('Valeurs invalides.');
        L.row[0] = versDate_(op.d); L.row[3] = w; L.row[4] = r; L.row[5] = c === 'charge' ? est_(w, r) : ''; L.row[7] = now;
        L.mod = true;
        touche(L.row[2]);
        return { id, ok: true };
      }

      return ko('Opération inconnue.');
    });

    // Écritures : modifications en place, suppressions (de bas en haut), ajouts tout en bas
    lignes.filter(L => L.n && L.mod && !L.del).forEach(L => sh.getRange(L.n, 1, 1, NB_COL).setValues([L.row]));
    lignes.filter(L => L.n && L.del).sort((a, b) => b.n - a.n).forEach(L => {
      try { sh.deleteRow(L.n); } catch (x) { sh.getRange(L.n, 1, 1, NB_COL).clearContent(); }  // dernière ligne non figée
    });
    const nv = lignes.filter(L => !L.n && !L.del).map(L => L.row);
    if (nv.length) sh.getRange(sh.getLastRow() + 1, 1, nv.length, NB_COL).setValues(nv);

    majOnglet_(me, touches, lignes.filter(L => !L.del));
    return { ok: true, results };
  } finally { lock.releaseLock(); }
}

// Recopie la dernière série (par date) de chaque exercice touché en colonnes B/C de l'onglet du profil
// (B = poids, 0 pour Sans poids / Durée ; C = reps ou secondes). touches : { nomNormalisé: nom }.
// Jamais d'insertion ni de tri : un exercice absent est ajouté en bas.
function majOnglet_(u, touches, lignes) {
  const cles = Object.keys(touches);
  if (!cles.length) return;
  const sh = SpreadsheetApp.getActive().getSheetByName(u);
  if (!sh) return;
  const der = sh.getLastRow();
  const col = der >= LIGNE1 ? sh.getRange(LIGNE1, 1, der - LIGNE1 + 1, 1).getValues().map(x => x[0]) : [];
  const noms = col.map(norm), alias = col.map(alias_);
  let bas = Math.max(der, LIGNE1 - 1);

  cles.forEach(ne => {
    // Dernière série par date ; à date égale, la plus récemment modifiée, puis la plus basse dans SERIES
    let best = null, bd = '', bt = 0;
    lignes.forEach(L => {
      const r = L.row;
      if (profil_(r[1]) !== u || norm(r[2]) !== ne) return;
      const d = ymd_(r[0]), t = r[7] instanceof Date ? r[7].getTime() : 0, w = num_(r[3]) || 0, rp = parseInt(r[4], 10);
      if (!d || !(w >= 0) || !(rp >= 1)) return;
      if (!best || d > bd || (d === bd && t >= bt)) { best = [w, rp]; bd = d; bt = t; }
    });

    let i = noms.indexOf(ne);                       // nom exact (sans accents ni casse)…
    if (i < 0) i = alias.indexOf(alias_(ne));        // …sinon sans la partie entre parenthèses
    if (i >= 0) {
      const rg = sh.getRange(LIGNE1 + i, 2, 1, 2);
      if (best) rg.setValues([best]); else rg.clearContent();
    } else if (best) {
      bas++;
      sh.getRange(bas, 1, 1, 3).setValues([[touches[ne], best[0], best[1]]]);
      noms[bas - LIGNE1] = ne;
      alias[bas - LIGNE1] = alias_(ne);
    }
  });
}

// Photo mensuelle de PERFORMANCE dans HISTORIQUE.
function snapshotMensuel() {
  const ss = SpreadsheetApp.getActive();
  const perf = ss.getSheetByName('PERFORMANCE');
  const hist = ss.getSheetByName('HISTORIQUE');
  const veille = new Date(new Date().getTime() - 24 * 3600 * 1000);
  const lignes = perf.getRange('A2:E29').getValues()
    .map(r => [veille, r[0], r[1], r[2], r[3], r[4]]);
  hist.getRange(hist.getLastRow() + 1, 1, lignes.length, 6).setValues(lignes);
}

function installerDeclencheur() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('snapshotMensuel').timeBased().onMonthDay(1).atHour(6).create();
}
