// Écran de verrouillage. Chaque profil a son mot de passe, vérifié par le Apps Script,
// qui renvoie le profil propriétaire (ME). Tous les profils sont lisibles, seul ME est modifiable.
// Le hash du dernier mot de passe validé (S.h) et son profil (S.me) permettent de déverrouiller hors ligne.

async function sha(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

async function unlock(pw) {
  const e = $('#ge');
  e.textContent = '';
  if (!MC) { e.textContent = 'L’URL du script n’est pas configurée (js/config.js).'; return; }
  let me;
  try {
    const x = await read(pw, U[0]);
    if (x.error) { e.textContent = x.error; return; }
    me = x.me;
  } catch (err) {
    if (!(S.h && S.me && S.h === await sha(pw))) { e.textContent = 'Connexion impossible : vérifie ton réseau.'; return; }
    me = S.me;
  }
  if (U.indexOf(me) < 0) { e.textContent = 'Réponse inattendue du script : mets-le à jour.'; return; }
  KEY = pw;
  ME = me;
  S.h = await sha(pw);
  S.me = me;
  S.u = me;  // on arrive sur son propre profil
  save();
  $('#gt').hidden = true;
  $('#gp').value = '';
  R();
  initSheet();
}

function lock() {
  KEY = '';
  ME = '';
  $('#ov').innerHTML = '';
  $('#gt').hidden = false;
  setTimeout(() => $('#gp').focus(), 50);
}
