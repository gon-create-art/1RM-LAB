// Onglets « Séance » (séance en cours) et « Planning » (programme de la semaine).

const JR = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const NB_SERIES = 3;  // séries proposées par exercice

const roMsg = () => `<p class="mu">👁 Lecture seule : seul ${S.u} peut modifier ce profil.</p>`;

// Consigne d'un exercice : 3 × 8 à 70 % du 1RM (charge), ou 3 × 70 % du max de reps / de la durée max
function cible(n) {
  const c = kind(n), b = best(n);
  if (!b) return '';
  if (c === 'charge') return `${NB_SERIES} × 8 à ${f(rd(b * .7))} kg (70 % de ${f(b)} kg)`;
  const x = Math.max(1, Math.round(b * .7));
  return `${NB_SERIES} × ${fmt(x, c)} (70 % de ton max : ${fmt(b, c)})`;
}

function seance() {
  if (!canEdit()) return roMsg();
  const s = (S.s = S.s || {})[S.u] = S.s[S.u] || { ex: [], d: {} };
  let o = `<select id="sa"><option value="">+ Ajouter un exercice à la séance…</option>${opts()}</select>`;
  if (!s.ex.length) return o + '<p class="mu">Choisis tes exercices : l’appli propose 3 séries à 70 % de ton max (3 × 8 à 70 % du 1RM avec charge, 3 × 70 % de ton max de répétitions sans poids, 3 × 70 % de ta durée max). Coche chaque série faite pour lancer le repos de 90 s.</p>';
  o += s.ex.map((n, i) => {
    const t = cible(n);
    return `<div class="card sx"><div class="hd"><b>${esc(n)}</b><button data-rm="${i}" aria-label="Retirer">✕</button></div>`
      + (t
        ? `<p class="mu">${t}</p><div class="sets">${[...Array(NB_SERIES).keys()].map(k => `<button class="set${s.d[n + k] ? ' on' : ''}" data-t="${i}|${k}">${s.d[n + k] ? '✓' : k + 1}</button>`).join('')}</div>`
        : '<p class="mu">Enregistre d’abord une série max dans l’onglet Exercices.</p>')
      + '</div>';
  }).join('');
  return o + '<button class="btn" id="fin">Terminer la séance</button>';
}

function planning() {
  const ed = canEdit(), pl = (S.pl || {})[S.u] || {}, td = (new Date().getDay() + 6) % 7, op = ed ? opts() : '';
  let o = ed ? '<p class="mu">Planifie tes séances de la semaine, puis lance-les en un geste dans l’onglet Séance.</p>' : roMsg();
  JR.forEach((j, d) => {
    const ex = pl[d] || [];
    o += `<div class="card sx${d === td ? ' td' : ''}"><div class="hd"><b>${j}${d === td ? ' · aujourd’hui' : ''}</b>${ed && ex.length ? `<button class="go" data-go="${d}">▶ Lancer</button>` : ''}</div>`
      + (ex.map((n, i) => `<div class="pr"><span>${esc(n)}</span>${ed ? `<button data-pd="${d}|${i}" aria-label="Retirer">✕</button>` : ''}</div>`).join('') || '<p class="mu">Repos</p>')
      + (ed ? `<select data-pa="${d}"><option value="">+ Ajouter un exercice…</option>${op}</select>` : '')
      + '</div>';
  });
  return o;
}
