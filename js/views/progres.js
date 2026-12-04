// Onglet « Progrès » : courbe, statistiques et tableau mois par mois.

function prog() {
  const mm = series(S.p), ms = months(), v = ms.map(k => mm[k]).filter(x => x != null);

  let o = `<select id="ps"><option value="TOTAL"${S.p === 'TOTAL' ? ' selected' : ''}>TOTAL (tous les exercices)</option>`;
  for (const g in G) o += `<optgroup label="${g}">` + G[g].map(n => `<option${n === S.p ? ' selected' : ''}>${n}</option>`).join('') + '</optgroup>';
  o += '</select>';

  const evo = v.length > 1 ? v[v.length - 1] - v[0] : 0;
  o += `<div class="card">${chart(mm, ms)}</div><div class="st">`
    + `<div><b>${v.length ? f(Math.max(...v)) : '—'}</b><span>Meilleur (kg)</span></div>`
    + `<div><b>${v.length ? f(v[v.length - 1]) : '—'}</b><span>Dernier (kg)</span></div>`
    + `<div><b class="${evo > 0 ? 'up' : evo < 0 ? 'dn' : ''}">${evo > 0 ? '+' : ''}${f(evo)}</b><span>Évolution (kg)</span></div></div>`;

  let prev = null;
  const rows = ms.map(k => {
    const x = mm[k];
    let d = '';
    if (x != null) {
      if (prev != null) { const e = x - prev; d = `<small class="${e >= 0 ? 'up' : 'dn'}"> ${e >= 0 ? '+' : ''}${f(e)}</small>`; }
      prev = x;
    }
    return `<div class="mr"><span>${ml(k)}</span><span>${x != null ? '<b>' + f(x) + ' kg</b>' + d : '<span class="mu">—</span>'}</span></div>`;
  });
  return o + '<h3>Mois par mois</h3>' + rows.reverse().join('');
}
