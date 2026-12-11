// Onglets « Séance » (séance en cours) et « Planning » (programme de la semaine).
// En dessous : le navigateur d'exercices (js/browser.js) ; un appui sur une ligne ajoute
// l'exercice à la séance / au jour choisi, ou l'en retire.

const JR = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const NB_SERIES = 3;  // séries proposées par exercice

const roMsg = () => `<p class="mu">👁 Lecture seule : seul ${S.u} peut modifier ce profil.</p>`;

// Séance en cours et planning du profil affiché
const curSeance = () => (S.s = S.s || {})[S.u] = S.s[S.u] || { ex: [], d: {} };
const curPlan = () => (S.pl = S.pl || {})[S.u] = S.pl[S.u] || {};
const inSeance = n => ((S.s || {})[S.u] || { ex: [] }).ex.indexOf(n) >= 0;
const inPlan = n => (((S.pl || {})[S.u] || {})[S.pd] || []).indexOf(n) >= 0;

// Consigne d'un exercice : 3 × 8 à 70 % du 1RM (charge), ou 3 × 70 % du max (reps / secondes)
function cible(n) {
  const c = kind(n), b = best(n);
  if (!b) return '';
  if (c === 'charge') return `${NB_SERIES} × 8 à ${f(rd(b * .7))} kg (70 % de ${f(b)} kg)`;
  const x = Math.max(1, Math.round(b * .7));
  return `${NB_SERIES} × ${fmt(x, c)} (70 % de ton max : ${fmt(b, c)})`;
}

function seance() {
  if (!canEdit()) return roMsg() + browser('s');
  const s = curSeance();
  let o = '';
  if (!s.ex.length) o = '<p class="mu">Appuie sur un exercice ci-dessous pour l’ajouter à la séance (ou lance un jour du Planning). L’appli propose 3 séries à 70 % : 3 × 8 à 70 % du 1RM avec charge, 3 × 70 % du max de répétitions sans poids, 3 × 70 % de la durée max. Coche chaque série faite pour lancer le repos de 90 s.</p>';
  else {
    o = s.ex.map((n, i) => {
      const t = cible(n);
      return `<div class="card sx"><div class="hd"><b>${esc(n)}</b><button data-rm="${i}" aria-label="Retirer">✕</button></div>`
        + (t
          ? `<p class="mu">${t}</p><div class="sets">${[...Array(NB_SERIES).keys()].map(k => `<button class="set${s.d[n + k] ? ' on' : ''}" data-t="${i}|${k}">${s.d[n + k] ? '✓' : k + 1}</button>`).join('')}</div>`
          : '<p class="mu">Enregistre d’abord une série max dans l’onglet Exercices.</p>')
        + '</div>';
    }).join('') + '<button class="btn" id="fin">Terminer la séance</button>';
  }
  return o + '<h3>Ajouter / retirer un exercice</h3>' + browser('s');
}

// Ajoute l'exercice à la séance, ou l'en retire
function toggleSeance(n) {
  const s = curSeance(), i = s.ex.indexOf(n);
  if (i >= 0) s.ex.splice(i, 1); else s.ex.push(n);
  save();
  R();
}

function planning() {
  const ed = canEdit(), pl = (S.pl || {})[S.u] || {}, td = (new Date().getDay() + 6) % 7, d = S.pd, ex = pl[d] || [];
  let o = ed ? '' : roMsg();
  o += `<div class="days" role="tablist">${JR.map((j, i) => `<button data-dy="${i}" role="tab" aria-selected="${i === d}" class="${[i === d ? 'on' : '', i === td ? 'td' : ''].join(' ').trim()}"${i === td ? ' title="Aujourd’hui"' : ''}>${j.slice(0, 3)}${(pl[i] || []).length ? '<small>•</small>' : ''}</button>`).join('')}</div>`;
  o += `<div class="card sx${d === td ? ' td' : ''}"><div class="hd"><b>${JR[d]}${d === td ? ' · aujourd’hui' : ''}</b>${ed && ex.length ? `<button class="go" data-go="${d}">▶ Lancer</button>` : ''}</div>`
    + (ex.map((n, i) => `<div class="pr"><span>${esc(n)}</span>${ed ? `<button data-pd="${d}|${i}" aria-label="Retirer">✕</button>` : ''}</div>`).join('')
      || `<p class="mu">Repos${ed ? ' : appuie sur un exercice ci-dessous pour le prévoir ce jour-là.' : ''}</p>`)
    + '</div>';
  return o + (ed ? '<h3>Ajouter / retirer un exercice</h3>' : '<h3>Exercices</h3>') + browser('l');
}

// Ajoute l'exercice au jour choisi, ou l'en retire
function togglePlan(n) {
  const pl = curPlan(), l = pl[S.pd] = pl[S.pd] || [], i = l.indexOf(n);
  if (i >= 0) l.splice(i, 1); else l.push(n);
  save();
  R();
}
