# Muscu — suivi personnel des entraînements

Application web progressive (PWA) de suivi de musculation, pensée pour l’iPhone.
Elle fonctionne entièrement hors ligne et sans compte : vos données restent sur votre téléphone.

Le principe : arriver au gym, ouvrir l’app, choisir sa séance et commencer. Les valeurs de la dernière
réalisation de chaque exercice sont préremplies. Si vous refaites exactement la même séance, vous n’avez
qu’à cocher les séries.

**Philosophie.** L’app favorise la régularité et le plaisir de s’entraîner, pas la performance à tout prix.
On adapte librement chaque séance (énergie, temps, matériel disponible) ; une séance écourtée est une séance
réussie. L’app suit et encourage, elle ne culpabilise jamais : pas de pourcentage de complétion, pas de
séries « manquantes », pas d’avertissement en fin de séance.

### Nouveautés de la version 1.1

- **Noms d’exercices en anglais** (Bench Press, Deadlift, Bulgarian Split Squat…), interface toujours en
  français. La recherche accepte aussi les anciens noms français (« développé couché » trouve « Bench Press »).
  Les données existantes sont migrées automatiquement : mêmes identifiants, historique et progression intacts.
- **Suppression d’une série** pendant la séance : icône ⊖ à gauche de chaque série, sans confirmation ;
  la numérotation se met à jour et un bouton « Annuler » reste disponible quelques secondes.
- **Fin de séance immédiate** : « Terminer » enregistre tout de suite les séries réalisées, sans
  avertissement ni question, et ne modifie jamais le programme.
- **Écran de félicitations** après chaque séance (durée, exercices, séries) avec « Retour à l’accueil ».
- Le report d’une séance dans sa séance-modèle reste possible, uniquement sur demande :
  Historique → séance → ⋯ → *Reporter dans la séance-modèle*.

---

## Sommaire

1. [Démarrage rapide](#démarrage-rapide)
2. [Héberger l’application (GitHub Pages)](#héberger-lapplication-github-pages)
3. [Installer sur l’iPhone](#installer-sur-liphone)
4. [Mettre à jour l’application](#mettre-à-jour-lapplication)
5. [Sauvegardes](#sauvegardes)
6. [Architecture](#architecture)
7. [Modèle de données](#modèle-de-données)
8. [Règles de calcul](#règles-de-calcul)
9. [Faire évoluer la base de données](#faire-évoluer-la-base-de-données)
10. [Contraintes connues d’iOS](#contraintes-connues-dios)
11. [Travailler avec Claude sur ce projet](#travailler-avec-claude-sur-ce-projet)

---

## Démarrage rapide

Prérequis sur le Mac : [Node.js](https://nodejs.org) 20 ou plus récent (`node -v` pour vérifier).

```bash
npm install        # une seule fois
npm run dev        # serveur de développement : http://localhost:5173
npm test           # tests de la logique (préremplissage, stats, import/export…)
npm run build      # version de production dans dist/
npm run preview    # sert dist/ localement : http://localhost:4173
```

`npm run dev` affiche aussi une adresse réseau (ex. `http://192.168.1.20:5173`) : ouvrez-la dans Safari
sur l’iPhone, connecté au même Wi-Fi, pour tester l’interface. Le mode hors ligne et l’installation
exigent HTTPS : testez-les sur la version hébergée.

| Commande | Rôle |
|---|---|
| `npm run dev` | Développement avec rechargement à chaud |
| `npm run build` | Vérification TypeScript puis compilation dans `dist/` |
| `npm run preview` | Sert la compilation, avec service worker actif |
| `npm test` | Tests unitaires (Vitest + IndexedDB simulée) |
| `npm run typecheck` | Vérification des types uniquement |
| `python3 scripts/make_icons.py` | Régénère les icônes PNG (nécessite Pillow) |

---

## Héberger l’application (GitHub Pages)

L’hébergeur ne sert que les fichiers de l’application. **Aucune donnée d’entraînement n’y est envoyée.**

1. Créez un dépôt sur GitHub (il peut être **privé** si votre offre GitHub le permet pour Pages,
   sinon public : le code ne contient aucune donnée personnelle).
2. Sur le Mac, dans le dossier du projet :
   ```bash
   git init
   git add .
   git commit -m "Première version"
   git branch -M main
   git remote add origin https://github.com/VOTRE-NOM/muscu.git
   git push -u origin main
   ```
3. Sur GitHub : **Settings → Pages → Build and deployment → Source : GitHub Actions**.
4. Le workflow `.github/workflows/deploy.yml` lance les tests, compile et publie à chaque `push`.
   L’adresse s’affiche dans l’onglet **Actions** (ex. `https://votre-nom.github.io/muscu/`).

L’application utilise des chemins relatifs et des URL en `#/…` : elle fonctionne à la racine d’un domaine
comme dans un sous-dossier, sans configuration.

**Alternative : Cloudflare Pages.** Connectez le dépôt, commande de build `npm run build`, dossier de sortie `dist`.

---

## Installer sur l’iPhone

1. Ouvrez l’adresse publiée dans **Safari** (pas Chrome : seul Safari peut installer une PWA sur iOS).
2. Touchez le bouton **Partager** (carré avec flèche), puis **« Sur l’écran d’accueil »**, puis **Ajouter**.
3. Lancez l’app depuis son icône : elle s’ouvre en plein écran, sans barre d’adresse.
4. Ouvrez-la une fois en ligne : tout est alors mis en cache, et elle fonctionne ensuite sans réseau.

> ⚠️ Sur iOS, les données de l’app installée sont **séparées** de celles de Safari. Utilisez toujours
> l’icône de l’écran d’accueil. Si vous supprimez l’icône, iOS efface aussi ses données : exportez d’abord.

---

## Mettre à jour l’application

1. Modifiez le code (par exemple avec Claude), vérifiez avec `npm run dev` et `npm test`.
2. Augmentez la version dans `package.json` (ex. `1.0.0` → `1.1.0`) : elle s’affiche dans Paramètres.
3. `git commit -am "Description" && git push` → GitHub publie automatiquement (1 à 2 minutes).
4. Sur l’iPhone, à la prochaine ouverture en ligne, un bandeau **« Nouvelle version disponible »** apparaît.
   Touchez **Mettre à jour**.

Garanties :
- La mise à jour n’est **jamais appliquée de force**. Le bandeau est masqué pendant une séance en cours.
- Une mise à jour remplace uniquement le code. Les données (IndexedDB) ne sont jamais effacées, et
  les changements de structure passent par des migrations (voir plus bas).
- Paramètres → *Rechercher une mise à jour* force une vérification.

---

## Sauvegardes

Paramètres → **Sauvegarde** :

- **Exporter une sauvegarde** : fichier JSON complet (exercices, programmes, historique, réglages).
  Dans la feuille de partage d’iOS, choisissez **« Enregistrer dans Fichiers »**, puis **iCloud Drive**.
  La date de la dernière exportation est affichée.
- **Exporter les séries** : CSV, une ligne par série, pour Excel ou Numbers (séparateur `;`,
  virgule décimale, UTF-8, comme le veut Excel en français).
- **Importer une sauvegarde** : le fichier est entièrement **validé avant toute modification**. Un résumé
  s’affiche (nombre de séances, de programmes…), puis l’importation **remplace** les données actuelles
  en une seule transaction : en cas d’erreur, rien n’est modifié.

**Conseil :** exportez une sauvegarde chaque semaine. C’est la seule garantie absolue sur iOS.

---

## Architecture

| Choix | Pourquoi |
|---|---|
| React 19 + TypeScript + Vite | Standard, rapide, bien connu de Claude |
| Tailwind CSS 4 | Styles dans les composants, thème clair/sombre par variables CSS |
| Dexie.js (IndexedDB) | Base locale fiable, index, transactions, migrations versionnées |
| Recharts | Graphiques simples (chargés seulement sur les pages qui en ont besoin) |
| vite-plugin-pwa (Workbox) | Service worker, cache hors ligne, manifeste, mises à jour sur demande |
| @dnd-kit | Glisser-déposer tactile (poignée ≡) |
| HashRouter | Aucune configuration serveur nécessaire sur GitHub Pages |

```
src/
├── models/          Types de données (types.ts) et libellés français (labels.ts)
├── data/
│   ├── db.ts        Base IndexedDB : schéma, versions, migrations
│   ├── seed.ts      Bibliothèque initiale d'exercices + programme d'exemple
│   └── repo.ts      Toutes les opérations d'écriture (sauvegarde immédiate)
├── logic/           Logique métier PURE (sans interface, testée)
│   ├── workout.ts   Préremplissage, fin de séance, différences avec le programme
│   ├── stats.ts     Records, progression, statistiques générales
│   ├── units.ts     Conversions kg/lb, formatage, lecture des saisies
│   └── dates.ts     Semaines (lundi), périodes, formats français
├── services/        Importation/exportation (backup.ts, csv.ts, files.ts)
├── hooks/           Lecture réactive des données (useData.ts)
├── components/      Composants réutilisables (ui, Sheet, Dialogs, charts, SortableList…)
├── features/        Un dossier par écran
│   ├── home/  programs/  library/  workout/  history/  progression/  stats/  settings/
├── pwa/             Détection et application des mises à jour
├── App.tsx          Routes et barre d'onglets
└── main.tsx         Ouverture de la base puis démarrage
```

Principes : l’interface ne touche jamais IndexedDB directement pour écrire (tout passe par `data/repo.ts`),
et tous les calculs sont dans `logic/` sous forme de fonctions pures, faciles à tester et à modifier.

### Écrans et routes

| Route | Écran |
|---|---|
| `#/` | Accueil : programme actif, séance en cours, compteurs semaine/mois, dernière séance |
| `#/programmes`, `#/programmes/:id`, `…/seances/:tid` | Programmes, séances-modèles, éditeur d'exercices |
| `#/entrainement` | Choix de la séance du jour, ou séance en cours |
| `#/bravo/:id` | Écran de félicitations après une séance |
| `#/historique`, `#/historique/:id`, `…/modifier` | Liste/calendrier, détail, modification ou saisie passée |
| `#/progression`, `#/progression/exercice/:id` | Progression par exercice : graphiques, records, comparaison |
| `#/statistiques` | Statistiques générales (facultatives) |
| `#/exercices`, `#/exercices/:id` | Bibliothèque, fiche exercice, variantes |
| `#/parametres` | Unités, thème, incréments, sauvegardes, version, réinitialisation |

---

## Modèle de données

Tables IndexedDB (base `muscu`) :

| Table | Contenu |
|---|---|
| `exercises` | Exercice : **id permanent**, nom, muscles, équipement, type, unité, lien YouTube, `variantOf` |
| `programs` | Programme : nom, archivé, ordre |
| `templates` | Séance-modèle d'un programme : nom, ordre, lignes `{exerciseId, sets, repsMin, repsMax}` |
| `workouts` | Séance réalisée (`active` = en cours, `completed` = terminée) |
| `settings` | Paires clé/valeur (unité, thème, incréments, programme actif, dernière exportation) |

Une séance réalisée contient une **copie figée** de chaque exercice (nom, unité, type, cibles) et ses séries
`{weight, reps, done, warmup}`. Modifier ou supprimer un programme, ou renommer un exercice, ne modifie
donc **jamais** l'historique. Le lien avec l'exercice se fait par son identifiant permanent : renommer
« Développé couché » conserve toute sa progression.

Les **variantes** sont des exercices distincts (historique séparé) liés à l'exercice d'origine par
`variantOf` : utile quand deux machines ne donnent pas des charges comparables. Lors d'un remplacement
pendant une séance, les variantes sont proposées en premier.

---

## Règles de calcul

Ces règles sont appliquées partout de la même façon (`src/logic/stats.ts`) :

- Seules les **séries validées** (✓) des **séances terminées** comptent.
  « Terminer » clôt la séance immédiatement ; les séries non validées ne sont simplement pas enregistrées
  (ce ne sont pas des échecs) et le programme n’est jamais modifié.
- Les **échauffements** sont marqués « É », exclus des statistiques par défaut
  (interrupteur sur la page de progression d'un exercice).
- **Volume** = charge × répétitions, **uniquement** pour les poids libres et les machines.
  Les exercices au poids du corps (champ « Lest ») et avec assistance (champ « Assist. ») comptent pour les
  séries et les répétitions, pas pour le volume, afin d'éviter des chiffres trompeurs.
- **Assistance** : moins d'assistance = meilleure performance (records et graphiques inversés).
- **Records** : calculés automatiquement à partir de l'historique. Signalés par une petite étoile, sans
  animation. Aucun record n'est signalé lors de la toute première réalisation d'un exercice.
- **Groupes musculaires** : chaque exercice compte pour son muscle principal.
- **Unités** : chaque exercice a son unité ; l'historique garde l'unité d'origine et est converti à
  l'affichage (1 kg = 2,2046 lb). Le préremplissage converti est arrondi à 0,5.
- **Semaines** : du lundi au dimanche.

La progression est **consultative** : aucune recommandation, aucun score, aucune pénalité.

---

## Faire évoluer la base de données

Dans `src/data/db.ts` :

1. **Ne jamais modifier** une déclaration `this.version(n)` existante.
2. Ajouter une nouvelle version avec une migration (la version 2, noms anglais, sert d’exemple réel) :
   ```ts
   this.version(3)
     .stores({ workouts: 'id, status, date, programId, templateId, *exerciseIds, nouvelIndex' })
     .upgrade(async (tx) => {
       await tx.table('workouts').toCollection().modify((w) => {
         w.nouveauChamp = valeurParDefaut;
       });
     });
   ```
3. Passer `DATA_SCHEMA_VERSION` à `3`.
4. Dans `src/services/backup.ts`, compléter `migrateBackup()` pour convertir les anciennes sauvegardes JSON.
5. Ajouter un test dans `src/data/data.test.ts`.

Dexie applique les migrations automatiquement à l'ouverture, sans perte de données. Une sauvegarde faite
par une version **plus récente** est refusée à l'importation, avec un message clair.

---

## Contraintes connues d'iOS

- **Conservation des données** : Safari peut effacer les données d'un *site* non visité depuis 7 jours.
  Une app **installée sur l'écran d'accueil** n'est pas soumise à cette règle, et l'app demande en plus le
  stockage persistant (`navigator.storage.persist()`, état visible dans Paramètres). iOS ne donne pourtant
  aucune garantie absolue : d'où les exports réguliers.
- **Supprimer l'icône** de l'écran d'accueil supprime ses données.
- **Vidéos YouTube** : elles s'ouvrent dans YouTube ou Safari, et demandent une connexion.
- **Clavier** : les champs de poids utilisent le pavé décimal, ceux des répétitions le pavé numérique.
  La barre d'onglets se masque pendant la saisie.
- **Partage de fichiers** : l'exportation utilise la feuille de partage d'iOS (Web Share API). Si iOS la
  refuse parce que le geste est trop ancien, l'app redemande un simple toucher.
- **Tests automatisés** : ils tournent dans Chrome (aucun WebKit disponible sur l'environnement de
  développement). Faites une vérification rapide sur l'iPhone après chaque mise à jour importante.

---

## Travailler avec Claude sur ce projet

Pour demander une modification, indiquez l'écran concerné et le comportement voulu. Repères utiles :

- Interface d'une séance : `src/features/workout/` (`WorkoutEditor.tsx`, `ExerciseCard.tsx`)
- Préremplissage et fin de séance : `src/logic/workout.ts`
- Calculs et records : `src/logic/stats.ts`
- Couleurs et thème : variables en haut de `src/index.css` (une seule couleur d'accent)
- Bibliothèque initiale : `src/data/seed.ts` (ajouter des exercices avec un **nouvel** id `bi-…`,
  nom anglais puis nom français pour la recherche)
- Écran de félicitations : `src/features/workout/FinishSheet.tsx` (messages modifiables)

Avant de publier : `npm test && npm run build`.

**Fonctionnalités volontairement absentes** : chronomètre, minuterie de repos, RPE/RIR, notes, humeur,
scores, défis, séries de jours, récompenses, notifications, fonctions sociales, coach, compte, publicité,
abonnement, suivi alimentaire.
