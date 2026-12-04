# 1RM Lab

Application web statique (sans build ni dépendance) pour suivre ses charges en musculation :
estimation du 1RM, séances guidées, planning hebdomadaire, courbes de progression et
synchronisation avec un Google Sheet.

## Fonctionnalités

- **Profils** : DYLAN, ION, KEVIN, SAMUEL.
- **Exercices** : ~80 exercices (Jambes, Dos, Pecs, Épaules, Bras). Saisie poids × reps (1 à 12) →
  1RM estimé (moyenne Epley / Brzycki), charges à 30/70/80/90 %, échauffement, disques par côté,
  historique et détection des records.
- **Séance** : 4 × 8 à 70 % du 1RM, minuteur de repos de 90 s.
- **Planning** : exercices par jour de la semaine, lancement en un geste.
- **Progrès** : courbe du meilleur 1RM par mois (12 mois), par exercice ou en total.
- **Synchro Google Sheets** via un Google Apps Script, avec file d'attente hors ligne.
- Écran de verrouillage par mot de passe, thème clair / sombre.

## Structure

```
index.html              Squelette HTML, charge le CSS et les scripts
css/style.css           Styles (thème clair / sombre)
js/config.js            URL du Apps Script (versionné)
js/config.local.js      Mot de passe perso, facultatif (NON versionné)
js/data.js              Profils et catalogue d'exercices
js/state.js             État sauvegardé (localStorage) et utilitaires
js/formulas.js          Calculs : 1RM, records, séries mensuelles, disques
js/chart.js             Courbe SVG
js/ui.js                Notifications et minuteur de repos
js/views/exercices.js   Onglet Exercices et fiche d'un exercice
js/views/seance.js      Onglets Séance et Planning
js/views/progres.js     Onglet Progrès
js/sync.js              Synchronisation avec le Google Sheet
js/auth.js              Verrouillage / déverrouillage
js/main.js              Rendu global, événements, démarrage
apps-script/Code.gs     Code du Google Apps Script (à coller dans le Sheet, sans secret)
```

## Authentification

- Chaque profil a **son propre mot de passe**, stocké dans les *Propriétés du script*
  (`PWD_DYLAN`, `PWD_ION`, `PWD_KEVIN`, `PWD_SAMUEL`). Les 4 doivent être différents.
- **Lecture** : n'importe quel mot de passe permet de consulter tous les profils.
- **Écriture** : uniquement sur le profil du mot de passe (vérifié par le script et par l'appli,
  qui affiche les autres profils en lecture seule ; ✎ marque son propre profil).
- 10 mots de passe faux → tout est bloqué 15 minutes.
- Toutes les requêtes sont en POST : le mot de passe ne passe jamais dans une URL.

Installation du script : voir l'en-tête de `apps-script/Code.gs`.

Les scripts sont des scripts classiques (pas de modules ES) : l'appli fonctionne aussi en ouvrant
`index.html` directement depuis le disque. L'ordre de chargement dans `index.html` compte.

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
- Les données sont stockées dans le `localStorage` de chaque navigateur ; elles ne sont pas
  partagées entre appareils (hors synchro avec le Sheet).
