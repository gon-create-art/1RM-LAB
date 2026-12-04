// Calculs : 1RM, records, séries mensuelles, disques.

// 1RM estimé : moyenne des formules d'Epley et de Brzycki
const est = (w, r) => r <= 1 ? w : (w * (1 + r / 30) + w * 36 / (37 - r)) / 2;

// Meilleur 1RM estimé du profil actif pour un exercice
const best = n => L().filter(o => o.e === n).reduce((m, o) => Math.max(m, est(o.w, o.r)), 0);

// Meilleur 1RM par mois { 'AAAA-MM': kg } pour un exercice, ou somme des meilleurs si n === 'TOTAL'
function series(n) {
  const mm = {}, ex = {};
  L().forEach(o => {
    const k = o.d.slice(0, 7), v = est(o.w, o.r);
    if (n === 'TOTAL') { ex[k] = ex[k] || {}; ex[k][o.e] = Math.max(ex[k][o.e] || 0, v); }
    else if (o.e === n) mm[k] = Math.max(mm[k] || 0, v);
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
