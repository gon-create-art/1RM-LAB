// Calculs : 1RM, records, séries mensuelles, disques, formats selon la catégorie.
//   charge : poids + reps (1 à 12) → référence = 1RM estimé (kg)
//   reps   : reps seules (w = 0)   → référence = max de reps
//   duree  : secondes (w = 0)      → référence = durée max (s)

// 1RM estimé : moyenne des formules d'Epley et de Brzycki
const est = (w, r) => r <= 1 ? w : (w * (1 + r / 30) + w * 36 / (37 - r)) / 2;

// Catégorie d'un exercice (nom exact, sinon alias ; inconnu du catalogue : « charge »)
const kind = n => (AN[n] || ANA[alias(n)] || {}).c || 'charge';

// Valeur de référence d'une série : 1RM estimé (charge), sinon reps ou secondes
const val = (o, c) => c === 'charge' ? est(o.w, o.r) : o.r;

// Série valide pour la catégorie ?
const okv = (c, w, r) => Number.isInteger(r) && (c === 'charge'
  ? w > 0 && w < 10000 && r >= 1 && r <= 12
  : w === 0 && r >= 1 && r <= (c === 'duree' ? 86400 : 10000));

// Meilleure référence du profil actif pour un exercice (1RM, max de reps ou durée max)
const best = n => { const c = kind(n); return L().filter(o => o.e === n).reduce((m, o) => Math.max(m, val(o, c)), 0); };

// Total des 1RM : exercices « Avec charge » uniquement
const total = () => A.filter(a => a.c === 'charge').reduce((s, a) => s + best(a.n), 0);

// Meilleure référence par mois { 'AAAA-MM': valeur } pour un exercice,
// ou somme des meilleurs 1RM des exercices « Avec charge » si n === 'TOTAL'
function series(n) {
  const mm = {}, ex = {}, c = kind(n);
  L().forEach(o => {
    const k = o.d.slice(0, 7);
    if (n === 'TOTAL') {
      if (kind(o.e) !== 'charge') return;
      ex[k] = ex[k] || {};
      ex[k][o.e] = Math.max(ex[k][o.e] || 0, est(o.w, o.r));
    } else if (o.e === n) mm[k] = Math.max(mm[k] || 0, val(o, c));
  });
  if (n === 'TOTAL') for (const k in ex) mm[k] = Object.values(ex[k]).reduce((a, b) => a + b, 0);
  return mm;
}

// 12 derniers mois (au plus) depuis la première série jusqu'au mois courant
function months() {
  const c = today().slice(0, 7);
  const s = L().reduce((m, o) => o.d.slice(0, 7) < m ? o.d.slice(0, 7) : m, c);
  const r = [];
  let y = +s.slice(0, 4), m = +s.slice(5);
  for (;;) {
    const k = y + '-' + p2(m);
    r.push(k);
    if (k >= c) break;
    if (++m > 12) { m = 1; y++; }
  }
  return r.slice(-12);
}

// Disques à mettre de chaque côté d'une barre de 20 kg
function plates(w) {
  let x = (w - 20) / 2;
  if (x < 0) return 'moins que la barre';
  const o = [];
  [25, 20, 15, 10, 5, 2.5, 1.25].forEach(p => {
    const n = Math.floor(x / p + 1e-9);
    if (n) { o.push(n + ' × ' + p); x -= n * p; }
  });
  return o.join(' + ') || 'barre seule';
}

// Formats : durée en secondes (m:ss au-delà de 60 s), valeur courte (sans unité sauf durée), valeur complète
const UNIT = { charge: 'kg', reps: 'reps', duree: 's' };
const dur = s => { s = Math.round(Math.abs(s)); return s > 60 ? Math.floor(s / 60) + ':' + p2(s % 60) : s + ' s'; };
const fv = (v, c) => c === 'charge' ? f(v) : c === 'duree' ? dur(v) : f(v);
const fmt = (v, c) => c === 'duree' ? (v < 0 ? '−' : '') + dur(v) : f(v) + ' ' + (c === 'reps' ? (Math.abs(v) > 1 ? 'reps' : 'rep') : 'kg');
