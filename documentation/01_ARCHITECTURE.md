# DevTrack — Architecture

## 1. Vue d'ensemble

DevTrack est un **monolithe modulaire** compose de deux applications :

- **Backend** : API REST Spring Boot 3.5.16 / Java 21, PostgreSQL 17, Flyway, JWT HS256.
- **Frontend** : SPA React 19 / TypeScript 5.9 / Vite 7 / Material UI 9 / Recharts.

Le frontend ne contient aucune donnee metier en dur : toutes les listes, compteurs et
graphiques proviennent de l'API, elle-meme alimentee par PostgreSQL.

```
+--------------------------- Navigateur ---------------------------+
|  React 19 + TypeScript + MUI + Recharts (Vite dev server)        |
|  AuthContext (JWT) -> modules api/*.ts -> Axios (/api)            |
+---------------------------------+--------------------------------+
                                  | HTTPS/HTTP + Bearer JWT
                                  v
+--------------------------- Backend -------------------------------+
|  JwtAuthenticationFilter -> SecurityFilterChain (@PreAuthorize)   |
|  Controller -> Service -> Repository (Spring Data JPA)            |
|  DTO records <-> Mappers ; ApiExceptionHandler (ProblemDetail)    |
+---------------------------------+--------------------------------+
                                  | JDBC / HikariCP
                                  v
+-------------------------- PostgreSQL -----------------------------+
|  users | projects | project_members | tasks | comments            |
|  Schema versionne par Flyway (V1__init_schema.sql)                |
+-------------------------------------------------------------------+
```

## 2. Stack et versions verifiees

| Couche | Technologie | Version |
|---|---|---|
| Langage backend | Java (Temurin) | 21.0.13 |
| Framework | Spring Boot | 3.5.16 |
| Securite | Spring Security | 6.5.x (via Boot) |
| Persistance | Spring Data JPA / Hibernate | 6.6.53.Final |
| Migration | Flyway | 11.x (via Boot) |
| Base | PostgreSQL | 17.11, port 5433 |
| JWT | Nimbus JOSE+JWT | 10.9.1 |
| Documentation API | springdoc-openapi | 2.8.9 |
| Tests | JUnit 5 + Mockito + MockMvc | via spring-boot-starter-test |
| Build backend | Maven Wrapper | 3.10.0 |
| Frontend | React / React DOM | 19.3.1 |
| Langage frontend | TypeScript (strict) | 5.9.3 |
| Bundler | Vite | 7.3.7 |
| UI | Material UI + icons | 9.5.0 |
| Routage | React Router DOM | 7.18.4 |
| HTTP | Axios | 1.21.0 |
| Graphiques | Recharts | 3.10.1 |

## 3. Architecture backend

### 3.1 Couches

```
controller  : exposent les routes HTTP, recoivent les DTO valides, renvoient des DTO
service     : regles metier, autorisations fines, transactions
repository  : Spring Data JPA + Specifications + requetes JPQL agregees
entity      : modele persistant (jamais serialise)
dto         : contrats d'entree/sortie (records + Bean Validation)
mapper      : conversion entity -> DTO (classes finales, methodes statiques)
security    : JWT, filtre, UserPrincipal, configuration Spring Security
exception   : exceptions metier + gestionnaire global ProblemDetail
config      : audit JPA, OpenAPI
bootstrap   : creation du compte admin et des donnees de demonstration
```

Dependances autorisees : `controller -> service -> repository -> entity`.
Un controleur ne depend jamais directement d'un repository.

### 3.2 Arborescence Java

```
com.devtrack
├── bootstrap/   AdminBootstrap, DemoDataSeeder
├── common/      PageResponse
├── config/      JpaAuditingConfig, OpenApiConfig
├── controller/  Auth, User, Project, Task, Comment, Dashboard
├── dto/         auth, user, project, task, comment, dashboard
├── entity/      User, Role, Project, Task, TaskStatus, TaskPriority, Comment
├── exception/   NotFound, Business, Conflict, ApiExceptionHandler
├── mapper/      UserMapper, ProjectMapper, TaskMapper, CommentMapper
├── repository/  User, Project, Task, Comment
├── security/    JwtService, JwtAuthenticationFilter, UserPrincipal, SecurityConfig
└── service/     Auth, User, Project, ProjectAccess, Task, Comment, Dashboard
```

### 3.3 Flux d'une requete authentifiee

1. Le client envoie `Authorization: Bearer <jwt>`.
2. `JwtAuthenticationFilter` (OncePerRequestFilter) :
   - extrait le token ;
   - `JwtService.parse` verifie la signature HMAC, l'emetteur, l'expiration et les claims ;
   - recharge l'utilisateur via `AppUserDetailsService` ;
   - verifie que l'id du token correspond et que le compte est actif ;
   - place un `UserPrincipal` dans le `SecurityContext`.
3. La `SecurityFilterChain` applique les regles d'URL, puis `@PreAuthorize` les regles de role.
4. Le controleur valide le corps (`@Valid`) et appelle le service.
5. Le service verifie les droits metier (`ProjectAccessService`), applique la transaction et
   renvoie des DTO via les mappers.
6. En cas d'erreur, `ApiExceptionHandler` renvoie un `ProblemDetail` JSON.

### 3.4 Securite

- Sessions **stateless** (`SessionCreationPolicy.STATELESS`), CSRF desactive car pas de cookie de session.
- JWT **HS256** : claims `sub` (email), `uid`, `role`, `iss`, `iat`, `exp`.
- Mots de passe : **BCrypt cost 12**, jamais renvoyes ni journalises.
- Deux niveaux d'autorisation :
  - **role** : `@PreAuthorize` (ex. gestion utilisateurs reservee a ADMIN) ;
  - **ressource** : `ProjectAccessService` (admin, chef de projet ou membre).
- CORS restreint aux origines configurees (`app.cors.allowed-origins`).
- Reponses 401/403 au format ProblemDetail, y compris au niveau du filtre.

### 3.5 Performance et donnees

- `open-in-view: false` : aucun chargement lazy hors transaction.
- Les compteurs de dashboard et de projets utilisent des requetes **agregees**
  (`countByProjectIds`, `projectTaskStats`, `memberStats`, `group by status/priority`).
- `default_batch_fetch_size: 25` limite les requetes N+1 lors du mapping des associations lazy.
- Pagination systematique sur les listes projets/taches/utilisateurs (taille bornee a 100).
- Index SQL sur les cles etrangeres, statuts, priorites et dates d'echeance.

## 4. Architecture frontend

### 4.1 Couches

```
main.tsx
└── ThemeProvider + CssBaseline
    └── BrowserRouter
        └── FeedbackProvider (snackbars succes/erreur/info)
            └── AuthProvider (JWT + /auth/me)
                └── App (routes)
                    ├── PublicOnlyRoute -> Login / Register
                    └── ProtectedRoute -> AppLayout
                        ├── Sidebar / Topbar / Drawer mobile
                        └── Pages -> modules api/*.ts -> Axios
```

### 4.2 Etat

- **AuthContext** : utilisateur courant, chargement initial, login/register/logout/refresh.
- Etat local par page (`useState`/`useEffect`), pas de Redux : le perimetre ne le justifie pas.
- **FeedbackProvider** centralise les notifications (aucune alerte native bloquante).
- Le token est stocke dans `localStorage` (`devtrack.token`) et injecte par un intercepteur Axios.
- Toute reponse 401 (hors login) declenche l'evenement `devtrack:unauthorized`, qui vide la session.

### 4.3 Routage

| Route | Page | Acces |
|---|---|---|
| `/login` | LoginPage | public uniquement |
| `/register` | RegisterPage | public uniquement |
| `/` | DashboardPage | authentifie |
| `/projects` | ProjectsPage | authentifie |
| `/projects/:projectId` | ProjectDetailPage (vue d'ensemble) | authentifie |
| `/projects/:projectId/members` | ProjectDetailPage (equipe) | authentifie |
| `/projects/:projectId/board` | KanbanPage | authentifie |
| `/tasks` | TasksPage | authentifie |
| `/tasks/:taskId` | TaskDetailPage | authentifie |
| `/profile` | ProfilePage | authentifie |
| `/admin/users` | AdminUsersPage | ADMIN |
| `*` | NotFoundPage | authentifie |

Le filtrage des actions (boutons creer/modifier/supprimer) est double : masquage UI **et**
verification serveur. Le backend reste la source de verite.

### 4.4 Composants partages

`AppLayout`, `AuthShell`, `PageHeader`, `StatCard`, `EntityAvatar`, `Chips`
(statut/priorite/role), `EmptyState`, `Loaders`, `ConfirmDialog`, `FeedbackProvider`,
`ProtectedRoute`, `ProjectFormDialog`, `TaskFormDialog`.

## 5. Decisions d'architecture

| Decision | Raison |
|---|---|
| Monolithe modulaire | Perimetre fonctionnel coherent, deploiement simple, pas de besoin microservices. |
| JWT stateless | API REST sans session serveur, adaptee a une SPA. |
| DTO records + mappers | Contrats stables, pas de fuite du modele JPA, validation centralisee. |
| ProblemDetail | Format d'erreur standard, exploitable par le frontend. |
| Specifications JPA | Filtres dynamiques (statut, priorite, assigne, recherche) sans multiplication de methodes. |
| Requetes agregees | Dashboard et progression calcules en base, pas en memoire. |
| Flyway + `ddl-auto: validate` | Le schema est versionne, Hibernate ne le modifie jamais. |
| MUI + Recharts | UI coherente, accessible, graphiques declaratifs. |
| Drag & drop HTML5 natif | Fonctionnalite Kanban sans dependance supplementaire. |

## 6. Limites assumees

- Pas de rafraichissement automatique du dashboard (bouton/actualisation de page).
- Pas de token de rafraichissement : expiration 2 h, reconnexion necessaire.
- Pas de notifications temps reel (WebSocket), hors perimetre.
- Pas de Docker : Docker n'etait pas disponible dans l'environnement de validation ;
  l'execution locale (PostgreSQL + JAR + Vite) a ete verifiee de bout en bout.
- Le bundle frontend n'est pas encore code-split (un chunk ~1,16 MB) ; acceptable pour ce perimetre.
