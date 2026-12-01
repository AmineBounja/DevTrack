# DevTrack — Préparation à l'entretien

Cette fiche contient **64 questions/réponses** alignées sur le code réellement livré.
Les chemins cités permettent de retrouver l'implémentation exacte.

---

## A. Vue d'ensemble et architecture

### 1. Présente DevTrack en 30 secondes.

DevTrack est une application full-stack de gestion de projets et de tâches avec un tableau
Kanban. Trois rôles (`ADMIN`, `PROJECT_MANAGER`, `DEVELOPER`) accèdent à des projets, des
tâches, des commentaires et un tableau de bord calculé depuis PostgreSQL. Le backend est
un monolithe modulaire Spring Boot 3.5 / Java 21 sécurisé par JWT ; le frontend est une
SPA React 19 / TypeScript / Material UI servie par Vite.

### 2. Pourquoi un monolithe modulaire plutôt que des microservices ?

Le domaine est fortement couplé (un projet contient des tâches, qui contiennent des
commentaires) et l'équipe est réduite. Un monolithe modulaire donne une seule transaction
ACID, un seul déploiement et un débogage simple. Les packages `controller`, `service`,
`repository`, `security`, `mapper` matérialisent les frontières ; on pourrait extraire un
service plus tard sans réécrire le domaine. Les microservices auraient ajouté latence,
cohérence distribuée et complexité opérationnelle sans bénéfice ici.

### 3. Pourquoi séparer controller, service et repository ?

- **Controller** : HTTP uniquement (verbes, statuts, validation d'entrée, récupération du
  `UserPrincipal`).
- **Service** : règles métier, transactions, autorisations fines.
- **Repository** : accès aux données et requêtes agrégées.

Cette séparation permet de tester les règles sans serveur HTTP et évite qu'un controller
manipule directement des entités ou des `EntityManager`.

### 4. Pourquoi ne jamais exposer les entités JPA ?

Une entité contient des relations paresseuses, des champs sensibles (`passwordHash`) et
un cycle de vie Hibernate. La sérialiser directement provoquerait des fuites de données,
des `LazyInitializationException` et un couplage entre le contrat public et le schéma.
Toutes les réponses passent par des DTO records (`dto/**`) construits par les mappers
(`mapper/**`).

### 5. Comment les DTO sont-ils construits ?

Ce sont des `record` immuables. Les mappers sont des classes finales à méthodes statiques,
par exemple `ProjectMapper.toResponse(project, taskCount, doneTaskCount)` et
`TaskMapper.toResponse(task)`. Les compteurs agrégés sont passés en paramètres pour éviter
que le mapper déclenche des requêtes supplémentaires.

### 6. Où sont centralisées les règles d'accès aux projets ?

Dans `ProjectAccessService` :

- `requireReadable` : admin, chef de projet ou membre ;
- `requireManageable` : admin ou chef de projet ;
- `canRead` / `canManage` : variantes booléennes utilisées par les services de tâches.

Cela évite de dupliquer la même condition dans chaque service.

### 7. Pourquoi deux niveaux d'autorisation ?

Le premier niveau, dans `SecurityConfig`, exige un JWT valide pour toute requête hors
login/register/Swagger. Le second niveau exprime les règles fines :

- `@PreAuthorize` pour les rôles statiques (`/api/users` réservé ADMIN, création de projet
  et de tâche réservée ADMIN/PROJECT_MANAGER) ;
- vérifications dans les services pour les règles dépendantes des données (être chef de
  *ce* projet, être assigné à *cette* tâche).

Un contrôle au niveau URL ne peut pas savoir si l'utilisateur est le chef du projet ciblé.

### 8. Décris le flux d'une requête authentifiée.

1. Le navigateur envoie `Authorization: Bearer <jwt>`.
2. `JwtAuthenticationFilter` parse et vérifie le jeton.
3. Il recharge l'utilisateur par e-mail via `AppUserDetailsService`, vérifie que l'`uid`
   du jeton correspond et que le compte est actif.
4. Il place un `UsernamePasswordAuthenticationToken` dans le `SecurityContext`.
5. Spring Security applique `@PreAuthorize`, puis le controller appelle le service.
6. Le service vérifie l'accès aux données, applique la règle métier et renvoie un DTO.
7. En cas d'erreur, `ApiExceptionHandler` produit un `ProblemDetail`.

---

## B. Spring Boot et configuration

### 9. Quelles versions et pourquoi ?

Java 21 (LTS, virtual threads disponibles), Spring Boot 3.5.16 (Spring Framework 6.2,
Spring Security 6.5, Hibernate 6.6), PostgreSQL 17, React 19, TypeScript 5.9, Vite 7,
MUI 9. Spring Boot 3.x est la ligne compatible Jakarta EE 10 et Java 21 ; les versions sont
figées dans `pom.xml` et `package.json`.

### 10. Comment les secrets sont-ils chargés ?

`application.yml` contient des placeholders `${DB_PASSWORD:...}`. Le backend importe
optionnellement `backend/.env` grâce à
`spring.config.import: optional:file:.env[.properties]`. Le fichier `.env` réel est
gitignoré ; `.env.example` ne contient que des valeurs factices. Aucun mot de passe réel
n'est écrit dans le code ou dans la documentation.

### 11. Pourquoi Flyway avec `ddl-auto: validate` ?

Flyway applique `V1__init_schema.sql` et garde l'historique dans
`flyway_schema_history`. Hibernate ne modifie jamais le schéma : `validate` échoue au
démarrage si une entité ne correspond pas aux tables. Cela évite les modifications
implicites et rend le schéma reproductible. En test, Flyway est désactivé et Hibernate
crée le schéma H2 (`create-drop`).

### 12. À quoi sert `spring.jpa.open-in-view: false` ?

Par défaut, Spring Boot garde une session Hibernate ouverte pendant le rendu de la
réponse, ce qui masque des requêtes paresseuses et allonge la durée de vie de la session.
Le désactiver force le chargement des données nécessaires dans la couche service, ce qui
rend les requêtes explicites et évite les surprises de performance.

### 13. Comment les dates de création et de mise à jour sont-elles gérées ?

Les entités `User`, `Project`, `Task` et `Comment` utilisent `@EntityListeners(AuditingEntityListener.class)`,
`@CreatedDate` et `@LastModifiedDate` sur des `Instant`. `JpaAuditingConfig` active
`@EnableJpaAuditing`. PostgreSQL stocke des `TIMESTAMPTZ` et Hibernate est configuré en
UTC (`hibernate.jdbc.time_zone: UTC`), ce qui évite les décalages.

### 14. Pourquoi `default_batch_fetch_size: 25` ?

Les relations `@ManyToOne` sont paresseuses et les projets chargent leurs membres. Sans
batch fetching, afficher N projets peut déclencher N requêtes pour les managers ou les
membres (phénomène N+1). Le batch fetching regroupe les chargements par paquets de 25.
Les statistiques de liste utilisent en plus des requêtes agrégées (`projectTaskStats`,
`memberStats`) pour éviter de compter tâche par tâche.

### 15. Comment Swagger est-il configuré et protégé ?

`springdoc-openapi-starter-webmvc-ui` 2.8.9 expose `/v3/api-docs` et
`/swagger-ui.html`. `OpenApiConfig` déclare le schéma de sécurité `bearerAuth`. Dans
`SecurityConfig`, seuls `/v3/api-docs/**`, `/swagger-ui/**`, `/swagger-ui.html` et
`/error` sont publics ; le reste de l'API exige un jeton. Vérifié : Swagger répond en
`302` vers l'interface et l'OpenAPI renvoie `200`.

---

## C. Sécurité et JWT

### 16. Comment les mots de passe sont-ils stockés ?

Jamais en clair. `SecurityConfig` déclare un `BCryptPasswordEncoder(12)`. À l'inscription,
à la création d'utilisateur et au changement de mot de passe, on stocke
`passwordEncoder.encode(...)` dans `password_hash`. La connexion compare avec
`passwordEncoder.matches(...)`. Le coût 12 est un compromis sécurité/performance.

### 17. Comment le JWT est-il créé ?

`JwtService.createToken(User)` construit un `JWTClaimsSet` avec :

- `sub` = e-mail,
- `iss` = `devtrack`,
- `iat` / `exp` (2 h par défaut),
- `uid` = identifiant,
- `role` = nom du rôle.

Il est signé en **HS256** avec Nimbus JOSE+JWT (`MACSigner`) et une clé dérivée de
`JWT_SECRET`. La réponse d'authentification contient `token`, `tokenType` (`Bearer`),
`expiresIn` et l'utilisateur.

### 18. Comment le JWT est-il vérifié ?

`JwtService.parse` :

1. parse le `SignedJWT` ;
2. vérifie la signature (`MACVerifier`) ;
3. vérifie l'émetteur ;
4. vérifie que l'expiration existe et n'est pas passée ;
5. vérifie la présence de `uid`, `role` et `sub` ;
6. convertit le rôle en enum.

Toute anomalie lève `InvalidTokenException`, capturée par le filtre qui nettoie le
contexte de sécurité.

### 19. Pourquoi un filtre avant `UsernamePasswordAuthenticationFilter` ?

Parce qu'il n'y a pas de formulaire Spring Security : l'authentification vient d'un
jeton. Le filtre personnalisé doit s'exécuter avant les filtres classiques pour peupler le
`SecurityContext` avant les décisions d'autorisation. `OncePerRequestFilter` garantit une
seule exécution par requête.

### 20. Pourquoi une session stateless et CSRF désactivé ?

L'API est consommée par un client qui envoie un Bearer token, pas un cookie de session.
`SessionCreationPolicy.STATELESS` évite de stocker un contexte serveur et facilite le
scaling. CSRF protège les requêtes authentifiées par cookie ; ici il n'y a pas de cookie
d'authentification, donc la protection est désactivée. En revanche, le jeton ne doit
jamais être placé dans un cookie sans ajouter CSRF.

### 21. Quelle différence entre 401 et 403 ?

- **401 Unauthorized** : aucun jeton valide, jeton expiré ou identifiants incorrects.
  `AuthenticationEntryPoint` renvoie un `application/problem+json`.
- **403 Forbidden** : l'utilisateur est authentifié mais n'a pas le droit d'effectuer
  l'action. `AccessDeniedHandler` ou l'exception du service produit la réponse.

### 22. Comment un compte désactivé est-il bloqué ?

À la connexion, `AuthService.login` refuse si `!user.isEnabled()`. À chaque requête, le
filtre vérifie `principal.isEnabled()` avant de placer l'authentification. Un
administrateur peut désactiver un compte via `PATCH /api/users/{id}` ; l'effet est
immédiat, même si l'ancien JWT n'est pas encore expiré, car l'utilisateur est rechargé
depuis la base.

### 23. Le rôle contenu dans le jeton est-il la source de vérité ?

Non. Le rôle du jeton est parsé pour diagnostic, mais l'autorisation utilise le
`UserPrincipal` rechargé depuis la base (`AppUserDetailsService`), et
`UserPrincipal.getAuthorities()` construit `ROLE_<role>` à partir de l'entité. Un
changement de rôle prend donc effet à la requête suivante. C'est plus sûr qu'un rôle figé
dans un jeton de 2 heures.

### 24. Comment fonctionne le CORS ?

`SecurityConfig.corsConfigurationSource()` lit `app.cors.allowed-origins` (variable
`CORS_ALLOWED_ORIGINS`), autorise les méthodes GET/POST/PUT/PATCH/DELETE/OPTIONS, tous les
en-têtes, expose `Authorization`, avec `allowCredentials=true` et un cache de 3600 s. La
configuration locale autorise `localhost` et `127.0.0.1` sur 5173 et 5174. Les origines
sont explicites, jamais `*`, car `allowCredentials` l'interdit.

### 25. Pourquoi le logout ne révoque-t-il pas le jeton ?

Le modèle est stateless : le serveur ne stocke pas les jetons émis. Le logout supprime le
jeton du `localStorage`, donc le navigateur ne peut plus l'envoyer, mais un jeton copié
reste valide jusqu'à `exp`. Pour une révocation réelle, il faudrait une liste de jetons
révoqués (Redis), des jetons de courte durée avec refresh token, ou des sessions
serveur. C'est une limite assumée et documentée.

### 26. Comment les endpoints publics sont-ils déclarés ?

Dans `SecurityConfig` :

```java
.requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
.requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/register").permitAll()
.requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html", "/error").permitAll()
.anyRequest().authenticated()
```

Tout le reste est fermé par défaut : un nouvel endpoint est protégé automatiquement,
sauf oubli explicite.

---

## D. Base de données et JPA

### 27. Décris le modèle relationnel.

- `users` : comptes, rôle, activation, hash BCrypt.
- `projects` : nom, description, dates, chef (`project_manager_id`).
- `project_members` : table de jointure N-N entre projets et utilisateurs.
- `tasks` : titre, description, priorité, statut, échéance, assigné, projet.
- `comments` : contenu, auteur, tâche.

Les clés étrangères garantissent l'intégrité, avec `ON DELETE CASCADE` sur les tâches
d'un projet, les commentaires d'une tâche et la jointure des membres.

### 28. Pourquoi une table `project_members` plutôt qu'une liste dans `projects` ?

Un membre peut participer à plusieurs projets et un projet a plusieurs membres : c'est un
N-N. La table de jointure avec clé primaire composite `(project_id, user_id)` évite les
doublons et permet les index nécessaires. Elle est matérialisée par un
`@ManyToMany` + `@JoinTable`.

### 29. Pourquoi `@ManyToOne(fetch = LAZY)` et quel est le risque N+1 ?

Charger systématiquement le chef, l'assigné ou le projet serait coûteux. Le chargement
paresseux ne charge que sur accès. Le risque est de déclencher une requête par élément
dans une boucle (N+1). Les parades utilisées sont : requêtes agrégées, `default_batch_fetch_size`,
et chargement explicite dans les transactions de service. Pour un cas extrême, on
utiliserait `@EntityGraph` ou des projections.

### 30. Comment sont calculés la progression et le statut d'un projet ?

`ProjectMapper.toResponse` :

- progression = `round(doneTasks * 100 / taskCount)`, ou 0 si aucune tâche ;
- `COMPLETED` si `taskCount > 0 && doneTaskCount == taskCount` ;
- sinon `OVERDUE` si `dueDate < today` ;
- sinon `ACTIVE`.

Le statut est donc dérivé, jamais stocké, ce qui évite les incohérences.

### 31. Comment est calculé « en retard » pour une tâche ?

Côté SQL et backend : `dueDate < today` **et** statut différent de `DONE`
(`TaskRepository.countOverdue`). Côté frontend, `isTaskOverdue(task)` applique la même
règle et affiche l'échéance en rouge. Une tâche sans échéance n'est jamais en retard.

### 32. Que se passe-t-il à la suppression d'un projet ?

`ProjectService.delete` vérifie d'abord que l'utilisateur peut gérer le projet, puis
supprime explicitement les commentaires du projet, les tâches du projet, puis le projet.
Les suppressions en masse utilisent `@Modifying` avec `flushAutomatically` et
`clearAutomatically` pour éviter des entités obsolètes dans le contexte de persistance.
Les contraintes `ON DELETE CASCADE` servent de filet de sécurité.

### 33. Que se passe-t-il quand on retire un membre ?

Le chef de projet ne peut pas être retiré. Pour les autres, `removeMember` retire
l'utilisateur de la collection, puis désassigne toutes ses tâches du projet
(`assignee = null`) et les sauvegarde. Les tâches restent donc dans le projet, mais sans
responsable, au lieu de créer une référence invalide.

### 34. Pourquoi des contraintes `CHECK` en base en plus de Bean Validation ?

Bean Validation protège l'API, mais pas un import SQL, un script ou un bug interne. Les
`CHECK` sur `role`, `priority`, `status` et les dates garantissent l'intégrité au niveau
du stockage. C'est une défense en profondeur ; les messages utilisateur restent gérés par
le backend.

---

## E. Règles métier

### 35. Qui peut créer un projet, et à qui peut-il l'assigner ?

Seuls `ADMIN` et `PROJECT_MANAGER` (`@PreAuthorize` + contrôle service). Un chef de
projet ne peut créer que pour lui-même ; un administrateur peut choisir un autre chef via
`projectManagerId`. Le chef désigné doit avoir le rôle `ADMIN` ou `PROJECT_MANAGER`, et il
est automatiquement ajouté aux membres. Les dates sont validées (`dueDate >= startDate`).

### 36. Qui peut modifier ou supprimer un projet ?

Uniquement l'administrateur ou le chef de ce projet (`requireManageable`). Un chef de
projet ne peut pas changer le chef : seul un administrateur peut réassigner le projet. Le
nouveau chef est ajouté aux membres.

### 37. Qui peut voir un projet et ses tâches ?

Un administrateur voit tout. Un chef voit les projets qu'il dirige. Un développeur voit
les projets dont il est membre. La lecture passe par `requireReadable`, et les listes
`/api/projects` et `/api/tasks` sont filtrées en base sur ces projets accessibles, pas
seulement masquées côté UI.

### 38. Qui peut créer une tâche ?

`ADMIN` et `PROJECT_MANAGER` via `@PreAuthorize`, puis le service exige que
l'utilisateur puisse gérer le projet ciblé. Un chef ne peut donc pas créer une tâche dans
le projet d'un autre chef. Le développeur ne peut pas créer de tâche.

### 39. Qui peut modifier le contenu d'une tâche (titre, description, échéance, assigné) ?

Le chef du projet ou un administrateur (`update` appelle `requireManageable`). Le
développeur assigné ne peut pas changer le titre, la description ou l'assignation ; il
peut seulement faire avancer le statut et la priorité.

### 40. Qui peut changer le statut ou la priorité d'une tâche ?

Le chef du projet, un administrateur, ou le développeur assigné à cette tâche
(`requireProcessingRights`). C'est ce qui permet au Kanban d'être utilisable par les
développeurs sans leur donner les droits d'administration du projet.

### 41. Qui peut créer, modifier et supprimer un commentaire ?

- Créer : tout utilisateur ayant accès en lecture au projet (admin, chef, membre).
- Modifier/supprimer : l'auteur ou un administrateur.

Le backend revérifie toujours ; l'UI masque simplement les boutons non autorisés.

### 42. Peut-on assigner n'importe quel utilisateur à une tâche ?

Non. `TaskService.resolveAssignee` exige un compte actif et un utilisateur membre du
projet ou son chef. Sinon, `BusinessException` (422). Cela empêche d'assigner une tâche à
quelqu'un qui ne verrait même pas le projet.

### 43. Comment le tableau de bord limite-t-il les données et calcule-t-il les indicateurs ?

`DashboardService` récupère les identifiants de projets accessibles (tous pour un admin),
puis calcule :

- total projets = nombre d'identifiants ;
- projets actifs = total − projets terminés ;
- terminé = projet avec au moins une tâche et toutes les tâches `DONE` ;
- en retard = tâches non `DONE` dont l'échéance est passée ;
- répartitions par statut et priorité via `GROUP BY` ;
- activités = 10 dernières tâches modifiées + 10 derniers commentaires, triés et limités
  par `app.dashboard.activity-limit` (10 par défaut).

Un utilisateur sans projet reçoit des compteurs à zéro et des maps complétées à zéro.

---

## F. API, validation et erreurs

### 44. Quels verbes et codes HTTP sont utilisés ?

- `GET` pour lire, `POST` pour créer, `PUT` pour remplacer, `PATCH` pour une modification
  partielle (statut, priorité, utilisateur), `DELETE` pour supprimer.
- `200` lecture/mise à jour, `201` création (`@ResponseStatus(HttpStatus.CREATED)`), `204` suppression,
  `400` validation, `401` non authentifié, `403` interdit, `404` introuvable,
  `409` conflit, `422` règle métier, `500` erreur inattendue.

### 45. Comment la pagination est-elle normalisée ?

`PageResponse<T>` contient `content`, `page`, `size`, `totalElements`, `totalPages`.
Les services bornent `page >= 0` et `size` entre 1 et 100, avec des valeurs par défaut.
Le frontend reçoit donc toujours la même forme, que ce soit pour les projets, les tâches
ou les utilisateurs.

### 46. Comment le tri est-il sécurisé ?

`TaskService.resolveSort` n'accepte que les champs d'une liste blanche :
`createdAt`, `updatedAt`, `dueDate`, `priority`, `status`, `title`. Toute autre valeur
retombe sur `createdAt`. Cela empêche l'injection de propriétés JPA arbitraires via le
paramètre `sort`.

### 47. Comment les erreurs sont-elles centralisées ?

`ApiExceptionHandler` (`@RestControllerAdvice`) intercepte les exceptions et renvoie des
`ProblemDetail` :

- `NotFoundException` → 404,
- `BusinessException` → 422,
- `ConflictException` / `DataIntegrityViolationException` → 409,
- validation → 400 avec une map `errors`,
- `AccessDeniedException` → 403,
- `AuthenticationException` → 401,
- `Exception` → 500 journalisée, sans détail technique au client.

### 48. Comment les erreurs de validation sont-elles renvoyées ?

`MethodArgumentNotValidException` produit un `ProblemDetail` avec
`errors: { champ: message }`. Le frontend (`errorMessage`) affiche le premier message.
`ConstraintViolationException` fait de même pour les paramètres. Les corps mal formés ou
les types incorrects renvoient un 400 générique.

### 49. Quelles validations s'appliquent aux identités et mots de passe ?

- Prénom/nom : non vides, ≤ 80 caractères.
- E-mail : `@Email`, ≤ 180, normalisé en minuscules, unicité insensible à la casse.
- Mot de passe : 8 à 72 caractères, au moins une lettre et un chiffre (`@Pattern`).
- Projet : nom ≤ 120, description ≤ 5000, dates obligatoires et cohérentes.
- Tâche : titre ≤ 150, description ≤ 5000, priorité obligatoire, projet obligatoire.
- Commentaire : contenu non vide, ≤ 2000.

La limite de 72 caractères est liée à BCrypt, qui tronque au-delà.

---

## G. Tests

### 50. Quelle est la stratégie de tests et quel est le résultat ?

Cinq classes, **25 tests, 0 échec** :

- `AuthServiceTest` : 5 tests (inscription, doublon, connexion, compte désactivé, jeton) ;
- `ProjectServiceTest` : 6 tests (création, rôles, dates, gestion, membres) ;
- `TaskServiceTest` : 6 tests (création, assignation, statut, droits) ;
- `CommentServiceTest` : 5 tests (lecture, création, auteur, admin) ;
- `DevTrackApiIntegrationTest` : 3 scénarios HTTP complets (sécurité, cycle projet/tâche,
  administration et règles métier).

Lancés avec `./mvnw test` sur H2 en mode PostgreSQL.

### 51. Comment les tests d'intégration sont-ils isolés ?

Ils utilisent `@SpringBootTest` + `MockMvc` avec un profil de test : base H2 en mémoire en
mode PostgreSQL, Flyway désactivé, `ddl-auto: create-drop`, données recréées pour chaque
test. Les tests ne touchent donc jamais la base PostgreSQL de développement.

### 52. Qu'est-ce qui est mocké et pourquoi ?

Dans les tests unitaires, les repositories et `PasswordEncoder`/`JwtService` sont mockés
avec Mockito pour isoler la règle métier et vérifier les interactions. Les tests
d'intégration, eux, utilisent les vrais services, la vraie sécurité et la vraie base H2 :
c'est ce qui permet de détecter les problèmes de contrat HTTP.

### 53. Quels scénarios de sécurité sont testés ?

- Requête sans jeton → 401.
- Développeur sur `/api/users` → 403.
- Développeur tentant de créer un projet ou une tâche → 403.
- Accès à un projet dont on n'est pas membre → 403/404 selon la route.
- Mise à jour de statut par un non-assigné → 403.
- Mot de passe stocké sous forme de hash et jamais renvoyé.
- Jeton invalide ou expiré → 401.
- Validation des corps → 400, règles métier → 422.

---

## H. Frontend

### 54. Pourquoi React, Vite et TypeScript strict ?

React permet une UI componentisée et un écosystème mature (MUI, Recharts). Vite offre un
démarrage rapide et un build optimisé. TypeScript strict (`noUnusedLocals`,
`noUnusedParameters`) détecte les erreurs avant l'exécution ; `npm run build` exécute
`tsc --noEmit`, donc une erreur de type bloque le build.

### 55. Comment l'authentification est-elle gérée côté client ?

`AuthContext` stocke l'utilisateur et expose `login`, `register`, `logout`, `refresh`.
Le jeton est dans `localStorage` (`devtrack.token`). Axios l'ajoute à chaque requête. Au
démarrage, `GET /api/auth/me` recharge l'utilisateur. Un `401` émet
`devtrack:unauthorized`, ce qui vide le contexte et renvoie vers `/login`.

### 56. Comment le Kanban persiste-t-il le déplacement ?

Le drag-and-drop HTML5 natif fournit l'identifiant de la tâche. `moveTask` applique
immédiatement le nouveau statut localement (mise à jour optimiste), appelle
`PATCH /api/tasks/{id}/status`, puis remplace la carte par la réponse serveur. En cas
d'échec, l'état précédent est restauré et une snackbar affiche l'erreur. Un menu
« Déplacer vers… » offre la même fonction sans souris.

### 57. Comment le frontend affiche-t-il les erreurs du backend ?

`errorMessage` lit le `ProblemDetail` : d'abord le premier champ de `errors`, puis
`detail`, puis `title`, sinon un message générique. Les pages affichent une `Alert` avec
un bouton « Réessayer » pour les erreurs de chargement, et une snackbar pour les erreurs
d'action.

### 58. Pourquoi ne pas utiliser Redux ou React Query ?

L'état partagé se limite à l'utilisateur et aux notifications. Le reste est local à chaque
page. `useState` + `useEffect` rend le flux visible et testable, sans dépendance
supplémentaire. React Query serait pertinent si le cache, la revalidation automatique et
la déduplication devenaient nécessaires.

### 59. Le contrôle d'accès dans l'UI est-il suffisant ?

Non, et il n'est pas conçu comme tel. L'UI masque les boutons non autorisés
(`canManage`, `canProcess`, `ProtectedRoute roles`) pour l'ergonomie. La sécurité réelle
est dans Spring Security et les services. Même en forgeant une requête, un développeur ne
peut pas administrer les utilisateurs ni modifier un projet qu'il ne gère pas.

### 60. Quelles sont les limites frontend ?

Pas de temps réel, pas de tests E2E automatisés, pas de téléversement de fichiers, jeton
en `localStorage` (risque XSS), bundle d'environ 1,16 Mo. Ces points sont documentés dans
`04_FRONTEND_EXPLANATION.md` avec les pistes d'amélioration.

---

## I. Exploitation et évolutions

### 61. Comment lancer et vérifier le projet ?

```bash
# Base : PostgreSQL sur 5433, base devtrack_db, rôle devtrack
cd backend
export JAVA_HOME="$(cd ../.tools/jdk-21.0.13+9 && pwd)"
SERVER_PORT=8081 ./mvnw spring-boot:run

cd ../frontend
VITE_BACKEND_URL=http://localhost:8081 VITE_DEV_PORT=5174 npm run dev
```

Vérifications : `GET http://localhost:8081/api/dashboard` (401 sans jeton, 200 avec),
`http://localhost:8081/swagger-ui.html`, `http://localhost:5174`.

### 62. Comment réinitialiser les données de démonstration ?

Arrêter le backend, puis :

```sql
TRUNCATE comments, tasks, project_members, projects RESTART IDENTITY CASCADE;
```

Redémarrer : `AdminBootstrap` recrée l'admin si nécessaire et `DemoDataSeeder` recrée
3 projets, 13 tâches et 5 commentaires. Le seeder est idempotent : si des projets
existent, il ne duplique rien. Les 5 utilisateurs de démonstration sont créés s'ils
manquent.

### 63. Quelles évolutions pour une mise en production ?

- Refresh token + rotation, ou sessions serveur avec révocation.
- `docker-compose` (PostgreSQL + backend + frontend) et variables d'environnement
  injectées par l'orchestrateur.
- Observabilité : logs structurés, métriques Actuator, traces.
- Tests E2E Playwright et tests frontend Vitest.
- CSP stricte, en-têtes de sécurité, HTTPS, rate limiting sur `/auth/login`.
- Optimisation du bundle (code splitting), cache HTTP, compression.
- Pagination et index supplémentaires si le volume augmente.
- Sauvegardes PostgreSQL et supervision Flyway.

### 64. Pourquoi n'y a-t-il pas de `docker-compose.yml` ?

Docker n'est pas installé dans l'environnement de réalisation ; le livrer sans pouvoir
l'exécuter aurait été contraire à l'exigence de ne jamais prétendre qu'un composant
fonctionne sans l'avoir vérifié. Le projet est donc livré et validé en exécution locale
(PostgreSQL 17, backend 8081, frontend 5174), et Docker est documenté comme évolution
possible. Le backend et le frontend sont déjà paramétrables par variables
d'environnement, ce qui facilite une future conteneurisation.
