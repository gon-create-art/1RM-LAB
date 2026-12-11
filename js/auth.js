// Connexion / déconnexion. Chaque profil a son mot de passe, vérifié par le Apps Script (action
// 'login'), qui renvoie le profil propriétaire (ME) et un jeton de session valable 24 h.
// Le jeton (S.tk), son expiration (S.tkExp) et le profil (S.me) sont gardés dans le localStorage :
// un rechargement de la page ne redemande pas le mot de passe. Le mot de passe n'est jamais stocké.
// Tous les profils sont lisibles, seul ME est modifiable.

async function unlock(pw) {
  const e = $('#ge');
  e.textContent = '';
  if (!MC) { e.textContent = 'L’URL du script n’est pas configurée (js/config.js).'; return; }
  let x;
  try { x = await login(pw); } catch (err) { e.textContent = 'Connexion impossible : vérifie ton réseau.'; return; }
  if (x.error) { e.textContent = x.error; return; }
  if (!x.token || U.indexOf(x.me) < 0) { e.textContent = 'Réponse inattendue du script : mets-le à jour.'; return; }
  S.tk = x.token;
  S.tkExp = Number(x.exp) || Date.now() + 864e5;
  S.me = x.me;
  S.u = x.me;  // on arrive sur son propre profil
  save();
  enter();
}

// Session valide (jeton présent, non expiré) → ouvre l'appli sans appel réseau
const hasSession = () => !!S.tk && S.tkExp > Date.now() && U.indexOf(S.me) >= 0;

function enter() {
  ME = S.me;
  $('#gt').hidden = true;
  $('#gp').value = '';
  R();
  initSheet();
}

// Oublie la session locale (la file hors ligne S.q est conservée)
function clearSession() {
  delete S.tk;
  delete S.tkExp;
  delete S.me;
  save();
}

// Bouton 🔒 : prévient le script (sans attendre ni bloquer en cas d'échec), puis verrouille
function logout() {
  if (MC && S.tk) post({ action: 'logout', t: S.tk }).catch(() => {});
  clearSession();
  lock();
}

// Le script a refusé le jeton
function expire() {
  clearSession();
  lock();
  const m = 'Session expirée, reconnecte-toi.';
  $('#ge').textContent = m;
  tip(m);
}

function lock() {
  ME = '';
  ind();
  $('#ov').innerHTML = '';
  $('#gt').hidden = false;
  setTimeout(() => $('#gp').focus(), 50);
}
