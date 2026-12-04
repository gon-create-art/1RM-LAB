// Onglets « Séance » (séance en cours) et « Planning » (programme de la semaine).

const JR = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

// <optgroup> de tous les exercices, pour les listes déroulantes
const OPT = Object.keys(G).map(g => `<optgroup label="${g}">` + G[g].map(n => `<option>${n}</option>`).join('') + '</optgroup>').join('');

const roMsg = () => `<p class="mu">👁 Lecture seule : seul ${S.u} peut modifier ce profil.</p>`;

function seance() {
  if (!canEdit()) return roMsg();
  const s =(S.s = S.s || {})[S.u] = S.s[S.u] || { ex: [], d: {} };
  let o = `<select id="sa"><option value="">+ Ajouter un exercice à la séance…</option>${OPT}</select>`;
  if (!s.ex.length) return o + '<p class="mu">Choisis tes exercices : l’appli propose 4 × 8 à 70 % de ton 1RM. Coche chaque série faite pour lancer le repos de 90 s.</p>';
  o += s.ex.map((n, i) => {
    const b = best(n), w = rd(b * .7);
    return `<div class="card sx"><div class="hd"><b>${n}</b><button data-rm="${i}" aria-label="Retirer">✕</button></div>`
      + (b
        ? `<p class="mu">4 × 8 à ${f(w)} kg (70 % de ${f(b)} kg)</p><div class="sets">${[0, 1, 2, 3].map(k => `<button class="set${s.d[n + k] ? ' on' : ''}" data-t="${i}|${k}">${s.d[n + k] ? '✓' : k + 1}</button>`).join('')}</div>`
        : '<p class="mu">Enregistre d’abord une série max dans l’onglet Exercices.</p>')
      + '</div>';
  }).join('');
  return o + '<button class="btn" id="fin">Terminer la séance</button>';
}

function planning() {
  const ed = canEdit(), pl = (S.pl || {})[S.u] || {}, td = (new Date().getDay() + 6) % 7;
  let o = ed ? '<p class="mu">Planifie tes séances de la semaine, puis lance-les en un geste dans l’onglet Séance.</p>' : roMsg();
  JR.forEach((j, d) => {
    const ex = pl[d] || [];
    o += `<div class="card sx${d === td ? ' td' : ''}"><div class="hd"><b>${j}${d === td ? ' · aujourd’hui' : ''}</b>${ed && ex.length ? `<button class="go" data-go="${d}">▶ Lancer</button>` : ''}</div>`
      + (ex.map((n, i) => `<div class="pr"><span>${n}</span>${ed ? `<button data-pd="${d}|${i}" aria-label="Retirer">✕</button>` : ''}</div>`).join('') || '<p class="mu">Repos</p>')
      + (ed ? `<select data-pa="${d}"><option value="">+ Ajouter un exercice…</option>${OPT}</select>` : '')
      + '</div>';
  });
  return o;
}
