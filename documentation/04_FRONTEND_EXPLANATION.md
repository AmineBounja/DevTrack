# DevTrack — Explication du frontend

## 1. Rôle du frontend

Le frontend est une application monopage (SPA) React qui consomme uniquement l'API REST
Spring Boot. Il ne contient aucune donnée métier en dur : projets, tâches, commentaires,
utilisateurs et statistiques proviennent tous de PostgreSQL via le backend.

- URL de développement vérifiée : `http://localhost:5174`
- API appelée via le proxy Vite : `/api/**` → `http://localhost:8081`
- Authentification : jeton JWT stocké dans `localStorage` puis envoyé en en-tête
  `Authorization: Bearer <token>`

## 2. Stack et versions

| Technologie | Version | Usage |
|---|---|---|
| React | 19.3.1 | Composants et état local |
| React DOM | 19.3.1 | Rendu |
| TypeScript | 5.9.3 | Typage strict |
| Vite | 7.3.7 | Serveur de développement et build |
| React Router DOM | 7.18.4 | Routage SPA |
| Axios | 1.21.0 | Client HTTP et intercepteurs |
| Material UI | 9.5.0 | Composants d'interface |
| MUI Icons | 9.5.0 | Icônes `*Outlined` |
| Emotion | 11.14.0 | Moteur de style de MUI |
| Recharts | 3.10.1 | Graphiques du tableau de bord |
| react-is | 19.3.0 | Compatibilité Recharts / React 19 |

Le projet TypeScript active `strict`, `noUnusedLocals` et `noUnusedParameters`.
La commande `npm run build` exécute `tsc --noEmit` avant `vite build` : une erreur de type
bloque donc la production.

## 3. Arborescence

```text
frontend/
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── main.tsx                 # Providers + montage React
    ├── App.tsx                  # Table de routage
    ├── theme.ts                 # Thème MUI (couleurs, typographie, composants)
    ├── labels.ts                # Libellés et styles des rôles/statuts/priorités
    ├── utils.ts                 # Dates, initiales, retard, helpers
    ├── api/
    │   ├── client.ts            # Axios, jeton, intercepteurs, messages d'erreur
    │   ├── auth.ts              # login, register, me
    │   ├── users.ts             # utilisateurs, annuaire, profil, mot de passe
    │   ├── projects.ts          # projets et membres
    │   ├── tasks.ts             # tâches, statut, priorité, commentaires
    │   ├── dashboard.ts         # statistiques
    │   └── types.ts             # Contrats TypeScript de l'API
    ├── auth/
    │   └── AuthContext.tsx      # Utilisateur courant, login/logout/refresh
    ├── components/
    │   ├── AppLayout.tsx        # Sidebar, topbar, menu utilisateur
    │   ├── AuthShell.tsx        # Mise en page des écrans publics
    │   ├── Chips.tsx            # Badges priorité/statut/projet
    │   ├── ConfirmDialog.tsx    # Confirmation destructive réutilisable
    │   ├── EmptyState.tsx       # État vide illustré
    │   ├── EntityAvatar.tsx     # Avatar à initiales déterministes
    │   ├── FeedbackProvider.tsx # Snackbars succès/erreur/info
    │   ├── Loaders.tsx          # Loader plein écran et loader de section
    │   ├── PageHeader.tsx       # Titre, sous-titre, retour, actions
    │   ├── ProjectFormDialog.tsx# Création/édition d'un projet
    │   ├── ProtectedRoute.tsx   # Garde d'authentification et de rôle
    │   ├── StatCard.tsx         # Carte de statistique
    │   └── TaskFormDialog.tsx   # Création/édition d'une tâche
    └── pages/
        ├── LoginPage.tsx        # Connexion + comptes de démo
        ├── RegisterPage.tsx     # Inscription
        ├── DashboardPage.tsx    # Statistiques et graphiques
        ├── ProjectsPage.tsx     # Liste de projets (cartes)
        ├── ProjectDetailPage.tsx# Vue d'ensemble + équipe
        ├── KanbanPage.tsx       # Tableau Kanban drag-and-drop
        ├── TasksPage.tsx        # Liste paginée et filtres
        ├── TaskDetailPage.tsx   # Détail, suivi, commentaires
        ├── AdminUsersPage.tsx   # Gestion des utilisateurs (ADMIN)
        ├── ProfilePage.tsx      # Profil et mot de passe
        └── NotFoundPage.tsx     # Page 404
```

## 4. Démarrage et composition des providers

`src/main.tsx` monte l'application avec cet ordre :

```text
StrictMode
└── ThemeProvider (thème MUI)
    └── CssBaseline
        └── BrowserRouter
            └── FeedbackProvider (snackbars)
                └── AuthProvider (utilisateur courant)
                    └── App (routes)
```

Cet ordre est important : les pages consomment à la fois le routeur, le feedback et
l'authentification. `AuthProvider` est sous `FeedbackProvider` car il n'affiche pas de
notification lui-même.

### Configuration Vite

`vite.config.ts` lit `VITE_BACKEND_URL` et `VITE_DEV_PORT` :

```ts
const backendUrl = process.env.VITE_BACKEND_URL || fileEnv.VITE_BACKEND_URL || 'http://localhost:8080';
const devPort = Number(process.env.VITE_DEV_PORT || fileEnv.VITE_DEV_PORT || 5173);
```

Le proxy transmet `/api` au backend avec `changeOrigin: true`. Le navigateur ne fait donc
jamais d'appel cross-origin en développement : les cookies ne sont pas utilisés, seul le
jeton Bearer circule.

Commande utilisée pour le port 5174 :

```bash
VITE_BACKEND_URL=http://localhost:8081 VITE_DEV_PORT=5174 npm run dev
```

## 5. Routage et contrôle d'accès

| Route | Page | Accès |
|---|---|---|
| `/login` | `LoginPage` | Public uniquement |
| `/register` | `RegisterPage` | Public uniquement |
| `/` | `DashboardPage` | Authentifié |
| `/projects` | `ProjectsPage` | Authentifié |
| `/projects/:projectId` | `ProjectDetailPage` (onglet vue d'ensemble) | Authentifié + accès projet |
| `/projects/:projectId/members` | `ProjectDetailPage` (onglet équipe) | Authentifié + accès projet |
| `/projects/:projectId/board` | `KanbanPage` | Authentifié + accès projet |
| `/tasks` | `TasksPage` | Authentifié |
| `/tasks/:taskId` | `TaskDetailPage` | Authentifié + accès projet |
| `/profile` | `ProfilePage` | Authentifié |
| `/admin/users` | `AdminUsersPage` | `ADMIN` uniquement |
| `*` | `NotFoundPage` | Authentifié |

`ProtectedRoute` :

1. Affiche `FullPageLoader` tant que `AuthContext.loading` est vrai ;
2. redirige vers `/login` avec `state.from` si aucun utilisateur ;
3. redirige vers `/` si un tableau `roles` est fourni et ne contient pas le rôle courant.

`PublicOnlyRoute` empêche un utilisateur déjà connecté de revoir `/login` ou `/register`.

Le contrôle côté frontend améliore l'expérience mais **n'est pas la sécurité** : chaque
endpoint est de nouveau protégé côté backend (Spring Security + règles métier).

## 6. Gestion de l'authentification

`AuthContext.tsx` expose `user`, `loading`, `login`, `register`, `logout` et `refresh`.

Cycle de vie :

1. Au montage, `refresh()` vérifie la présence du jeton dans `localStorage`.
2. S'il existe, `GET /api/auth/me` recharge l'utilisateur (rôle et état à jour).
3. En cas d'échec, le jeton est supprimé et `user` passe à `null`.
4. `login()` et `register()` enregistrent le jeton (`setToken`) puis l'utilisateur.
5. `logout()` supprime le jeton et vide l'état, puis `AppLayout` navigue vers `/login`.

Le jeton est conservé sous la clé `devtrack.token`. La déconnexion est purement locale :
le JWT reste valide jusqu'à expiration côté serveur (2 h par défaut), ce qui est une
limite assumée d'un modèle stateless sans liste de révocation.

### Intercepteurs Axios

- **Requête** : ajoute `Authorization: Bearer <token>` si un jeton existe.
- **Réponse** : sur un `401` autre que `/auth/login`, émet l'événement
  `devtrack:unauthorized`. `AuthContext` écoute cet événement, supprime le jeton et vide
  l'utilisateur ; `ProtectedRoute` redirige alors vers `/login`.
- `errorMessage()` extrait prioritairement le premier message de `ProblemDetail.errors`,
  puis `detail`, puis `title`, avec un fallback générique.

## 7. Couche API

Chaque domaine possède son module dans `src/api/`. Les fonctions sont typées et retournent
directement les données (`response.data`), ce qui garde les pages lisibles.

Exemples de contrats :

```ts
listProjects(filters): Promise<Page<Project>>
listTasks(filters): Promise<Page<Task>>
changeTaskStatus(id, status): Promise<Task>
fetchMembers(projectId): Promise<Member[]>
fetchDashboard(): Promise<Dashboard>
```

`src/api/types.ts` reflète les DTO du backend : `User`, `UserSummary`, `Project`, `Member`,
`Task`, `Comment`, `Activity`, `Dashboard`, `Page<T>`, `ProblemDetail`. Aucune entité JPA
n'est exposée, donc aucun champ interne (mot de passe, relations Hibernate) ne fuit dans
les types frontend.

## 8. Pages

### 8.1 Connexion (`LoginPage`)

- Formulaire e-mail / mot de passe, bouton afficher/masquer.
- Cinq comptes de démonstration cliquables qui préremplissent le formulaire.
- Redirection vers la page demandée (`state.from`) après connexion.
- Erreur affichée dans une `Alert` à partir du `ProblemDetail` du backend.

### 8.2 Inscription (`RegisterPage`)

Crée un compte `DEVELOPER` (le rôle est imposé par le backend). Contrôles de confirmation
du mot de passe côté client, validation finale côté serveur.

### 8.3 Tableau de bord (`DashboardPage`)

- Six cartes : projets, projets actifs, tâches, terminées, en cours, en retard.
- Camembert Recharts de répartition par statut (`PieChart`).
- Histogramme Recharts de répartition par priorité (`BarChart`).
- Liste des dernières activités (tâches modifiées et commentaires), cliquable vers le
  détail de la tâche.
- États : loader, erreur avec bouton « Réessayer », état vide si aucune tâche.
- Portée des chiffres : l'API renvoie uniquement les projets accessibles à l'utilisateur
  (tous pour un administrateur). Un développeur voit donc ses propres chiffres.

### 8.4 Projets (`ProjectsPage`)

- Grille de cartes avec statut, avancement, chef, nombre de tâches/membres, dates.
- Recherche différée de 350 ms, pagination de 9 éléments.
- Bouton « Nouveau projet » pour `ADMIN` et `PROJECT_MANAGER` uniquement.
- Menu d'actions (modifier/supprimer) uniquement pour l'admin ou le chef du projet.
- Dialogue de confirmation avant suppression.

### 8.5 Détail du projet (`ProjectDetailPage`)

Deux onglets synchronisés avec l'URL :

- **Vue d'ensemble** : description, compteurs (tâches, terminées, restantes, retards),
  barre d'avancement, équipe, informations, accès au Kanban, actions rapides.
- **Équipe** : tableau des membres avec rôle, charge de travail, retards et action de
  retrait. Ajout d'un membre via un dialogue filtré sur les utilisateurs non membres.

Le bouton d'accès à l'équipe affiche « Gérer » pour un gestionnaire et « Voir l'équipe »
pour les autres. Les boutons d'administration sont masqués si `canManage` est faux.

### 8.6 Kanban (`KanbanPage`)

- Quatre colonnes fixes : `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`.
- Cartes : priorité, titre, responsable, échéance (rouge si en retard).
- Glisser-déposer HTML5 natif (`draggable`, `onDragStart`, `onDragOver`, `onDrop`).
- Alternative accessible : menu « Déplacer vers… » sur chaque carte.
- Mise à jour optimiste : le statut change immédiatement, puis `PATCH /api/tasks/{id}/status`.
  En cas d'erreur, l'état précédent est restauré et une snackbar explique l'échec.
- Filtres locaux : recherche par titre, priorité, responsable.
- Seuls le chef de projet, l'admin ou le développeur assigné peuvent déplacer une carte.
- Bouton « Actualiser » et création de tâche pour les gestionnaires.

### 8.7 Tâches (`TasksPage`)

- Table paginée (10 par page) : tâche, projet, priorité, statut, responsable, échéance.
- Filtres serveur : projet, statut, priorité, responsable, recherche par titre.
- Raccourci « Mes tâches » qui force `assigneeId = utilisateur courant`.
- Recherche différée, réinitialisation des filtres, états vides différenciés.
- Les responsables proposés proviennent de l'annuaire (admin/chef) et des tâches visibles.

### 8.8 Détail d'une tâche (`TaskDetailPage`)

- Description, statut, priorité, projet, retard.
- Panneau « Suivi » : changement de statut et de priorité (chef/admin ou assigné).
- Panneau latéral : responsable, échéance, dates de création/mise à jour, navigation.
- Commentaires : ajout, modification et suppression. L'auteur ou un admin peut modifier
  ou supprimer ; les contrôles sont masqués sinon, et le backend revérifie.
- Modification/suppression de la tâche réservées au chef de projet ou à l'admin.
- Confirmations destructives et snackbars de résultat.

### 8.9 Administration des utilisateurs (`AdminUsersPage`)

- Route protégée par rôle `ADMIN` côté routeur.
- Table paginée : utilisateur, rôle, statut, date de création.
- Recherche et filtre par rôle.
- Création d'utilisateur avec validation (mot de passe ≥ 8 caractères, lettre + chiffre).
- Édition : prénom, nom, rôle, activation/désactivation.
- Auto-protection : un admin ne peut pas retirer son propre rôle ni désactiver son compte
  (contrôles désactivés dans l'UI, règles aussi appliquées côté service).

### 8.10 Profil (`ProfilePage`)

- Carte d'identité : avatar, nom, e-mail, rôle, statut, date d'inscription.
- Mise à jour du prénom et du nom, suivie de `refresh()` pour synchroniser le contexte.
- Changement de mot de passe : ancien mot de passe, nouveau, confirmation, contrôles de
  longueur, de composition et de différence avec l'ancien.
- Rappel des permissions des trois rôles.

## 9. Composants transverses

| Composant | Responsabilité |
|---|---|
| `AppLayout` | Sidebar responsive (drawer mobile), topbar collante, titre calculé depuis l'URL, menu profil/déconnexion, entrée admin conditionnelle |
| `AuthShell` | Carte centrée pour login/inscription, fond dégradé |
| `PageHeader` | Titre, sous-titre, lien retour, zone d'actions |
| `FeedbackProvider` | Snackbar MUI unique, `success` / `error` / `info`, fermeture auto 4 s |
| `ConfirmDialog` | Dialogue de confirmation avec état de chargement et variante destructive |
| `EmptyState` | Icône, titre, description, action optionnelle |
| `Loaders` | `FullPageLoader` (auth) et `SectionLoader` (pages) |
| `EntityAvatar` | Initiales et couleur déterministe à partir de l'identifiant |
| `Chips` | `PriorityChip`, `StatusChip`, `ProjectStatusChip` |
| `StatCard` | Valeur, libellé, icône, couleur |
| `ProjectFormDialog` | Création/édition, validation des dates, choix du chef pour un admin |
| `TaskFormDialog` | Création/édition, priorité à la création, assignation aux membres |

## 10. Stratégie d'état

Il n'y a volontairement ni Redux ni React Query :

- **État global** : uniquement l'utilisateur connecté (`AuthContext`) et les snackbars
  (`FeedbackProvider`).
- **État local** : chaque page charge ses données avec `useState` + `useEffect` +
  `useCallback`, ce qui rend le flux explicite et facilite l'explication en entretien.
- **Après mutation** : la page recharge la ressource concernée ou met à jour la liste en
  mémoire (Kanban optimiste, ajout de commentaire).
- **Annulation** : les recherches utilisent un `setTimeout` nettoyé, et les requêtes
  lancées en parallèle utilisent `Promise.all`.

Cette approche est adaptée à la taille du projet. Pour un usage plus large, React Query
apporterait cache, déduplication et invalidation.

## 11. Design et expérience utilisateur

- Thème MUI personnalisé : primaire indigo `#4F46E5`, fond `#F8FAFC`, coins arrondis,
  typographie hiérarchisée.
- Sidebar sombre `#0F172A`, topbar blanche translucide.
- Badges cohérents : gris (basse/à faire), bleu (moyenne/en cours), violet (révision),
  ambre (haute), rouge (critique/retard), vert (terminée).
- Responsive : grilles adaptatives, drawer temporaire sous `md`, tableaux scrollables,
  colonnes Kanban horizontales sur mobile.
- Accessibilité de base : boutons icônes avec `aria-label`, labels de formulaires,
  alternative au drag-and-drop, focus visible MUI.
- Feedback systématique : loaders, alertes, snackbars, confirmations, états vides.

## 12. Build et qualité

Commandes vérifiées :

```bash
cd frontend
npm run typecheck   # tsc --noEmit
npm run build       # typecheck + vite build
npm run preview     # prévisualisation du build
```

Le build de production passe. Vite signale un avertissement de taille de bundle
(environ 1,16 Mo) dû à MUI et Recharts ; ce n'est pas une erreur. Une optimisation
possible serait le découpage manuel des chunks (`manualChunks`) ou l'import direct des
modules, mais elle n'a pas été nécessaire pour ce livrable.

## 13. Limites connues

- Pas de rafraîchissement automatique ni de WebSocket : les données changent au
  rechargement, à l'action ou via « Actualiser » sur le Kanban.
- Pas de téléversement de fichiers ni d'avatar image.
- Pas de gestion de la réinitialisation de mot de passe par e-mail.
- Pas de tests frontend automatisés (Vitest/Playwright) ; la vérification a été faite
  manuellement dans le navigateur et via `tsc`.
- Le jeton est dans `localStorage`, donc exposé en cas de XSS. La parade principale est
  l'absence d'injection HTML (React échappe le contenu) et une CSP à ajouter en production.
- La 404 authentifiée est rendue dans le layout ; une route inconnue hors layout redirige
  vers `/`.
