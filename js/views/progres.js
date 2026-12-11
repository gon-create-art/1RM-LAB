// Onglet « Progrès » : courbe, statistiques et tableau mois par mois de l'exercice choisi (S.p),
// puis le navigateur d'exercices (js/browser.js) pour en choisir un autre (ou TOTAL).
// Unité selon l'exercice : 1RM (kg), max de reps ou durée max. TOTAL = exercices « Avec charge ».

function prog() {
  const c = S.p === 'TOTAL' ? 'charge' : kind(S.p);
  const mm = series(S.p), ms = months(), v = ms.map(k => mm[k]).filter(x => x != null);
  const sg = x => (x > 0 ? '+' : '') + fmt(x, c);

  let o = `<h2 class="pt">${S.p === 'TOTAL' ? 'TOTAL · exercices avec charge' : esc(S.p)} <small>${c === 'charge' ? (S.p === 'TOTAL' ? 'somme des 1RM' : '1RM estimé') : c === 'reps' ? 'max de répétitions' : 'durée max'}</small></h2>`;

  const evo = v.length > 1 ? v[v.length - 1] - v[0] : 0;
  o += `<div class="card">${chart(mm, ms, c)}</div><div class="st">`
    + `<div><b>${v.length ? fmt(Math.max(...v), c) : '—'}</b><span>Meilleur</span></div>`
    + `<div><b>${v.length ? fmt(v[v.length - 1], c) : '—'}</b><span>Dernier</span></div>`
    + `<div><b class="${evo > 0 ? 'up' : evo < 0 ? 'dn' : ''}">${sg(evo)}</b><span>Évolution</span></div></div>`;

  let prev = null;
  const rows = ms.map(k => {
    const x = mm[k];
    let d = '';
    if (x != null) {
      if (prev != null) { const e = x - prev; d = `<small class="${e >= 0 ? 'up' : 'dn'}"> ${e >= 0 ? '+' : ''}${fmt(e, c)}</small>`; }
      prev = x;
    }
    return `<div class="mr"><span>${ml(k)}</span><span>${x != null ? '<b>' + fmt(x, c) + '</b>' + d : '<span class="mu">—</span>'}</span></div>`;
  });
  return o + '<h3>Mois par mois</h3>' + rows.reverse().join('') + '<h3>Choisir un exercice</h3>' + browser('p');
}
