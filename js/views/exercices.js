// Onglet « Exercices » : total, recherche, liste, fiche d'un exercice (calcul + historique).

function home() {
  const tot = A.reduce((s, a) => s + best(a.n), 0), nb = A.filter(a => best(a.n) > 0).length;
  return `<section class="hero"><span class="mu">Total 1RM · ${S.u}${canEdit() ? '' : ' · 👁 lecture seule'}</span><b>${f(tot)} <small>kg</small></b><span class="mu">${nb} exercice${nb > 1 ? 's' : ''} suivi${nb > 1 ? 's' : ''} sur ${A.length}</span></section>`
    + `<input id="q" class="sr" placeholder="Rechercher un exercice…" value="${q.replace(/"/g, '&quot;')}"><div id="lst"></div>`;
}

function lst() {
  let h = '';
  for (const g in G) {
    const r = A.map((a, i) => ({ a, i })).filter(x => x.a.g === g && norm(x.a.n).includes(norm(q)));
    if (!r.length) continue;
    h += `<h2>${g}</h2>` + r.map(x => {
      const b = best(x.a.n);
      return `<button class="row" data-i="${x.i}"><span>${x.a.n}</span><em>${b ? f(b) + ' kg' : '—'}</em></button>`;
    }).join('');
  }
  $('#lst').innerHTML = h || '<p class="mu">Aucun résultat.</p>';
}

// Ouvre la fiche (panneau du bas) de l'exercice A[i]
function sheet(i) {
  cur = i;
  const a = A[i], last = L().filter(o => o.e === a.n).slice(-1)[0] || {};
  $('#ov').innerHTML = `<div class="bg" data-x="1"><div class="sh">`
    + `<div class="hd"><b>${a.n}</b><button data-x="1" aria-label="Fermer">✕</button></div>`
    + `<div class="in"><label>Poids (kg)<input id="w" type="number" inputmode="decimal" step="0.5" min="0" value="${last.w || ''}"></label>`
    + `<label>Reps (1 à 12)<input id="r" type="number" inputmode="numeric" min="1" max="12" value="${last.r || ''}"></label></div>`
    + `<div id="res"></div>`
    + (canEdit() ? '<button id="sv" class="btn">Enregistrer la série</button>' : `<p class="mu">👁 Lecture seule : seul ${S.u} peut enregistrer sur ce profil.</p>`)
    + `<h3>Historique</h3><div id="hi"></div></div></div>`;
  calc();
  hist();
}

// Résultat du calcul : 1RM, pourcentages, échauffement, disques
function calc() {
  const w = +$('#w').value, r = +$('#r').value, o = $('#res');
  if (!(w > 0 && r >= 1 && r <= 12)) {
    o.innerHTML = '<p class="mu" style="margin:14px 0">Saisis un poids et entre 1 et 12 répétitions.</p>';
    return;
  }
  const m = est(w, r), wl = m * .8;
  const ch = (p, t) => `<div class="ch"><span>${p}</span><b>${f(rd(m * t))}</b></div>`;
  o.innerHTML = `<div class="big"><span class="mu">1RM estimé</span><b>${f(m)} <small>kg</small></b></div>`
    + `<div class="cg">${ch('30 %', .3)}${ch('70 %', .7)}${ch('80 %', .8)}${ch('90 %', .9)}</div>`
    + `<div class="wu"><b>Échauffement</b> avant une série de travail à 80 % (${f(rd(wl))} kg)<ol>`
    + `<li>${f(rd(wl * .45))} kg × 8–10</li><li>${f(rd(wl * .65))} kg × 5</li><li>${f(rd(wl * .825))} kg × 2–3</li></ol></div>`
    + `<div class="wu">Disques par côté (barre de 20 kg) : ${plates(w)}</div>`;
}

// 8 dernières séries de l'exercice ouvert
function hist() {
  const n = A[cur].n;
  const rows = L().map((o, j) => ({ o, j })).filter(x => x.o.e === n).reverse().slice(0, 8);
  $('#hi').innerHTML = rows.length
    ? rows.map(x => `<div class="hr"><span>${new Date(x.o.d + 'T12:00:00').toLocaleDateString('fr-FR')}</span><span>${f(x.o.w)} × ${x.o.r}</span><b>${f(est(x.o.w, x.o.r))} kg</b>${canEdit() ? `<button data-del="${x.j}" aria-label="Supprimer">🗑</button>` : '<span></span>'}</div>`).join('')
    : '<p class="mu">Aucune série pour l’instant.</p>';
}
