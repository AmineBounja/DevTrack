# DevTrack — Explication du backend

## 1. Demarrage et configuration

- Classe principale : `com.devtrack.DevTrackApplication`.
- Port par defaut : `8080`, surcharge par `SERVER_PORT` (8081 dans l'environnement valide).
- Configuration : `src/main/resources/application.yml`.
- Secrets locaux : `backend/.env`, charge par
  `spring.config.import: optional:file:.env[.properties]`.
- Variables : `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `JWT_ISSUER`,
  `JWT_EXPIRATION`, `CORS_ALLOWED_ORIGINS`, `ADMIN_*`, `DEMO_DATA`,
  `DASHBOARD_ACTIVITY_LIMIT`, `SERVER_PORT`.

Au demarrage :

1. `AdminBootstrap` (`@Order(0)`) cree le compte administrateur si `ADMIN_EMAIL` est defini et
   que l'email n'existe pas. Un mot de passe vide leve une `IllegalStateException`.
2. `DemoDataSeeder` (`@Order(1)`) ne s'execute que si `app.demo-data.enabled=true` ; il cree les
   comptes demo manquants puis les projets/taches/commentaires si aucun projet n'existe.

## 2. Securite

### 2.1 Authentification

`POST /api/auth/login` :

1. `AuthService.login` cherche l'utilisateur par email (insensible a la casse).
2. Si absent, desactive, ou mot de passe incorrect -> `BadCredentialsException` (401), avec un
   message generique.
3. Sinon `JwtService.createToken` produit un JWT HS256 :

```
sub   = email
uid   = identifiant utilisateur
role  = ADMIN | PROJECT_MANAGER | DEVELOPER
iss   = app.jwt.issuer
iat   = maintenant
exp   = maintenant + app.jwt.expiration (2h)
```

La reponse contient `token`, `tokenType` (`Bearer`), `expiresIn` (secondes) et `user`.

### 2.2 Validation du token

`JwtService.parse` verifie dans l'ordre : signature `MACVerifier`, emetteur, expiration,
presence de `sub`/`uid`/`role`. Toute anomalie leve `InvalidTokenException`.

`JwtAuthenticationFilter` :

- intercepte uniquement les requetes portant `Authorization: Bearer ...` ;
- recharge l'utilisateur (`AppUserDetailsService`) pour refleter un compte desactive ;
- verifie la coherence `uid` du token / utilisateur charge ;
- ignore silencieusement un token invalide : la requete continue sans authentification et la
  chaine Spring Security renvoie 401 si la ressource est protegee.

### 2.3 Autorisation a deux niveaux

1. **Par role** (`@EnableMethodSecurity` + `@PreAuthorize`) :
   - `GET/POST /api/users` et `GET/PATCH /api/users/{id}` : ADMIN ;
   - `GET /api/users/directory` : ADMIN ou PROJECT_MANAGER ;
   - `POST /api/projects` et `POST /api/tasks` : ADMIN ou PROJECT_MANAGER.
2. **Par ressource** (`ProjectAccessService`) :
   - `canRead` : ADMIN, chef de projet, ou membre ;
   - `canManage` : ADMIN ou chef de projet ;
   - `requireReadable` / `requireManageable` levent `AccessDeniedException` (403).
3. **Par action** : `TaskService.requireProcessingRights` autorise le chef de projet **ou** le
   developpeur assigne a changer statut/priorite.

### 2.4 Matrice des permissions

| Action | ADMIN | PROJECT_MANAGER | DEVELOPER |
|---|---|---|---|
| Lister/creer/modifier des utilisateurs | oui | non | non |
| Repertoire des utilisateurs | oui | oui | non |
| Creer un projet | oui (manager au choix) | oui (lui-meme) | non |
| Modifier/supprimer un projet | tout projet | ses projets | non |
| Voir un projet | tout | les siens | ceux dont il est membre |
| Gerer les membres | tout projet | ses projets | non |
| Creer/modifier/supprimer une tache | tout projet | ses projets | non |
| Changer statut/priorite | tout | ses projets | taches assignees |
| Lire/ajouter des commentaires | projets accessibles | projets accessibles | projets accessibles |
| Modifier son commentaire | oui | oui (auteur) | oui (auteur) |
| Supprimer un commentaire | n'importe lequel | le sien | le sien |
| Profil / mot de passe | oui | oui | oui |

## 3. Modules metier

### 3.1 Authentification (`AuthController`, `AuthService`)

- `POST /api/auth/login`, `POST /api/auth/register` : publics.
- `GET /api/auth/me` : profil courant (via `UserService`).
- L'inscription cree **toujours** un `DEVELOPER` ; on ne peut pas s'auto-attribuer un role.
- Email normalise en minuscules ; doublon -> 409.

### 3.2 Utilisateurs (`UserController`, `UserService`)

- `GET /api/users?search=&role=&page=&size=` : ADMIN, pagination triee nom/prenom.
- `POST /api/users` : ADMIN, creation avec role explicite.
- `GET /api/users/directory` : ADMIN/PM, utilisateurs actifs tries pour les selects.
- `GET/PUT /api/users/me`, `PUT /api/users/me/password` : tout utilisateur authentifie.
- `GET/PATCH /api/users/{id}` : ADMIN.
- Regles d'auto-protection : un admin ne peut ni retirer son propre role ADMIN ni desactiver son
  propre compte. Le mot de passe actuel doit correspondre et le nouveau doit differer.

### 3.3 Projets (`ProjectController`, `ProjectService`)

- Liste : ADMIN voit tout, les autres voient manager/membre. Recherche par nom, tri par creation
  decroissante, pagination.
- Creation : PM -> manager = lui-meme (refus si `projectManagerId` different) ; ADMIN -> manager
  choisi ou lui-meme. Le manager doit avoir le role ADMIN ou PROJECT_MANAGER. Le manager est
  automatiquement ajoute aux membres.
- Mise a jour : le manager (ou admin) modifie nom, description et dates ; seul un ADMIN peut
  changer le chef de projet. Dates incoherentes -> 422.
- Suppression : suppression explicite des commentaires puis des taches, puis du projet
  (ordre garanti malgre les cascades).
- Membres : liste avec charge (total, terminees, en retard), ajout d'un compte actif non membre,
  retrait interdit pour le chef de projet ; les taches de l'utilisateur retire sont desassignees.

### 3.4 Taches (`TaskController`, `TaskService`)

- Liste filtree : `projectId`, `status`, `priority`, `assigneeId`, `search` (titre),
  `page`, `size`, `sort`.
- Portee : ADMIN -> tout ; autres -> uniquement les projets accessibles. Si l'utilisateur n'a
  aucun projet, une page vide est renvoyee sans requete supplementaire.
- Creation/modification/suppression : chef de projet ou admin du projet.
- Assignation : l'utilisateur doit etre actif et membre du projet (ou en etre le manager).
- `PATCH /{id}/status` et `PATCH /{id}/priority` : manager du projet ou developpeur assigne.
- Tri : liste blanche `createdAt`, `updatedAt`, `dueDate`, `priority`, `status`, `title` ;
  champ inconnu -> `createdAt` (protection contre l'injection de tri).

### 3.5 Commentaires (`CommentService`)

- `GET/POST /api/tasks/{id}/comments` : tout utilisateur ayant acces au projet.
- `PUT /api/comments/{id}` : auteur ou ADMIN.
- `DELETE /api/comments/{id}` : auteur ou ADMIN.
- Auteur et date sont renseignes par le serveur, jamais par le client.

### 3.6 Dashboard (`DashboardController`, `DashboardService`)

`GET /api/dashboard` calcule en une passe :

- projets accessibles, projets actifs, total taches, terminees, en cours, en retard ;
- repartition par statut et priorite (valeurs a zero incluses) ;
- dernieres activites (taches mises a jour + commentaires recents, tronquees a 10).

Un utilisateur sans projet recoit une structure complete avec des zeros, pas une erreur.

## 4. API

### 4.1 Endpoints

| Methode | URL | Description | Statut succes |
|---|---|---|---|
| POST | `/api/auth/login` | Connexion | 200 |
| POST | `/api/auth/register` | Inscription (DEVELOPER) | 201 |
| GET | `/api/auth/me` | Profil courant | 200 |
| GET | `/api/users` | Liste utilisateurs (ADMIN) | 200 |
| POST | `/api/users` | Creer un utilisateur (ADMIN) | 201 |
| GET | `/api/users/directory` | Repertoire actif (ADMIN/PM) | 200 |
| GET | `/api/users/me` | Profil | 200 |
| PUT | `/api/users/me` | Modifier son profil | 200 |
| PUT | `/api/users/me/password` | Changer son mot de passe | 204 |
| GET | `/api/users/{id}` | Detail utilisateur (ADMIN) | 200 |
| PATCH | `/api/users/{id}` | Modifier role/etat (ADMIN) | 200 |
| GET | `/api/projects` | Liste projets accessibles | 200 |
| POST | `/api/projects` | Creer un projet | 201 |
| GET | `/api/projects/{id}` | Detail projet | 200 |
| PUT | `/api/projects/{id}` | Modifier un projet | 200 |
| DELETE | `/api/projects/{id}` | Supprimer un projet | 204 |
| GET | `/api/projects/{id}/members` | Membres + charge | 200 |
| POST | `/api/projects/{id}/members` | Ajouter un membre | 201 |
| DELETE | `/api/projects/{id}/members/{userId}` | Retirer un membre | 204 |
| GET | `/api/tasks` | Liste/filtres taches | 200 |
| POST | `/api/tasks` | Creer une tache | 201 |
| GET | `/api/tasks/{id}` | Detail tache | 200 |
| PUT | `/api/tasks/{id}` | Modifier une tache | 200 |
| DELETE | `/api/tasks/{id}` | Supprimer une tache | 204 |
| PATCH | `/api/tasks/{id}/status` | Changer le statut | 200 |
| PATCH | `/api/tasks/{id}/priority` | Changer la priorite | 200 |
| GET | `/api/tasks/{id}/comments` | Commentaires d'une tache | 200 |
| POST | `/api/tasks/{id}/comments` | Ajouter un commentaire | 201 |
| PUT | `/api/comments/{id}` | Modifier un commentaire | 200 |
| DELETE | `/api/comments/{id}` | Supprimer un commentaire | 204 |
| GET | `/api/dashboard` | Statistiques et activites | 200 |

Swagger UI : `/swagger-ui.html` ; spec OpenAPI : `/v3/api-docs` (19 chemins exposes).

### 4.2 Format de pagination

```json
{
  "content": [],
  "page": 0,
  "size": 20,
  "totalElements": 0,
  "totalPages": 0
}
```

La taille est bornee entre 1 et 100 (`clampSize`) ; une page negative est ramenee a 0.

### 4.3 Erreurs

`ApiExceptionHandler` renvoie `application/problem+json` :

| Exception | Statut | Usage |
|---|---|---|
| `MethodArgumentNotValidException` | 400 | validation DTO + map `errors` champ/message |
| `ConstraintViolationException` | 400 | validation de parametres |
| `HttpMessageNotReadable...` | 400 | JSON malforme / enum inconnu |
| `AuthenticationException` | 401 | identifiants invalides |
| `AccessDeniedException` | 403 | role ou ressource interdit |
| `NotFoundException` | 404 | ressource absente |
| `ConflictException` | 409 | email deja utilise |
| `DataIntegrityViolationException` | 409 | contrainte SQL |
| `BusinessException` | 422 | regle metier (dates, manager, membre, etc.) |
| `Exception` | 500 | erreur inattendue, journalisee |

Le filtre de securite produit egalement du ProblemDetail pour les 401/403 avant le controleur.

## 5. Validation

Bean Validation sur les DTO records :

- noms : `@NotBlank`, `@Size(max = 80)` ;
- email : `@NotBlank @Email @Size(max = 180)` ;
- mot de passe : 8 a 72 caracteres, au moins une lettre et un chiffre (`@Pattern`) ;
- projet : nom <= 120, description <= 5000, dates `@NotNull` ;
- tache : titre <= 150, priorite `@NotNull`, projet `@NotNull` ;
- commentaire : contenu non vide, <= 2000 ;
- role/statut/priorite : enums typés, une valeur inconnue produit un 400.

Des regles metier complementaires sont dans les services (dates, appartenance, auto-protection).

## 6. Transactions et mapping

- `@Transactional` sur les services d'ecriture, `readOnly = true` sur les lectures.
- `open-in-view: false` : le mapping des DTO se fait dans la transaction du service.
- Entites jamais renvoyees : `UserMapper`, `ProjectMapper`, `TaskMapper`, `CommentMapper`
  produisent des records (`UserResponse`, `UserSummary`, `ProjectResponse`, etc.).
- `default_batch_fetch_size: 25` pour limiter les N+1 sur les associations lazy.
- `saveAndFlush` lorsque l'identifiant ou les timestamps sont necessaires immediatement.

## 7. Tests

`backend/src/test` contient **25 tests**, tous verifies en execution :

| Classe | Nombre | Portee |
|---|---|---|
| `AuthServiceTest` | 5 | inscription, doublon, login valide/invalide, compte desactive |
| `ProjectServiceTest` | 6 | manager impose, changement de manager, role manager, dates, retrait membre |
| `TaskServiceTest` | 6 | droits statut/priorite, assigne membre, creation |
| `CommentServiceTest` | 5 | ajout, edition auteur, moderation admin, refus |
| `DevTrackApiIntegrationTest` | 3 | securite API, cycle projet/tache, gestion utilisateurs |

Configuration de test (`application-test.yml`) : H2 en mode PostgreSQL, Flyway desactive,
`ddl-auto: create-drop`. Les tests d'integration utilisent MockMvc et de vrais JWT.

Resultat : `Tests run: 25, Failures: 0, Errors: 0, Skipped: 0`.
