// Courbe SVG de l'évolution du 1RM (ou du max de reps / de la durée max).
//   mm : { 'AAAA-MM': valeur }   ms : liste des mois à afficher   c : catégorie (unité)

function chart(mm, ms, c) {
  c = c || 'charge';
  const pts = ms.map((k, i) => ({ i, v: mm[k] })).filter(p => p.v != null);
  if (!pts.length) return '<p class="mu">Aucune série enregistrée pour cet exercice.</p>';

  let lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v));
  if (hi - lo < 1) { lo -= 1; hi += 1; }
  const pd = (hi - lo) * .18; lo -= pd; hi += pd;

  const W = 320, H = 170, l = 38, r = 12, t = 22, b = 26, n = ms.length;
  const X = i => l + (n < 2 ? (W - l - r) / 2 : i * (W - l - r) / (n - 1));
  const Y = v => t + (hi - v) * (H - t - b) / (hi - lo);

  const d = pts.map((p, j) => (j ? 'L' : 'M') + X(p.i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('');
  const ar = d + 'L' + X(pts[pts.length - 1].i).toFixed(1) + ' ' + (H - b) + 'L' + X(pts[0].i).toFixed(1) + ' ' + (H - b) + 'Z';

  // Lignes de grille + graduations
  let g = `<text class="tx" x="${l - 6}" y="10" text-anchor="end">${UNIT[c]}</text>`;
  for (let j = 0; j < 3; j++) {
    const v = lo + (hi - lo) * j / 2, y = Y(v).toFixed(1);
    g += `<line class="gl" x1="${l}" x2="${W - r}" y1="${y}" y2="${y}"/><text class="tx" x="${l - 6}" y="${(+y + 3).toFixed(1)}" text-anchor="end">${Math.round(v)}</text>`;
  }

  // Libellés des mois (6 au plus)
  const st = Math.ceil(n / 6);
  let lb = '';
  ms.forEach((k, i) => {
    if (i % st === 0 || i === n - 1) lb += `<text class="tx" x="${X(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${ml(k)}</text>`;
  });

  const dots = pts.map(p => `<circle class="dt" cx="${X(p.i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="4"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${c === 'charge' ? 'Évolution du 1RM (kg)' : c === 'reps' ? 'Évolution du max de répétitions' : 'Évolution de la durée max (s)'}">${g}<path class="ar" d="${ar}"/><path class="ln" d="${d}"/>${dots}${lb}</svg>`;
}
