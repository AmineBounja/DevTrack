# DevTrack — Base de donnees

## 1. Informations de connexion (environnement valide)

| Parametre | Valeur locale verifiee |
|---|---|
| SGBD | PostgreSQL 17.11 |
| Hote / port | `localhost:5433` |
| Base | `devtrack_db` |
| Role applicatif | `devtrack` |
| Mot de passe | defini dans `backend/.env` (non versionne) |
| Schema | `public` |
| Migration | Flyway, `backend/src/main/resources/db/migration/V1__init_schema.sql` |
| Strategie Hibernate | `ddl-auto: validate` (aucune modification automatique) |

Le port **5433** est utilise car le port 5432/8080/5173 etait deja occupe par un autre projet
sur la machine de validation.

## 2. Modele relationnel

```
users 1 ---- N projects (project_manager_id)
users N ---- N projects (project_members)
projects 1 ---- N tasks
users 1 ---- N tasks (assignee_id, nullable)
tasks 1 ---- N comments
users 1 ---- N comments (author_id)
```

Cinq tables : `users`, `projects`, `project_members`, `tasks`, `comments`.

## 3. Tables

### 3.1 `users`

| Colonne | Type | Contraintes |
|---|---|---|
| `id` | BIGINT identity | PK |
| `first_name` | VARCHAR(80) | NOT NULL |
| `last_name` | VARCHAR(80) | NOT NULL |
| `email` | VARCHAR(180) | NOT NULL, UNIQUE (`uk_users_email`) |
| `password_hash` | VARCHAR(100) | NOT NULL (BCrypt) |
| `role` | VARCHAR(20) | NOT NULL, CHECK `ADMIN`/`PROJECT_MANAGER`/`DEVELOPER` |
| `enabled` | BOOLEAN | NOT NULL, defaut TRUE |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NOT NULL |

Index : `idx_users_role (role)`.

### 3.2 `projects`

| Colonne | Type | Contraintes |
|---|---|---|
| `id` | BIGINT identity | PK |
| `name` | VARCHAR(120) | NOT NULL |
| `description` | TEXT | NOT NULL |
| `start_date` | DATE | NOT NULL |
| `due_date` | DATE | NOT NULL, CHECK `due_date >= start_date` |
| `project_manager_id` | BIGINT | NOT NULL, FK `users(id)` |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NOT NULL |

Index : `idx_projects_manager (project_manager_id)`.

### 3.3 `project_members`

Table de jointure de l'association `@ManyToMany`.

| Colonne | Type | Contraintes |
|---|---|---|
| `project_id` | BIGINT | PK composite, FK `projects(id)` ON DELETE CASCADE |
| `user_id` | BIGINT | PK composite, FK `users(id)` ON DELETE CASCADE |

Index : `idx_members_user (user_id)`.

### 3.4 `tasks`

| Colonne | Type | Contraintes |
|---|---|---|
| `id` | BIGINT identity | PK |
| `title` | VARCHAR(150) | NOT NULL |
| `description` | TEXT | NOT NULL |
| `priority` | VARCHAR(20) | NOT NULL, CHECK `LOW`/`MEDIUM`/`HIGH`/`CRITICAL` |
| `status` | VARCHAR(20) | NOT NULL, CHECK `TODO`/`IN_PROGRESS`/`IN_REVIEW`/`DONE` |
| `due_date` | DATE | NULL autorise |
| `assignee_id` | BIGINT | NULL, FK `users(id)` |
| `project_id` | BIGINT | NOT NULL, FK `projects(id)` ON DELETE CASCADE |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NOT NULL |

Index : `idx_tasks_project`, `idx_tasks_assignee`, `idx_tasks_status`,
`idx_tasks_priority`, `idx_tasks_due_date`.

### 3.5 `comments`

| Colonne | Type | Contraintes |
|---|---|---|
| `id` | BIGINT identity | PK |
| `content` | VARCHAR(2000) | NOT NULL |
| `author_id` | BIGINT | NOT NULL, FK `users(id)` |
| `task_id` | BIGINT | NOT NULL, FK `tasks(id)` ON DELETE CASCADE |
| `created_at` | TIMESTAMPTZ | NOT NULL |

Index : `idx_comments_task (task_id)`.

## 4. Regles et calculs

### 4.1 Progression d'un projet

```
progression = 0 si aucune tache
progression = round(tachesTerminees * 100 / totalTaches)
```

Calculee dans `ProjectMapper.toResponse` a partir de deux compteurs SQL.

### 4.2 Statut d'un projet

```
COMPLETED : totalTaches > 0 et toutes les taches sont DONE
OVERDUE   : non COMPLETED et dueDate < aujourd'hui
ACTIVE    : sinon
```

### 4.3 Tache en retard

Une tache est en retard si `due_date < aujourd'hui` **et** `status <> 'DONE'`.
La valeur « aujourd'hui » est fournie par l'application (`LocalDate.now()`), en UTC cote
horodatage et en date locale cote echeance.

### 4.4 Dashboard

- `totalProjects` : projets accessibles a l'utilisateur.
- `activeProjects` : total - projets complets.
- `totalTasks`, `doneTasks`, `inProgressTasks` : compteurs agreges.
- `overdueTasks` : taches non terminees dont l'echeance est passee.
- `tasksByStatus` / `tasksByPriority` : `GROUP BY` avec les quatre valeurs toujours presentes
  (maps pre-remplies a 0).
- `recentActivities` : derniere mise a jour de taches + derniers commentaires, fusionnes et
  tronques a `app.dashboard.activity-limit` (10 par defaut).

## 5. Requetes notables

| Besoin | Requete |
|---|---|
| Projets accessibles | `findAccessibleByUserId` : manager **ou** membre (`distinct`) |
| Projets accessibles (tous) | `findAllAccessibleByUserId` |
| Recherche projet accessible | `searchAccessibleByUserId` (`lower(name) like`) |
| Statistiques par projet | `projectTaskStats` : `count`, `sum(case when DONE)` groupe par projet |
| Charge par membre | `memberStats` : total, terminees, en retard groupe par assigne |
| Repartition statut/priorite | `countGroupedByStatus`, `countGroupedByPriority` |
| Suppression projet | `deleteByProjectId` comments puis tasks (`@Modifying`), puis projet |

Les listes de taches/utilisateurs utilisent des **Specifications** JPA pour combiner
recherche, statut, priorite et assigne sans multiplier les methodes de repository.

## 6. Donnees de demonstration

Creees par `DemoDataSeeder` au demarrage si `DEMO_DATA=true` **et** si aucun projet n'existe.

| Compte | Mot de passe | Role |
|---|---|---|
| `admin@devtrack.local` | `Admin@12345` | ADMIN (cree par `AdminBootstrap`) |
| `manager@devtrack.local` | `Manager@12345` | PROJECT_MANAGER |
| `lina@devtrack.local` | `Lina@12345` | DEVELOPER |
| `sam@devtrack.local` | `Sam@12345` | DEVELOPER |
| `nora@devtrack.local` | `Nora@12345` | DEVELOPER |

Contenu :

- 3 projets : Refonte du portail client, Application mobile interne, Migration base de donnees
  (ce dernier est en retard).
- 13 taches : 4 TODO, 3 IN_PROGRESS, 2 IN_REVIEW, 4 DONE ; priorites reparties sur les 4 niveaux.
- 5 commentaires sur les taches du portail et de la migration.
- Progressions verifiees : portail 40 % (2/5), mobile 20 % (1/5), migration 33 % (1/3).

Le seeder est **idempotent** : les utilisateurs sont crees s'ils manquent, et les projets ne
sont pas dupliques s'il en existe deja.

## 7. Verification SQL utile

```sql
-- Nombre de lignes par table
SELECT 'users' AS table_name, count(*) FROM users
UNION ALL SELECT 'projects', count(*) FROM projects
UNION ALL SELECT 'project_members', count(*) FROM project_members
UNION ALL SELECT 'tasks', count(*) FROM tasks
UNION ALL SELECT 'comments', count(*) FROM comments;

-- Repartition des taches
SELECT status, priority, count(*) FROM tasks GROUP BY status, priority ORDER BY status;

-- Progressions
SELECT p.name,
       count(t.id) AS total,
       count(*) FILTER (WHERE t.status = 'DONE') AS done
FROM projects p LEFT JOIN tasks t ON t.project_id = p.id
GROUP BY p.id, p.name ORDER BY p.id;

-- Verifier que les mots de passe ne sont jamais en clair
SELECT email, left(password_hash, 7) AS prefix FROM users;
```

## 8. Reinitialisation des donnees de demonstration

Le seeder ne recree les projets que si la table `projects` est vide. Pour repartir d'une base
de demonstration propre sans supprimer les comptes :

```bash
psql "postgresql://devtrack:MOT_DE_PASSE@localhost:5433/devtrack_db" \
  -c "TRUNCATE comments, tasks, project_members, projects RESTART IDENTITY CASCADE;"
```

Puis redemarrer le backend : les 3 projets, 13 taches et 5 commentaires sont recrees.
Les comptes demo sont conserves (creation uniquement s'ils sont absents).

## 9. Flyway

- Emplacement : `classpath:db/migration`.
- Migration actuelle : `V1__init_schema.sql` (creation complete du schema).
- `spring.jpa.hibernate.ddl-auto=validate` garantit que les entites correspondent au schema.
- En test, Flyway est desactive et H2 cree le schema (`create-drop`) pour isoler les tests.
