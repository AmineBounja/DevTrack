# DevTrack — Commandes

Toutes les commandes ci-dessous ont été exécutées dans l'environnement de livraison
(Windows 10/11, Git Bash), sauf mention contraire.

## 1. Prérequis vérifiés

| Outil | Version | Emplacement |
|---|---|---|
| Java | Temurin 21.0.13+9 LTS | `.tools/jdk-21.0.13+9` (portable, dans le projet) |
| Maven | Wrapper 3.10.0 | `backend/mvnw` |
| Node.js | 24.18.0 | installation système |
| npm | fourni avec Node | installation système |
| PostgreSQL | 17.11 | `C:/Program Files/PostgreSQL/17/bin` |
| Docker | non installé | — (voir limites) |

Vérifications rapides :

```bash
cd "/c/Users/Y Store/Documents/DevTrack"
./.tools/jdk-21.0.13+9/bin/java -version
node --version
npm --version
"/c/Program Files/PostgreSQL/17/bin/psql.exe" --version
```

## 2. Base de données

### 2.1 Coordonnées

| Paramètre | Valeur |
|---|---|
| Hôte | `localhost` |
| Port | `5433` (et non 5432) |
| Base | `devtrack_db` |
| Rôle applicatif | `devtrack` |
| Mot de passe | dans `backend/.env` (`DB_PASSWORD`), jamais dans le code |
| Tables métier | `users`, `projects`, `project_members`, `tasks`, `comments` |

Le schéma est créé par Flyway au premier démarrage du backend
(`backend/src/main/resources/db/migration/V1__init_schema.sql`).

### 2.2 Création initiale du rôle et de la base

À exécuter une seule fois avec un compte PostgreSQL administrateur (`postgres`) :

```bash
"/c/Program Files/PostgreSQL/17/bin/psql.exe" -h localhost -p 5433 -U postgres
```

```sql
CREATE ROLE devtrack LOGIN PASSWORD 'remplacer-par-le-mot-de-passe-de-backend-.env';
CREATE DATABASE devtrack_db OWNER devtrack;
GRANT ALL PRIVILEGES ON DATABASE devtrack_db TO devtrack;
\q
```

Le mot de passe saisi ici doit être identique à `DB_PASSWORD` dans `backend/.env`.

### 2.3 Connexion applicative

```bash
export PGPASSWORD='valeur-de-DB_PASSWORD'
"/c/Program Files/PostgreSQL/17/bin/psql.exe" \
  -h localhost -p 5433 -U devtrack -d devtrack_db
```

### 2.4 Vérifier les données

```sql
SELECT 'users' AS table_name, count(*) FROM users
UNION ALL SELECT 'projects', count(*) FROM projects
UNION ALL SELECT 'tasks', count(*) FROM tasks
UNION ALL SELECT 'comments', count(*) FROM comments
UNION ALL SELECT 'project_members', count(*) FROM project_members;
```

État vérifié après la livraison :

```text
users=5  projects=3  tasks=13  comments=5  members=10
```

### 2.5 Vérifier Flyway

```sql
SELECT version, description, success, installed_on
FROM flyway_schema_history
ORDER BY installed_rank;
```

On doit voir la migration `1` « init schema » avec `success = true`.

### 2.6 Réinitialiser les données de démonstration

> Opération destructive : elle supprime projets, tâches et commentaires. À ne faire que
> si l'on veut repartir de zéro.

Arrêter le backend, puis :

```sql
TRUNCATE comments, tasks, project_members, projects RESTART IDENTITY CASCADE;
```

Redémarrer le backend. `AdminBootstrap` recrée l'administrateur si nécessaire et
`DemoDataSeeder` recrée 3 projets, 13 tâches et 5 commentaires. Les 5 comptes de
démonstration sont recréés s'ils manquent. Le seeder ne duplique rien si des projets
existent déjà.

## 3. Backend

### 3.1 Développement

```bash
cd "/c/Users/Y Store/Documents/DevTrack/backend"
export JAVA_HOME="$(cd ../.tools/jdk-21.0.13+9 && pwd)"
SERVER_PORT=8081 ./mvnw spring-boot:run
```

- API : `http://localhost:8081`
- Swagger UI : `http://localhost:8081/swagger-ui.html`
- OpenAPI JSON : `http://localhost:8081/v3/api-docs`

`server.port` vaut 8080 par défaut dans `application.yml` ; `SERVER_PORT=8081` évite le
conflit avec l'autre application locale.

### 3.2 Exécution du JAR

```bash
cd "/c/Users/Y Store/Documents/DevTrack/backend"
./mvnw clean package
SERVER_PORT=8081 ../.tools/jdk-21.0.13+9/bin/java -jar target/devtrack-api-1.0.0.jar
```

Sous Windows, arrêter le backend avant `package` : le JAR en cours d'exécution est
verrouillé et Maven échoue avec `Unable to rename`.

### 3.3 Variables d'environnement

Le backend lit `backend/.env` automatiquement s'il est démarré depuis `backend/`
(`spring.config.import: optional:file:.env[.properties]`). Les variables peuvent aussi
être injectées par le shell :

```bash
export DB_URL="jdbc:postgresql://localhost:5433/devtrack_db"
export DB_USERNAME="devtrack"
export DB_PASSWORD="..."
export JWT_SECRET="au-moins-32-caracteres-aleatoires"
export JWT_ISSUER="devtrack"
export JWT_EXPIRATION="2h"
export CORS_ALLOWED_ORIGINS="http://localhost:5174,http://127.0.0.1:5174"
export SERVER_PORT="8081"
export ADMIN_EMAIL="admin@devtrack.local"
export ADMIN_PASSWORD="..."
export DEMO_DATA="true"
```

Le modèle sans secret est dans `backend/.env.example`.

### 3.4 Tests

```bash
cd "/c/Users/Y Store/Documents/DevTrack/backend"
./mvnw test
```

Résultat vérifié : **25 tests, 0 échec, 0 erreur, 0 ignoré**.

```text
DevTrackApiIntegrationTest  Tests run: 3
AuthServiceTest             Tests run: 5
CommentServiceTest          Tests run: 5
ProjectServiceTest          Tests run: 6
TaskServiceTest             Tests run: 6
```

Rapports détaillés : `backend/target/surefire-reports/`.

Les tests utilisent H2 en mode PostgreSQL, Flyway désactivé et `ddl-auto: create-drop`.
Ils ne modifient pas `devtrack_db`.

### 3.5 Vérifications API rapides

Sans jeton, une route protégée doit répondre 401 :

```bash
curl -i http://localhost:8081/api/dashboard
```

Connexion et récupération d'un jeton :

```bash
TOKEN=$(curl -s -X POST http://localhost:8081/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@devtrack.local","password":"Admin@12345"}' \
  | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')

echo "$TOKEN"
```

Appels authentifiés :

```bash
curl -s http://localhost:8081/api/auth/me -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8081/api/dashboard -H "Authorization: Bearer $TOKEN"
curl -s "http://localhost:8081/api/projects?page=0&size=9" -H "Authorization: Bearer $TOKEN"
curl -s "http://localhost:8081/api/tasks?status=TODO&priority=HIGH" -H "Authorization: Bearer $TOKEN"
```

Vérifier qu'un développeur ne peut pas administrer les utilisateurs :

```bash
DEV_TOKEN=$(curl -s -X POST http://localhost:8081/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"lina@devtrack.local","password":"Lina@12345"}' \
  | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')

curl -i http://localhost:8081/api/users -H "Authorization: Bearer $DEV_TOKEN"
# Attendu : HTTP 403
```

## 4. Frontend

### 4.1 Installation

```bash
cd "/c/Users/Y Store/Documents/DevTrack/frontend"
npm install
```

### 4.2 Développement

```bash
cd "/c/Users/Y Store/Documents/DevTrack/frontend"
VITE_BACKEND_URL=http://localhost:8081 VITE_DEV_PORT=5174 npm run dev
```

- Application : `http://localhost:5174`
- Proxy : `/api/**` → `http://localhost:8081`

Sous PowerShell :

```powershell
$env:VITE_BACKEND_URL="http://localhost:8081"
$env:VITE_DEV_PORT="5174"
npm run dev
```

### 4.3 Vérification des types et build

```bash
cd "/c/Users/Y Store/Documents/DevTrack/frontend"
npm run typecheck
npm run build
npm run preview
```

`npm run build` exécute `tsc --noEmit` puis `vite build`. Le build passe ; Vite émet un
avertissement de taille de bundle (environ 1,16 Mo), ce n'est pas une erreur.

## 5. Comptes de démonstration

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | `admin@devtrack.local` | `Admin@12345` |
| Chef de projet | `manager@devtrack.local` | `Manager@12345` |
| Développeuse | `lina@devtrack.local` | `Lina@12345` |
| Développeur | `sam@devtrack.local` | `Sam@12345` |
| Développeuse | `nora@devtrack.local` | `Nora@12345` |

L'administrateur est créé par `AdminBootstrap` à partir de `ADMIN_EMAIL` /
`ADMIN_PASSWORD`. Les autres comptes sont créés par `DemoDataSeeder` lorsque
`DEMO_DATA=true`.

> Si `ADMIN_PASSWORD` change dans `.env`, le compte admin existant n'est pas mis à jour.
> Utiliser la page Profil ou l'écran d'administration pour changer le mot de passe.

## 6. Arrêter les processus

Sous Windows (cmd/PowerShell) :

```powershell
netstat -ano | findstr :8081
netstat -ano | findstr :5174
taskkill /PID <PID> /F
```

Sous Git Bash :

```bash
netstat -ano | grep -E ':(8081|5174|5433)'
taskkill //PID <PID> //F
```

Arrêter PostgreSQL : utiliser le service Windows ou `pg_ctl` selon l'installation.

## 7. Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| `Port 5173 is in use` | autre serveur Vite | `VITE_DEV_PORT=5174 npm run dev` |
| `Port 8080 already in use` | autre backend | `SERVER_PORT=8081 ./mvnw spring-boot:run` |
| Login bloqué en 403 dans le navigateur | origine absente du CORS | ajouter l'origine exacte à `CORS_ALLOWED_ORIGINS`, redémarrer le backend |
| `401` sur tous les appels | jeton absent/expiré | se reconnecter ; le frontend purge le jeton sur 401 |
| `401` alors que le jeton semble valide | compte désactivé ou `JWT_SECRET` différent | vérifier le compte et la clé utilisée pour signer |
| `Unable to rename ... .jar` | JAR verrouillé par le backend en cours | arrêter le processus 8081 puis relancer `mvnw package` |
| `Flyway ... validate failed` | schéma modifié manuellement | restaurer le schéma ou ajouter une migration ; ne pas passer en `ddl-auto: update` |
| `Schema-validation: missing table` | base vide ou mauvaise base | vérifier `DB_URL` et que Flyway est activé |
| `password authentication failed` | mot de passe différent de `.env` | réaligner le rôle PostgreSQL et `DB_PASSWORD` |
| Les données de démo n'apparaissent pas | `DEMO_DATA=false` ou projets déjà présents | passer à `true`, ou truncater les tables puis redémarrer |
| Compte admin inchangé après modification du `.env` | bootstrap non ré-exécuté sur un compte existant | changer le mot de passe via l'application |
| CORS `127.0.0.1` refusé | origine non listée | ajouter `http://127.0.0.1:5174` à `CORS_ALLOWED_ORIGINS` |

## 8. URLs utiles

| Service | URL |
|---|---|
| Frontend | `http://localhost:5174` |
| Connexion | `http://localhost:5174/login` |
| Backend | `http://localhost:8081` |
| Swagger UI | `http://localhost:8081/swagger-ui.html` |
| OpenAPI | `http://localhost:8081/v3/api-docs` |
| PostgreSQL | `localhost:5433` / `devtrack_db` |
