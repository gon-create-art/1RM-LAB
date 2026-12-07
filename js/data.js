// Données de référence : profils et catalogue d'exercices.
//   U : liste des profils
//   G : exercices par groupe musculaire
//   A : liste à plat [{ n: nom, g: groupe }]

const U = ['DYLAN', 'ION', 'KEVIN', 'SAMUEL'];

const G = {
  'Jambes': ['Squat', 'Front squat', 'Squat Smith machine', 'Squat bulgare', 'Hack squat', 'Presse à cuisses', 'Fentes haltères', 'Step-up haltères', 'RDL', 'Soulevé de terre', 'Soulevé de terre sumo', 'Good morning', 'Hip thrust barre', 'Hip thrust machine', 'Kickback poulie', 'Leg extension', 'Leg curl', 'Leg curl allongé', 'Abducteurs', 'Adducteurs machine', 'Mollets debout machine', 'Mollets assis machine', 'Mollets à la presse'],
  'Dos': ['Traction', 'Traction supination', 'Tirage vertical', 'Tirage vertical prise serrée', 'Tirage horizontal', 'Rowing', 'Rowing barre', 'Rowing haltère unilatéral', 'Rowing T-bar', 'Pull-over poulie', 'Shrugs haltères', 'Shrugs barre', 'Extension lombaires'],
  'Pecs': ['Développé couché', 'Développé couché haltères', 'Développé couché machine', 'Développé incliné haltères', 'Développé incliné barre', 'Développé incliné machine', 'Développé décliné barre', 'Chest press', 'Pec deck', 'Écarté haltères', 'Écarté poulie vis-à-vis', 'Pull-over haltère', 'Pompes lestées'],
  'Épaules': ['Développé militaire machine', 'Développé militaire haltères', 'Développé militaire barre', 'Développé militaire Smith machine', 'Développé Arnold', 'Élévations latérales', 'Élévation latérale poulie', 'Élévations frontales', 'Oiseau haltères', 'Oiseau machine', 'Revers fly', 'Face pull', 'Tirage menton', 'Butterfly haltères'],
   'Abdos':['Crunch','Crunch inversé','Sit-up','Bicycle crunch','Russian twist','Relevé de jambes allongé','Relevé de genoux suspendu','Relevé de jambes suspendu','Roue abdominale','Planche (secondes)','Planche latérale (secondes)','Hollow body (secondes)'],
  'Bras': ['Curl biceps haltères', 'Curl biceps barre', 'Curl biceps machine', 'Curl marteau haltères', 'Curl incliné haltères', 'Curl pupitre', 'Curl poulie basse', 'Curl poignets', 'Triceps poulie', 'Triceps poulie inversé', 'Triceps poulie barre', 'Extension triceps corde', 'Extension triceps nuque haltère', 'Barre au front', 'Développé couché prise serrée', 'Dips assis machine', 'Dips lestés', 'Kickback triceps']
};

const A = [];
for (const g in G) G[g].forEach(n => A.push({ n, g }));
