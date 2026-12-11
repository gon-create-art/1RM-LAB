// Données de référence : profils et catalogue d'exercices.
//   U    : liste des profils
//   CAT0 : catalogue de secours [{ n, g, c }], utilisé tant que le Sheet n'a rien envoyé.
//          Le vrai catalogue vient de l'onglet EXERCICES du Sheet (S.cat, reçu à chaque sync).
//   A    : catalogue en cours [{ n: nom, g: groupe, c: 'charge' | 'reps' | 'duree' }] (ordre du Sheet)
//   G    : { groupe: [noms] }     AN : { nom: entrée de A }
//   Reconstruits par rebuildCatalog() au démarrage et après chaque sync.

const U = ['DYLAN', 'ION', 'KEVIN', 'SAMUEL'];

// Catégories : code interne, libellé, unité
const CATS = [['charge', 'Avec charge'], ['reps', 'Sans poids'], ['duree', 'Durée']];
const CATL = { charge: 'Avec charge', reps: 'Sans poids', duree: 'Durée' };

const CAT0 = (() => {
  const charge = {
    'Jambes': ['Squat', 'Front squat', 'Squat Smith machine', 'Squat bulgare', 'Hack squat', 'Presse à cuisses', 'Fentes haltères', 'Step-up haltères', 'RDL', 'Soulevé de terre', 'Soulevé de terre sumo', 'Good morning', 'Hip thrust barre', 'Hip thrust machine', 'Kickback poulie', 'Leg extension', 'Leg curl', 'Leg curl allongé', 'Abducteurs', 'Adducteurs machine', 'Mollets debout machine', 'Mollets assis machine', 'Mollets à la presse'],
    'Dos': ['Traction', 'Traction supination', 'Tirage vertical', 'Tirage vertical prise serrée', 'Tirage horizontal', 'Rowing', 'Rowing barre', 'Rowing haltère unilatéral', 'Rowing T-bar', 'Pull-over poulie', 'Shrugs haltères', 'Shrugs barre', 'Extension lombaires'],
    'Pecs': ['Développé couché', 'Développé couché haltères', 'Développé couché machine', 'Développé incliné haltères', 'Développé incliné barre', 'Développé incliné machine', 'Développé décliné barre', 'Chest press', 'Pec deck', 'Écarté haltères', 'Écarté poulie vis-à-vis', 'Pull-over haltère', 'Pompes lestées'],
    'Épaules': ['Développé militaire machine', 'Développé militaire haltères', 'Développé militaire barre', 'Développé militaire Smith machine', 'Développé Arnold', 'Élévations latérales', 'Élévation latérale poulie', 'Élévations frontales', 'Oiseau haltères', 'Oiseau machine', 'Revers fly', 'Face pull', 'Tirage menton', 'Butterfly haltères'],
    'Bras': ['Curl biceps haltères', 'Curl biceps barre', 'Curl biceps machine', 'Curl marteau haltères', 'Curl incliné haltères', 'Curl pupitre', 'Curl poulie basse', 'Curl poignets', 'Triceps poulie', 'Triceps poulie inversé', 'Triceps poulie barre', 'Extension triceps corde', 'Extension triceps nuque haltère', 'Barre au front', 'Développé couché prise serrée', 'Dips assis machine', 'Dips lestés', 'Kickback triceps']
  };
  const l = [];
  for (const g in charge) charge[g].forEach(n => l.push({ n, g, c: 'Charge' }));
  ['Crunch', 'Crunch inversé', 'Sit-up', 'Bicycle crunch', 'Russian twist', 'Relevé de jambes allongé',
    'Relevé de genoux suspendu', 'Relevé de jambes suspendu', 'Roue abdominale'].forEach(n => l.push({ n, g: 'Abdos', c: 'Sans poids' }));
  ['Planche', 'Planche latérale', 'Hollow body'].forEach(n => l.push({ n, g: 'Abdos', c: 'Durée' }));
  return l;
})();

let A = [], G = {}, AN = {};

// Catégorie écrite dans le Sheet (« Charge », « Sans poids », « Durée ») → code interne
function catKey(c) {
  const s = String(c || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  return s.indexOf('dur') === 0 ? 'duree' : s.indexOf('sans') === 0 ? 'reps' : 'charge';
}

// Reconstruit A, G et AN depuis S.cat (catalogue du Sheet) ou, à défaut, CAT0
function rebuildCatalog() {
  const src = Array.isArray(S.cat) && S.cat.length ? S.cat : CAT0;
  const nA = [], nG = {}, nAN = {};
  src.forEach(x => {
    const n = String(x.n || '').trim();
    if (!n || nAN[n]) return;  // ligne vide ou doublon : on garde la première
    const a = { n, g: String(x.g || '').trim() || 'Autres', c: catKey(x.c) };
    nA.push(a);
    nAN[n] = a;
    (nG[a.g] = nG[a.g] || []).push(n);
  });
  A = nA; G = nG; AN = nAN;
}

// Groupes d'une catégorie, dans l'ordre du catalogue : [[groupe, [{ n, g, c, i: index dans A }]]]
function grp(k) {
  const m = new Map();
  A.forEach((a, i) => {
    if (a.c !== k) return;
    if (!m.has(a.g)) m.set(a.g, []);
    m.get(a.g).push(Object.assign({ i }, a));
  });
  return [...m];
}

// <optgroup> par catégorie puis par groupe (« Avec charge · Jambes »…), pour les listes déroulantes
function opts(sel) {
  return CATS.map(([k, lb]) => grp(k).map(([g, l]) => `<optgroup label="${esc(lb + ' · ' + g)}">`
    + l.map(a => `<option${a.n === sel ? ' selected' : ''}>${esc(a.n)}</option>`).join('') + '</optgroup>').join('')).join('');
}
