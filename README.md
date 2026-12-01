# DevTrack

DevTrack est une plateforme full-stack de **gestion de projets et de tâches** avec tableau
Kanban, destinée aux équipes qui veulent suivre l'avancement de leurs projets et la charge
de chaque membre.

- **Backend** : Java 21, Spring Boot 3.5.16, Spring Security, JWT, Spring Data JPA,
  Bean Validation, Flyway, PostgreSQL 17, JUnit 5 + Mockito, Swagger/OpenAPI.
- **Frontend** : React 19, TypeScript 5.9 strict, Vite 7, React Router 7, Axios,
  Material UI 9, Recharts.
- **Architecture** : monolithe modulaire, API REST `/api/**`, DTO uniquement (aucune
  entité JPA exposée).

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Rôles et permissions](#rôles-et-permissions)
- [Stack et versions](#stack-et-versions)
- [Arborescence](#arborescence)
- [Démarrage rapide](#démarrage-rapide)
- [Comptes de démonstration](#comptes-de-démonstration)
- [Tests exécutés](#tests-exécutés)
- [API](#api)
- [Documentation](#documentation)
- [Limites et évolutions](#limites-et-évolutions)

## Fonctionnalités

### Authentification et comptes

- Inscription publique (rôle `DEVELOPER`), connexion, déconnexion.
- JWT signé HS256, durée 2 h par défaut.
- Profil : modification du prénom/nom, changement de mot de passe.
- Mots de passe hachés avec BCrypt (coût 12), jamais renvoyés par l'API.
- Comptes désactivables ; un compte désactivé ne peut plus se connecter ni utiliser un
  ancien jeton.

### Projets

- Liste paginée et recherche par nom.
- Création, modification, suppression selon les droits.
- Nom, description, date de début, date limite, chef de projet.
- Statut dérivé : `ACTIVE`, `COMPLETED`, `OVERDUE`.
- Progression calculée à partir des tâches terminées.
- Gestion des membres : ajout, retrait, charge de travail, retards.
- Un chef de projet ne peut pas être retiré ; le retrait d'un membre désassigne ses tâches.

### Tâches

- CRUD complet avec titre, description, priorité, statut, échéance, assigné, projet.
- Priorités : `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`.
- Statuts : `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`.
- Filtres par projet, statut, priorité, responsable ; recherche par titre.
- Tri sécurisé par liste blanche de champs.
- Assignation limitée aux membres actifs du projet.
- Changement de statut/priorité autorisé au chef, à l'admin ou au développeur assigné.

### Tableau Kanban

- Quatre colonnes correspondant aux quatre statuts.
- Cartes avec priorité, titre, responsable et échéance.
- Glisser-déposer HTML5 avec persistance immédiate via `PATCH /api/tasks/{id}/status`.
- Mise à jour optimiste avec rollback et notification en cas d'échec.
- Alternative accessible par menu « Déplacer vers… ».
- Filtres locaux par titre, priorité et responsable.

### Tableau de bord

- Six indicateurs : projets, projets actifs, tâches, terminées, en cours, en retard.
- Répartition par statut (camembert Recharts).
- Répartition par priorité (histogramme Recharts).
- Dernières activités (tâches modifiées et commentaires).
- Données limitées aux projets accessibles à l'utilisateur, calculées depuis PostgreSQL.

### Commentaires

- Ajout, modification et suppression sur la page de détail d'une tâche.
- Auteur, date, rôle.
- Seul l'auteur ou un administrateur peut modifier/supprimer.

### Administration

- Liste paginée et recherche des utilisateurs.
- Création de comptes avec rôle.
- Modification du rôle et activation/désactivation.
- Auto-protection : un admin ne peut pas retirer son propre rôle ni se désactiver.

### Expérience utilisateur

- Layout responsive : sidebar, topbar, menu utilisateur, navigation mobile.
- Cartes de statistiques, tables, badges, barres de progression.
- Dialogues de confirmation pour les actions destructives.
- Snackbars de succès/erreur, loaders, états vides et boutons « Réessayer ».
- Formulaires validés côté client et côté serveur.

## Rôles et permissions

| Action | ADMIN | PROJECT_MANAGER | DEVELOPER |
|---|---|---|---|
| Voir tous les projets | Oui | Projets dirigés ou dont il est membre | Projets dont il est membre |
| Créer un projet | Oui, pour tout chef valide | Oui, pour lui-même | Non |
| Modifier/supprimer un projet | Oui | Projets qu'il dirige | Non |
| Changer le chef de projet | Oui | Non | Non |
| Ajouter/retirer des membres | Oui | Projets qu'il dirige | Non |
| Créer une tâche | Oui | Projets qu'il dirige | Non |
| Modifier/supprimer une tâche | Oui | Projets qu'il dirige | Non |
| Changer statut/priorité | Oui | Projets qu'il dirige | Tâches assignées |
| Lire les commentaires | Oui | Projets accessibles | Projets accessibles |
| Commenter | Oui | Projets accessibles | Projets accessibles |
| Modifier/supprimer un commentaire | Tous | Les siens | Les siens |
| Gérer les utilisateurs | Oui | Non | Non |

La sécurité est appliquée côté backend (Spring Security + services). Les contrôles
frontend ne servent qu'à masquer les actions non disponibles.

## Stack et versions

| Composant | Version |
|---|---|
| Java | Temurin 21.0.13+9 (portable) |
| Spring Boot | 3.5.16 |
| Spring Security | 6.5.x |
| Hibernate | 6.6.x |
| Flyway | 11.x |
| PostgreSQL | 17.11 |
| Nimbus JOSE+JWT | 10.9.1 |
| springdoc OpenAPI | 2.8.9 |
| Maven Wrapper | 3.10.0 |
| React / React DOM | 19.3.1 |
| TypeScript | 5.9.3 |
| Vite | 7.3.7 |
| Material UI | 9.5.0 |
| React Router DOM | 7.18.4 |
| Axios | 1.21.0 |
| Recharts | 3.10.1 |
| Node.js | 24.18.0 |

## Arborescence

```text
DevTrack/
├── README.md
├── .gitignore
├── .tools/
│   └── jdk-21.0.13+9/              # JDK Temurin portable
├── backend/
│   ├── .env                        # secrets locaux (gitignoré)
│   ├── .env.example                # modèle sans secret
│   ├── mvnw / mvnw.cmd
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/devtrack/
│       │   │   ├── DevTrackApplication.java
│       │   │   ├── bootstrap/      # admin + données de démonstration
│       │   │   ├── common/         # PageResponse
│       │   │   ├── config/         # audit JPA, OpenAPI
│       │   │   ├── controller/     # 6 controllers REST
│       │   │   ├── dto/            # records de requête/réponse
│       │   │   ├── entity/         # User, Project, Task, Comment, enums
│       │   │   ├── exception/      # exceptions + handler global
│       │   │   ├── mapper/         # entités → DTO
│       │   │   ├── repository/     # Spring Data JPA + agrégats
│       │   │   ├── security/       # JWT, filtre, principal, config
│       │   │   └── service/        # règles métier et accès
│       │   └── resources/
│       │       ├── application.yml
│       │       └── db/migration/V1__init_schema.sql
│       └── test/
│           ├── java/com/devtrack/
│           │   ├── DevTrackApiIntegrationTest.java
│           │   └── service/        # 4 classes de tests unitaires
│           └── resources/application-test.yml
├── frontend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── index.html
│   └── src/
│       ├── main.tsx / App.tsx / theme.ts / labels.ts / utils.ts
│       ├── api/                    # client Axios + modules par domaine
│       ├── auth/                   # AuthContext
│       ├── components/             # layout, dialogues, feedback, loaders…
│       └── pages/                  # 11 pages
└── documentation/
    ├── 01_ARCHITECTURE.md
    ├── 02_DATABASE.md
    ├── 03_BACKEND_EXPLANATION.md
    ├── 04_FRONTEND_EXPLANATION.md
    ├── 05_INTERVIEW_PREPARATION.md
    └── 06_COMMANDS.md
```

## Démarrage rapide

### Prérequis

- Java 21 (le JDK portable est fourni dans `.tools/`)
- Node.js 20+ et npm (testé avec Node 24.18.0)
- PostgreSQL 17 sur le port **5433**
- Base `devtrack_db` et rôle `devtrack`

### 1. Base de données

Créer le rôle et la base une seule fois (avec un compte PostgreSQL administrateur) :

```sql
CREATE ROLE devtrack LOGIN PASSWORD 'mot-de-passe-identique-a-backend-.env';
CREATE DATABASE devtrack_db OWNER devtrack;
```

Le schéma est appliqué automatiquement par Flyway au démarrage du backend.

### 2. Lancement rapide (Windows PowerShell)

```powershell
.\start-devtrack.ps1
```

Ou manuellement dans deux terminaux :

**Backend (`http://localhost:8082`)** :
```powershell
cd backend
$env:JAVA_HOME = (Resolve-Path "..\.tools\jdk-21.0.13+9").Path
.\mvnw.cmd spring-boot:run
```

- API : `http://localhost:8082`
- Swagger : `http://localhost:8082/swagger-ui.html`
- OpenAPI : `http://localhost:8082/v3/api-docs`

Les secrets sont lus depuis `backend/.env` (copier `backend/.env.example` puis adapter).
Le port `8082` est configuré par défaut pour éviter tout conflit avec `8080`/`8081`.

### 3. Frontend (`http://localhost:5174`)

```powershell
cd frontend
npm install
npm run dev
```

- Application : `http://localhost:5174`

Le proxy Vite transmet `/api` vers `http://localhost:8082`. Aucun appel cross-origin n'est
nécessaire en développement ; le CORS reste configuré pour `http://localhost:5173` et `5174`.

### 4. Vérifications

```bash
# Sans jeton : 401 attendu
curl -i http://localhost:8082/api/dashboard

# Connexion
curl -s -X POST http://localhost:8082/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@devtrack.local","password":"Admin@12345"}'
```

Commandes détaillées, réinitialisation de la base et dépannage :
[documentation/06_COMMANDS.md](documentation/06_COMMANDS.md).

## Comptes de démonstration

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | `admin@devtrack.local` | `Admin@12345` |
| Chef de projet | `manager@devtrack.local` | `Manager@12345` |
| Développeuse | `lina@devtrack.local` | `Lina@12345` |
| Développeur | `sam@devtrack.local` | `Sam@12345` |
| Développeuse | `nora@devtrack.local` | `Nora@12345` |

Données de démonstration vérifiées en base : **5 utilisateurs, 3 projets, 13 tâches,
5 commentaires, 10 appartenances**.

> Le bootstrap admin ne modifie pas un compte existant. Si `ADMIN_PASSWORD` change dans
> `.env`, utiliser la page Profil pour changer le mot de passe.

## Tests exécutés

### Backend

```bash
cd backend
./mvnw test
```

Résultat vérifié :

```text
Tests run: 25, Failures: 0, Errors: 0, Skipped: 0
```

| Classe | Tests | Couverture principale |
|---|---|---|
| `AuthServiceTest` | 5 | inscription, doublon, connexion, compte désactivé, jeton |
| `ProjectServiceTest` | 6 | création, rôles, dates, gestion, membres |
| `TaskServiceTest` | 6 | création, assignation, statut, droits |
| `CommentServiceTest` | 5 | lecture, création, auteur, admin |
| `DevTrackApiIntegrationTest` | 3 | sécurité HTTP, cycle projet/tâche, administration |

Les tests utilisent H2 en mode PostgreSQL et ne touchent pas la base de développement.
Rapports : `backend/target/surefire-reports/`.

### Frontend

```bash
cd frontend
npm run typecheck
npm run build
```

Les deux commandes passent. Le build Vite signale un bundle d'environ 1,16 Mo (MUI +
Recharts) ; c'est un avertissement de performance, pas une erreur.

### Vérifications manuelles dans le navigateur

Les parcours suivants ont été exercés avec le backend et PostgreSQL réels :

- connexion admin et développeur ;
- tableau de bord avec chiffres réels et portée par rôle ;
- liste, détail, création et suppression de projet ;
- ajout et retrait de membre ;
- Kanban : déplacement d'une carte, rechargement, persistance, retour à l'état initial ;
- recherche et filtres de tâches ;
- ajout et suppression de commentaire ;
- création d'utilisateur et validation du formulaire ;
- changement de mot de passe (chemin d'erreur) ;
- accès refusé à `/admin/users` pour un développeur ;
- contrôles désactivés sur une tâche non assignée.

## API

Base : `/api`. Authentification : `Authorization: Bearer <jwt>`.

### Auth

| Méthode | Chemin | Accès |
|---|---|---|
| POST | `/auth/register` | Public |
| POST | `/auth/login` | Public |
| GET | `/auth/me` | Authentifié |

### Utilisateurs

| Méthode | Chemin | Accès |
|---|---|---|
| GET | `/users` | ADMIN |
| POST | `/users` | ADMIN |
| GET | `/users/directory` | ADMIN, PROJECT_MANAGER |
| GET | `/users/me` | Authentifié |
| PUT | `/users/me` | Authentifié |
| PUT | `/users/me/password` | Authentifié |
| GET | `/users/{id}` | ADMIN |
| PATCH | `/users/{id}` | ADMIN |

### Projets

| Méthode | Chemin | Accès |
|---|---|---|
| GET | `/projects` | Authentifié (liste filtrée) |
| POST | `/projects` | ADMIN, PROJECT_MANAGER |
| GET | `/projects/{id}` | Accès au projet |
| PUT | `/projects/{id}` | Chef du projet ou ADMIN |
| DELETE | `/projects/{id}` | Chef du projet ou ADMIN |
| GET | `/projects/{id}/members` | Accès au projet |
| POST | `/projects/{id}/members` | Chef du projet ou ADMIN |
| DELETE | `/projects/{id}/members/{userId}` | Chef du projet ou ADMIN |

### Tâches et commentaires

| Méthode | Chemin | Accès |
|---|---|---|
| GET | `/tasks` | Authentifié (liste filtrée) |
| POST | `/tasks` | ADMIN, PROJECT_MANAGER + gestion du projet |
| GET | `/tasks/{id}` | Accès au projet |
| PUT | `/tasks/{id}` | Chef du projet ou ADMIN |
| DELETE | `/tasks/{id}` | Chef du projet ou ADMIN |
| PATCH | `/tasks/{id}/status` | Chef, ADMIN ou assigné |
| PATCH | `/tasks/{id}/priority` | Chef, ADMIN ou assigné |
| GET | `/tasks/{id}/comments` | Accès au projet |
| POST | `/tasks/{id}/comments` | Accès au projet |
| PUT | `/comments/{id}` | Auteur ou ADMIN |
| DELETE | `/comments/{id}` | Auteur ou ADMIN |

### Dashboard

| Méthode | Chemin | Accès |
|---|---|---|
| GET | `/dashboard` | Authentifié (données filtrées) |

Codes utilisés : `200`, `201`, `204`, `400` (validation), `401` (non authentifié),
`403` (interdit), `404` (introuvable), `409` (conflit), `422` (règle métier), `500`.
Les erreurs suivent le format `ProblemDetail` (`application/problem+json`).

## Documentation

| Document | Contenu |
|---|---|
| [01_ARCHITECTURE.md](documentation/01_ARCHITECTURE.md) | Architecture, couches, flux, sécurité, performances, décisions |
| [02_DATABASE.md](documentation/02_DATABASE.md) | Modèle relationnel, tables, contraintes, calculs, données de démo |
| [03_BACKEND_EXPLANATION.md](documentation/03_BACKEND_EXPLANATION.md) | Configuration, JWT, modules, endpoints, erreurs, tests |
| [04_FRONTEND_EXPLANATION.md](documentation/04_FRONTEND_EXPLANATION.md) | Routes, état, API, pages, composants, Kanban |
| [05_INTERVIEW_PREPARATION.md](documentation/05_INTERVIEW_PREPARATION.md) | 64 questions/réponses alignées sur le code |
| [06_COMMANDS.md](documentation/06_COMMANDS.md) | Commandes exactes, comptes, tests, dépannage |

## Limites et évolutions

- **Docker** : non installé dans l'environnement de réalisation ; aucun `docker-compose.yml`
  n'est fourni pour ne pas livrer un composant non testé. Le backend et le frontend sont
  déjà paramétrables par variables d'environnement.
- **JWT** : pas de refresh token ni de révocation serveur ; le logout supprime le jeton
  côté client. Une évolution consisterait à ajouter des jetons courts + rotation.
- **Temps réel** : pas de WebSocket ; les données sont rafraîchies à l'action ou via le
  bouton « Actualiser » du Kanban.
- **Tests frontend** : pas de Vitest/Playwright ; validation par `tsc`, build et parcours
  navigateur manuels.
- **Bundle** : environ 1,16 Mo ; un découpage des chunks est possible.
- **Git** : dépôt initialisé sur la branche `main` avec un `.gitignore` opérationnel
  (`.env`, `target`, `node_modules`, `dist`, `.tools` exclus). Aucun commit n'a été créé
  automatiquement ; à vous de valider le premier commit.
- **Sécurité de production** : ajouter HTTPS, CSP, rate limiting sur `/auth/login`,
  en-têtes de sécurité et supervision.

## Sécurité — points clés

- Aucun mot de passe en clair : BCrypt coût 12.
- Secrets (base, JWT, admin) dans `backend/.env`, gitignoré ; `.env.example` sans secret.
- API stateless, CSRF désactivé car aucun cookie d'authentification.
- Toutes les routes sont fermées par défaut, sauf login/register/Swagger.
- Autorisations à deux niveaux : rôles (`@PreAuthorize`) + règles métier par ressource.
- Entités JPA jamais exposées ; DTO records uniquement.
- Validation Bean Validation + contraintes SQL (`CHECK`, clés étrangères, unicité).
- Erreurs normalisées sans fuite de détail technique (500 journalisé côté serveur).
