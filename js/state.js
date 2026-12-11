// État de l'appli (sauvegardé dans localStorage sous la clé 'rm1') et petits utilitaires.
//   S.u  profil actif           S.v  onglet actif (h=exercices, l=planning, s=séance, p=progrès)
//   S.l  séries par profil : { PROFIL: [{ id, d: 'AAAA-MM-JJ', e: exercice, w: poids, r: reps }] }, triées par date
//   S.p  exercice affiché dans Progrès   S.s séance en cours   S.pl planning de la semaine
//   S.q  opérations pas encore envoyées au Sheet : { op: 'add'|'update'|'delete', u, … } (voir js/sync.js)
//   S.rej opérations refusées par le Sheet, avec l'erreur reçue (err) : la série reste affichée,
//        marquée « non synchronisée » ; nouvel essai par le bouton ⇅ ou en modifiant la série
//   S.t  thème   S.k catégorie affichée (charge, reps, duree), commune aux 4 onglets
//   S.pd jour choisi dans Planning (0 = lundi)
//   S.cat catalogue reçu du Sheet (onglet EXERCICES) : [{ n, g, c }]
//   S.tk jeton de session   S.tkExp son expiration (ms)   S.me profil de la session

let S = {};
try { S = JSON.parse(localStorage.getItem('rm1')) || {}; } catch (e) {}
S.u = S.u || U[0];
S.l = S.l || {};
S.v = S.v || 'h';
S.p = S.p || 'Squat';
S.k = ['charge', 'reps', 'duree'].indexOf(S.k) >= 0 ? S.k : 'charge';
S.q = Array.isArray(S.q) ? S.q : [];
S.rej = Array.isArray(S.rej) ? S.rej : [];
S.pd = S.pd >= 0 && S.pd <= 6 ? S.pd : (new Date().getDay() + 6) % 7;
delete S.h;  // ancien hash du mot de passe : plus jamais stocké

let cur = 0;  // index (dans A) de l'exercice ouvert

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const save = () => { try { localStorage.setItem('rm1', JSON.stringify(S)); } catch (e) {} };

// Séries du profil actif
const L = () => S.l[S.u] = S.l[S.u] || [];

// Tri par date (stable : à date égale, l'ordre de saisie est gardé)
const srt = l => l.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);

// Identifiant unique d'une série (UUID v4)
function uid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  const b = new Uint8Array(16);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.random() * 256 | 0;
  b[6] = b[6] & 15 | 64;
  b[8] = b[8] & 63 | 128;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
}

// Migration (une seule fois) des séries d'avant la synchro par ID : elles reçoivent un id et une
// marque m, retirée au premier sync (voir merge() dans js/sync.js). m = 2 : la série était dans
// l'ancienne file hors ligne (jamais arrivée dans le Sheet).
(() => {
  const old = S.q.filter(o => !o.op);  // ancienne file { u, n, w, r, d } : séries déjà présentes dans S.l
  S.q = S.q.filter(o => o.op);
  let ch = old.length > 0;
  for (const u in S.l) {
    (S.l[u] || []).forEach(o => {
      if (o.id) return;
      o.id = uid();
      o.m = old.some(x => x.u === u && x.n === o.e && +x.w === o.w && +x.r === o.r && x.d === o.d) ? 2 : 1;
      ch = true;
    });
    srt(S.l[u] || []);
  }
  if (ch) save();
})();

// Formatage
const rd = x => Math.round(x * 2) / 2;  // arrondi au 0,5 kg
const f = x => (+x).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const p2 = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Nom d'exercice comparé sans accents, casse, espaces multiples ni partie entre parenthèses
const alias = s => norm(String(s).replace(/\([^)]*\)/g, ' ')).replace(/\s+/g, ' ').trim();
const ml = k => new Date(+k.slice(0, 4), +k.slice(5) - 1, 1).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
