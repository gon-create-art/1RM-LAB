// Onglet « Exercices » : total, recherche, liste, fiche d'un exercice (calcul + historique).

let ED = null;  // id de la série en cours de modification dans la fiche (null = nouvelle série)

// Groupes ouverts (aucun à chaque ouverture de l'onglet) ; pendant une recherche, les groupes qui
// ont un résultat sont ouverts, sauf ceux refermés à la main (SCL, vidé à chaque frappe).
const OPN = new Set(), SCL = new Set();
const closeGroups = () => { OPN.clear(); SCL.clear(); };

function home() {
  const k = S.k, l = A.filter(a => a.c === k), nb = l.filter(a => best(a.n) > 0).length;
  const sv = `${nb} exercice${nb > 1 ? 's' : ''} suivi${nb > 1 ? 's' : ''} sur ${l.length}`, ro = canEdit() ? '' : ' · 👁 lecture seule';
  return `<div class="seg" role="tablist">${CATS.map(([c, lb]) => `<button data-k="${c}" role="tab" aria-selected="${c === k}"${c === k ? ' class="on"' : ''}>${lb}</button>`).join('')}</div>`
    + (k === 'charge'
      ? `<section class="hero"><span class="mu">Total 1RM · ${S.u}${ro}</span><b>${f(total())} <small>kg</small></b><span class="mu">${sv}</span></section>`
      : `<section class="hero"><span class="mu">${CATL[k]} · ${S.u}${ro}</span><b class="sv">${sv}</b></section>`)
    + `<input id="q" class="sr" placeholder="Rechercher un exercice…" value="${esc(q)}"><div id="lst"></div>`;
}

// Liste de la catégorie choisie : un bloc repliable par groupe
function lst() {
  const qq = norm(q.trim());
  let h = '';
  grp(S.k).forEach(([g, l]) => {
    const r = qq ? l.filter(a => norm(a.n).includes(qq)) : l;
    if (!r.length) return;
    const nb = l.filter(a => best(a.n) > 0).length, op = qq ? !SCL.has(g) : OPN.has(g);
    h += `<button class="gp${op ? ' op' : ''}" data-g="${esc(g)}" aria-expanded="${op}"><span><i>${op ? '▾' : '▸'}</i>${esc(g)}</span><em>${nb} suivi${nb > 1 ? 's' : ''}</em></button>`;
    if (op) h += '<div class="gb">' + r.map(a => {
      const b = best(a.n);
      return `<button class="row" data-i="${a.i}"><span>${esc(a.n)}</span><em>${b ? fmt(b, a.c) : '—'}</em></button>`;
    }).join('') + '</div>';
  });
  $('#lst').innerHTML = h || '<p class="mu">Aucun résultat.</p>';
}

// Ouvre / ferme un groupe
function toggleGroup(g) {
  const s = q.trim() ? SCL : OPN;
  if (s.has(g)) s.delete(g); else s.add(g);
  lst();
}

// Ouvre la fiche (panneau du bas) de l'exercice A[i] ; champs selon la catégorie
function sheet(i) {
  cur = i;
  ED = null;
  const a = A[i], c = a.c, last = L().filter(o => o.e === a.n).slice(-1)[0] || {};
  const rf = c === 'charge'
    ? `<label>Poids (kg)<input id="w" type="number" inputmode="decimal" step="0.5" min="0" value="${last.w || ''}"></label>`
      + `<label>Reps (1 à 12)<input id="r" type="number" inputmode="numeric" min="1" max="12" step="1" value="${last.r || ''}"></label>`
    : `<label class="fw">${c === 'reps' ? 'Répétitions' : 'Durée (secondes)'}<input id="r" type="number" inputmode="numeric" min="1" step="1" value="${last.r || ''}"></label>`;
  $('#ov').innerHTML = `<div class="bg" data-x="1"><div class="sh">`
    + `<div class="hd"><b>${esc(a.n)}</b><button data-x="1" aria-label="Fermer">✕</button></div>`
    + `<div class="in">${rf}`
    + (canEdit() ? `<label class="fw dt">Date<input id="dt" type="date" value="${today()}" max="${today()}"></label>` : '') + '</div>'
    + `<div id="res"></div><div id="ac">${acts()}</div>`
    + `<h3>Historique</h3><div id="hi"></div></div></div>`;
  calc();
  hist();
}

// Poids et reps (ou secondes) saisis dans la fiche ; w = 0 hors « Avec charge »
const inW = () => $('#w') ? +$('#w').value : 0;
const inR = () => +$('#r').value;

// Résultat du calcul selon la catégorie
function calc() {
  const a = A[cur], c = a.c, w = inW(), r = inR(), o = $('#res');
  const msg = t => { o.innerHTML = `<p class="mu" style="margin:14px 0">${t}</p>`; };
  const ch = (p, v) => `<div class="ch"><span>${p}</span><b>${v}</b></div>`;
  if (c === 'charge') {
    if (!okv(c, w, r)) return msg('Saisis un poids et entre 1 et 12 répétitions.');
    const m = est(w, r), wl = m * .8;
    o.innerHTML = `<div class="big"><span class="mu">1RM estimé</span><b>${f(m)} <small>kg</small></b></div>`
      + `<div class="cg">${ch('30 %', f(rd(m * .3)))}${ch('70 %', f(rd(m * .7)))}${ch('80 %', f(rd(m * .8)))}${ch('90 %', f(rd(m * .9)))}</div>`
      + `<div class="wu"><b>Échauffement</b> avant une série de travail à 80 % (${f(rd(wl))} kg)<ol>`
      + `<li>${f(rd(wl * .45))} kg × 8–10</li><li>${f(rd(wl * .65))} kg × 5</li><li>${f(rd(wl * .825))} kg × 2–3</li></ol></div>`
      + `<div class="wu">Disques par côté (barre de 20 kg) : ${plates(w)}</div>`;
    return;
  }
  if (!okv(c, 0, r)) return msg(c === 'reps' ? 'Saisis un nombre de répétitions (entier, au moins 1).' : 'Saisis une durée en secondes (entier, au moins 1).');
  const m = Math.max(best(a.n), r);  // référence : le max (record, ou cette série si elle le bat)
  const p = t => fv(Math.round(m * t), c);
  o.innerHTML = `<div class="big"><span class="mu">${c === 'reps' ? 'Max de répétitions' : 'Durée max'}</span>`
    + `<b>${c === 'reps' ? m + ' <small>reps</small>' : dur(m)}</b></div>`
    + `<div class="cg">${ch('70 %', p(.7))}${ch('80 %', p(.8))}${ch('90 %', p(.9))}${ch('30 %', p(.3))}</div>`;
}

// Boutons sous le calcul : enregistrer, ou modifier / annuler quand une série de l'historique est choisie
function acts() {
  if (!canEdit()) return `<p class="mu">👁 Lecture seule : seul ${S.u} peut enregistrer sur ce profil.</p>`;
  return ED
    ? '<button id="sv" class="btn">Modifier la série</button><button id="ca" class="btn gh">Annuler la modification</button>'
    : '<button id="sv" class="btn">Enregistrer la série</button>';
}

// Appui sur une ligne de l'historique : la fiche passe en modification de cette série
function editStart(id) {
  const o = L().find(x => x.id === id);
  if (!o) return;
  ED = id;
  if ($('#w')) $('#w').value = o.w;
  $('#r').value = o.r;
  $('#dt').value = o.d;
  $('#ac').innerHTML = acts();
  calc();
  hist();
  $('.sh').scrollTo({ top: 0, behavior: 'smooth' });
}

function editEnd() {
  ED = null;
  if ($('#dt')) $('#dt').value = today();
  if ($('#ac')) $('#ac').innerHTML = acts();
  if ($('#hi')) hist();
}

// 8 dernières séries (par date) de l'exercice ouvert ; un appui sur une ligne permet de la modifier
function hist() {
  const n = A[cur].n, c = A[cur].c, ed = canEdit();
  const rows = L().filter(o => o.e === n).reverse().slice(0, 8);
  const v = o => c === 'charge' ? `<span>${f(o.w)} × ${o.r}</span><b>${f(est(o.w, o.r))} kg</b>` : `<span></span><b>${fmt(o.r, c)}</b>`;
  $('#hi').innerHTML = rows.length
    ? rows.map(o => `<div class="hr${ed ? ' ed' : ''}${o.id === ED ? ' on' : ''}"${ed ? ` data-ed="${o.id}" title="Modifier"` : ''}>`
      + `<span>${new Date(o.d + 'T12:00:00').toLocaleDateString('fr-FR')}</span>${v(o)}`
      + (ed ? `<button data-del="${o.id}" aria-label="Supprimer">🗑</button>` : '<span></span>') + '</div>').join('')
    : '<p class="mu">Aucune série pour l’instant.</p>';
}
