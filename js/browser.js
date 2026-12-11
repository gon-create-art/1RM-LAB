// Navigateur d'exercices commun aux 4 onglets : 3 boutons de catégorie (S.k, partagée),
// recherche, et un bloc repliable par groupe. Chaque onglet (mode) a sa recherche et ses
// groupes ouverts, gardés en mémoire pendant la session seulement : tout est fermé au chargement.
//   mode : 'h' Exercices · 's' Séance · 'l' Planning · 'p' Progrès
// Pendant une recherche, les groupes qui ont un résultat sont ouverts, sauf ceux refermés à la
// main (fermés, vidé à chaque frappe).

const BR = {};
const brs = m => BR[m] = BR[m] || { q: '', open: new Set(), shut: new Set() };

// Ce que fait chaque mode : info à droite d'une ligne, ligne mise en avant, action possible ?
const BRM = {
  h: { info: a => { const b = best(a.n); return b ? fmt(b, a.c) : '—'; }, act: () => true },
  s: { info: a => inSeance(a.n) ? '✓' : '', act: () => canEdit() },
  l: { info: a => inPlan(a.n) ? '✓' : '', act: () => canEdit() },
  p: { info: a => { const b = best(a.n); return b ? fmt(b, a.c) : '—'; }, on: a => a.n === S.p, act: () => true }
};

// HTML complet : catégories + (bouton TOTAL en Progrès) + recherche + liste
function browser(mode) {
  const k = S.k;
  return `<div class="seg" role="tablist">${CATS.map(([c, lb]) => `<button data-k="${c}" role="tab" aria-selected="${c === k}"${c === k ? ' class="on"' : ''}>${lb}</button>`).join('')}</div>`
    + `<input id="q" class="sr" type="search" placeholder="Rechercher un exercice…" value="${esc(brs(mode).q)}" autocomplete="off">`
    + (mode === 'p' && k === 'charge' ? `<button class="row tot${S.p === 'TOTAL' ? ' on' : ''}" data-tot="1"><span>TOTAL (exercices avec charge)</span><em>${f(total())} kg</em></button>` : '')
    + `<div id="lst">${brList(mode)}</div>`;
}

// Liste seule (re-rendue pendant la frappe, sans toucher au reste de l'onglet)
function brList(mode) {
  const st = brs(mode), qq = norm(st.q.trim()), M = BRM[mode], ok = M.act();
  let h = '';
  grp(S.k).forEach(([g, l]) => {
    const r = qq ? l.filter(a => norm(a.n).includes(qq)) : l;
    if (!r.length) return;
    const key = S.k + '|' + g, nb = l.filter(a => best(a.n) > 0).length;
    const op = qq ? !st.shut.has(key) : st.open.has(key);
    h += `<button class="gp${op ? ' op' : ''}" data-g="${esc(g)}" aria-expanded="${op}"><span><i>${op ? '▾' : '▸'}</i>${esc(g)}</span><em>${nb} suivi${nb > 1 ? 's' : ''}</em></button>`;
    if (op) h += '<div class="gb">' + r.map(a => {
      const cl = 'row' + (M.on && M.on(a) ? ' on' : '') + (ok ? '' : ' ro'), inf = M.info(a);
      const em = `<em${inf === '✓' ? ' class="ck"' : ''}>${inf}</em>`;
      return ok
        ? `<button class="${cl}" data-b="${a.i}"><span>${esc(a.n)}</span>${em}</button>`
        : `<div class="${cl}"><span>${esc(a.n)}</span>${em}</div>`;
    }).join('') + '</div>';
  });
  return h || '<p class="mu">Aucun résultat.</p>';
}

// Met à jour la liste de l'onglet affiché
function lst() { const e = $('#lst'); if (e) e.innerHTML = brList(S.v); }

// Saisie dans la recherche
function brSearch(v) { const st = brs(S.v); st.q = v; st.shut.clear(); lst(); }

// Ouvre / ferme un groupe
function toggleGroup(g) {
  const st = brs(S.v), key = S.k + '|' + g, s = st.q.trim() ? st.shut : st.open;
  if (s.has(key)) s.delete(key); else s.add(key);
  lst();
}

// Appui sur une ligne : action du mode
function brPick(i) {
  const a = A[i], m = S.v;
  if (!a || !BRM[m].act()) return;
  if (m === 'h') sheet(i);
  else if (m === 's') toggleSeance(a.n);
  else if (m === 'l') togglePlan(a.n);
  else if (m === 'p') { S.p = a.n; save(); R(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
}
