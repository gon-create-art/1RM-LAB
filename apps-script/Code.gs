/**
 * 1RM Lab : pont entre l'appli web et le Google Sheet.
 *
 * SÉCURITÉ
 * - Un mot de passe par profil, stocké dans les Propriétés du script (jamais dans ce code).
 * - Lecture : n'importe quel mot de passe valide permet de lire tous les profils.
 * - Écriture : uniquement sur le profil auquel appartient le mot de passe.
 * - Après MAX_ECHECS mots de passe faux, tout est bloqué pendant BLOCAGE_S secondes.
 * - Tout passe en POST : le mot de passe n'apparaît jamais dans une URL.
 *
 * INSTALLATION (une seule fois) :
 * 1. Dans le Sheet : Extensions > Apps Script. Remplace tout le code par ce fichier.
 * 2. Paramètres du projet (roue dentée) > Propriétés du script > ajouter :
 *      PWD_DYLAN, PWD_ION, PWD_KEVIN, PWD_SAMUEL
 *    avec un mot de passe différent pour chacun (le script refuse s'ils ne sont pas uniques).
 * 3. Déployer > Nouveau déploiement > type « Application Web ».
 *    Exécuter en tant que : Moi. Qui a accès : Tout le monde. Autorise, puis copie l'URL (finit par /exec).
 * 4. Dans l'appli, mets cette URL dans js/config.js (champ API).
 * 5. Exécute une fois la fonction installerDeclencheur (photo mensuelle dans HISTORIQUE).
 *
 * Après une modification de ce code : Déployer > Gérer les déploiements > crayon > Nouvelle version
 * (garde la même URL).
 */
const USERS = ['DYLAN', 'ION', 'KEVIN', 'SAMUEL'];
const MAX_ECHECS = 10;
const BLOCAGE_S = 900;

const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

// { PROFIL: motDePasse } lus dans les Propriétés du script
function motsDePasse_() {
  const props = PropertiesService.getScriptProperties();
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

// Plus de lecture en GET : le mot de passe ne doit pas passer dans l'URL.
function doGet() {
  return out({ error: 'Méthode non supportée : mets l’appli à jour.' });
}

// Corps JSON :
//   lecture  { action: 'read', k, u }        → { me, values }
//   écriture { k, u, n, w, r, d }            → { ok: true }
function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return out({ error: 'Requête invalide.' }); }

  const a = auth_(d.k);
  if (a.error) return out(a);
  if (USERS.indexOf(d.u) < 0) return out({ error: 'Profil inconnu.' });
  const sh = SpreadsheetApp.getActive().getSheetByName(d.u);

  if (d.action === 'read') return out({ me: a.me, values: sh.getRange('A5:C85').getValues() });

  if (d.u !== a.me) return out({ error: 'Modification refusée : ton mot de passe ne donne accès qu’au profil ' + a.me + '.' });
  const w = Number(d.w), r = Number(d.r);
  if (!(w > 0 && r >= 1 && r <= 12)) return out({ error: 'Valeurs invalides.' });
  const names = sh.getRange('A5:A85').getValues();
  for (let i = 0; i < names.length; i++) {
    if (norm(names[i][0]) === norm(d.n)) {
      sh.getRange(5 + i, 2, 1, 2).setValues([[w, r]]);
      log_(d.d, d.u, d.n, w, r);
      return out({ ok: true });
    }
  }
  return out({ error: 'Exercice introuvable dans le Sheet.' });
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

// Historique complet : une ligne par série dans l'onglet SERIES (créé automatiquement).
function log_(dt, u, n, w, r) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName('SERIES');
  if (!sh) {
    sh = ss.insertSheet('SERIES');
    sh.appendRow(['Date', 'Participant', 'Exercice', 'Poids (kg)', 'Reps', '1RM estimé (kg)']);
  }
  const m = r <= 1 ? w : (w * (1 + r / 30) + w * 36 / (37 - r)) / 2;
  sh.appendRow([dt ? new Date(dt + 'T12:00:00') : new Date(), u, n, w, r, Math.round(m * 10) / 10]);
}
