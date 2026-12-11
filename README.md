# 1RM Lab

Application web statique (sans build ni dépendance) pour suivre ses charges en musculation :
estimation du 1RM, séances guidées, planning hebdomadaire, courbes de progression et
synchronisation avec un Google Sheet.

## Fonctionnalités

- **Profils** : DYLAN, ION, KEVIN, SAMUEL.
- **Catalogue** : vient de l'onglet EXERCICES du Sheet (catalogue de secours intégré tant qu'aucune
  synchro n'a eu lieu). Trois catégories, chacune avec son calcul :
  - **Avec charge** : poids × reps (1 à 12) → 1RM estimé (moyenne Epley / Brzycki), charges à
    30/70/80/90 %, échauffement, disques par côté ;
  - **Sans poids** : reps seules → max de reps, et 70/80/90/30 % du max (arrondis) ;
  - **Durée** : secondes → durée max, et 70/80/90/30 % (affichage m:ss au-delà de 60 s).
- **Même interface sur les 4 onglets** : 3 boutons de catégorie (choix commun aux onglets),
  recherche, et un bloc repliable par groupe (nombre d'exercices suivis, ▸/▾). Tous les groupes
  sont fermés au chargement de la page ; chaque onglet garde ensuite ses groupes ouverts pendant
  la session. Une recherche ouvre les groupes qui ont un résultat.
- **Exercices** : bandeau (total des 1RM avec charge, ou « X exercices suivis sur Y »), meilleure
  valeur sur chaque ligne ; appui → fiche (saisie avec date, historique modifiable, records).
- **Séance** : cartes de la séance en cours (3 séries à 70 % : 3 × 8 à 70 % du 1RM avec charge,
  3 × 70 % du max de reps sans poids, 3 × 70 % de la durée max ; repos de 90 s). Appui sur un
  exercice de la liste : l'ajoute à la séance ou l'en retire (✓).
- **Planning** : boutons Lun…Dim (jour courant par défaut), exercices du jour (✕, ▶ Lancer). Appui
  sur un exercice de la liste : l'ajoute à ce jour ou l'en retire (✓).
- **Progrès** : courbe, statistiques et tableau mois par mois de l'exercice choisi, dans son unité
  (kg, reps, s), ou TOTAL des 1RM des exercices avec charge. Appui sur une ligne : la sélectionne.
- Profil d'un autre : lecture seule (Séance et Planning sans action d'ajout).
- **Synchro Google Sheets** via un Google Apps Script : l'onglet SERIES est la source de vérité,
  affichage instantané depuis le stockage local, file d'attente hors ligne.
- Écran de verrouillage par mot de passe, thème clair / sombre.

## Structure

```
index.html              Squelette HTML, charge le CSS et les scripts
css/style.css           Styles (thème clair / sombre)
js/config.js            URL du Apps Script (versionné)
js/config.local.js      Mot de passe perso, facultatif (NON versionné)
js/data.js              Profils, catalogue de secours, rebuildCatalog()
js/state.js             État sauvegardé (localStorage) et utilitaires
js/formulas.js          Calculs : 1RM, records, séries mensuelles, disques
js/chart.js             Courbe SVG
js/ui.js                Notifications et minuteur de repos
js/browser.js           Navigateur d'exercices commun aux 4 onglets (catégories, recherche, groupes)
js/views/exercices.js   Onglet Exercices et fiche d'un exercice
js/views/seance.js      Onglets Séance et Planning
js/views/progres.js     Onglet Progrès
js/sync.js              Synchronisation avec le Google Sheet (file d'opérations, sync)
js/auth.js              Connexion / déconnexion (jeton de session 24 h)
js/main.js              Rendu global, événements, démarrage
apps-script/Code.gs     Code du Google Apps Script (à coller dans le Sheet, sans secret)
```

## Authentification

- Chaque profil a **son propre mot de passe**, stocké dans les *Propriétés du script*
  (`PWD_DYLAN`, `PWD_ION`, `PWD_KEVIN`, `PWD_SAMUEL`). Les 4 doivent être différents.
- **Connexion** : le mot de passe est envoyé une seule fois au script (action `login`), qui renvoie
  un **jeton de session valable 24 h**. L'appli garde ce jeton (`S.tk`), son expiration (`S.tkExp`)
  et le profil (`S.me`) dans le `localStorage` ; le mot de passe (ou son hash) n'est jamais stocké.
- **Rechargement de la page** : tant que le jeton n'a pas expiré, l'appli s'ouvre directement,
  sans redemander le mot de passe ni appeler le réseau. Il n'y a plus de verrouillage automatique.
- **Toutes les autres requêtes** (lecture, écriture) envoient le jeton (`t`). Si le script répond
  `SESSION_EXPIREE`, l'appli revient à l'écran de mot de passe (« Session expirée, reconnecte-toi. ») ;
  les séries en attente hors ligne sont conservées et envoyées après reconnexion.
- **Bouton 🔒** : déconnexion. Le jeton est supprimé côté script (action `logout`) et dans l'appli.
- **Lecture** : une session valide permet de consulter tous les profils.
- **Écriture** : uniquement sur le profil de la session (vérifié par le script et par l'appli,
  qui affiche les autres profils en lecture seule ; ✎ marque son propre profil).
- 10 mots de passe faux → la connexion est bloquée 15 minutes.
- Les sessions sont stockées dans les Propriétés du script (`TOK_<jeton>`) ; les jetons expirés sont
  purgés à chaque connexion. Changer un mot de passe ne ferme pas les sessions ouvertes : exécuter
  `deconnecterTout()` dans l'éditeur Apps Script pour les fermer toutes.
- Toutes les requêtes sont en POST : ni le mot de passe ni le jeton ne passent dans une URL.
- La connexion nécessite le réseau ; une fois connecté, l'appli s'ouvre aussi hors ligne pendant 24 h.

Installation du script : voir l'en-tête de `apps-script/Code.gs`.

Les scripts sont des scripts classiques (pas de modules ES) : l'appli fonctionne aussi en ouvrant
`index.html` directement depuis le disque. L'ordre de chargement dans `index.html` compte.

## Synchronisation

L'onglet **SERIES** du Google Sheet est la **source de vérité** : une ligne par série.

| A | B | C | D | E | F | G | H |
|---|---|---|---|---|---|---|---|
| Date | Participant | Exercice | Poids (kg) | Reps | 1RM estimé (kg) | ID | Modifié le |

- **Affichage instantané** : l'appli s'affiche depuis le `localStorage`. Changer de profil
  n'appelle jamais le réseau.
- **Écriture** : chaque action (ajout, modification, suppression d'une série) modifie d'abord les
  données locales, puis rejoint une file d'opérations (`S.q`). La file part en **un seul appel**
  (`batch`) ; les opérations confirmées sont retirées. Sans réseau, elles attendent et partent au
  retour du réseau ou à la prochaine synchro.
- **Lecture** : `sync` renvoie toutes les séries de tous les profils en un appel. Les données locales
  sont remplacées par celles du Sheet, puis les opérations encore en attente sont réappliquées.
- **Quand ?** À l'ouverture et à la connexion, sur le bouton **⇅ Sheet**, au retour sur l'appli
  après plus de 5 min, et au retour du réseau. Pendant une synchro, ⇅ tourne ; un nombre à côté
  indique les modifications pas encore envoyées. Un message n'apparaît qu'en cas d'erreur ou
  après un appui sur ⇅.
- **Onglets de profil** (DYLAN, ION…) : après chaque écriture, le script recopie la dernière série
  (par date) de chaque exercice touché en colonnes B/C. La ligne est cherchée par nom dans toute la
  colonne A (à partir de la ligne 5). Un exercice absent est ajouté tout en bas, sans jamais
  insérer ni déplacer de ligne : les onglets JAMBE, DOS… qui pointent vers des cellules fixes ne
  cassent pas. S'il ne reste aucune série, B/C sont vidés.
- **Droits** : seul le propriétaire du profil (session en cours) peut ajouter, modifier ou supprimer
  ses séries ; les profils des autres restent en lecture seule.
- **Série refusée par le Sheet** (exercice absent de l'onglet EXERCICES, onglet manquant,
  valeurs invalides…) : l'erreur exacte s'affiche, la série reste dans l'appli marquée
  « ⚠ non synchronisée » dans l'historique. Après correction (par exemple l'exercice ajouté dans
  EXERCICES), un appui sur ⇅ la renvoie ; la modifier la renvoie aussi.
- **Lignes ajoutées à la main** dans SERIES : elles reçoivent un ID à la synchro suivante.
- **Migration** : les séries locales d'avant cette version reçoivent un id. Au premier sync, une
  série locale identique à une ligne du Sheet (profil, date, exercice, poids, reps) est rapprochée ;
  sinon, si elle appartient au profil connecté, elle est envoyée au Sheet.

## Ajouter un exercice

Le catalogue est l'onglet **EXERCICES** du Sheet : `Exercice | Groupe | Catégorie`.

1. Ajouter une ligne, par exemple `Traction lestée | Dos | Charge`. La catégorie est
   `Charge`, `Sans poids` ou `Durée`.
2. Dans l'appli, appuyer sur **⇅ Sheet** (ou attendre la prochaine synchro) : l'exercice apparaît
   dans sa catégorie et son groupe, dans l'ordre du Sheet.

- Une série sur un exercice absent de l'onglet EXERCICES est refusée par le Sheet, avec un message
  explicite. Les noms sont comparés sans accents, casse, espaces multiples ni partie entre
  parenthèses.
- Les lignes vides sont ignorées. Chaque nom doit être unique : un même mouvement dans deux
  catégories prend deux noms (« Traction » en Sans poids, « Traction lestée » en Charge).
- Ne pas renommer un exercice qui a déjà des séries : elles restent dans SERIES sous l'ancien nom.
- Dans SERIES, une série Sans poids ou Durée a `Poids = 0`, `Reps` = reps ou secondes, et un
  « 1RM estimé » vide. Dans l'onglet du profil : B = poids (0), C = reps ou secondes. Une ligne
  existante « Planche (secondes) » correspond à l'exercice « Planche » (la partie entre parenthèses
  est ignorée).

## Configuration

| Fichier | Contenu | Versionné ? |
|---|---|---|
| `js/config.js` | URL `…/exec` du Google Apps Script | ✅ oui (nécessaire pour GitHub Pages) |
| `js/config.local.js` | Ton mot de passe personnel (facultatif) | ❌ non (`.gitignore`) |

Pour se connecter automatiquement sur son appareil : copier `js/config.local.example.js` en
`js/config.local.js` et y mettre son mot de passe. Sans ce fichier, l'appli demande le mot de passe.

## Publier avec GitHub Pages

1. Ouvrir **Settings → Pages**.
2. Dans **Build and deployment**, choisir **Deploy from a branch**.
3. Sélectionner la branche `main` et le dossier `/ (root)`, puis enregistrer.
4. Attendre la publication et ouvrir l'URL affichée.

Le site publié lit l’URL dans `js/config.js` ; chacun tape son mot de passe à l’ouverture.

## À savoir

- La synchro ne fonctionne que si le Google Apps Script et ses autorisations sont actifs.
- Le verrouillage n'est pas une vraie protection : tout ce qui est servi au navigateur est lisible.
  La sécurité réelle repose sur la vérification du mot de passe côté Apps Script.
- Chaque appareil garde une copie des données dans son `localStorage` ; la référence commune est
  l'onglet SERIES du Sheet. Le planning et la séance en cours restent locaux à chaque appareil.
