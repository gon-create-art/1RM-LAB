// État de l'appli (sauvegardé dans localStorage sous la clé 'rm1') et petits utilitaires.
//   S.u  profil actif           S.v  onglet actif (h=exercices, l=planning, s=séance, p=progrès)
//   S.l  séries par profil      S.p  exercice affiché dans Progrès
//   S.s  séance en cours        S.pl planning de la semaine
//   S.q  file d'attente hors ligne   S.h hash du mot de passe   S.t thème

let S = {};
try { S = JSON.parse(localStorage.getItem('rm1')) || {}; } catch (e) {}
S.u = S.u || U[0];
S.l = S.l || {};
S.v = S.v || 'h';
S.p = S.p || 'Squat';

let q = '';   // texte de recherche
let cur = 0;  // index (dans A) de l'exercice ouvert

const $ = s => document.querySelector(s);
const save = () => { try { localStorage.setItem('rm1', JSON.stringify(S)); } catch (e) {} };

// Séries du profil actif : [{ d: 'AAAA-MM-JJ', e: exercice, w: poids, r: reps }]
const L = () => S.l[S.u] = S.l[S.u] || [];

// Formatage
const rd = x => Math.round(x * 2) / 2;  // arrondi au 0,5 kg
const f = x => (+x).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const p2 = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const ml = k => new Date(+k.slice(0, 4), +k.slice(5) - 1, 1).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
