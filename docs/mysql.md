# Persistent MySQL storage

The Spring Boot `mysql` profile connects to a persistent database, applies pending Flyway migrations and asks Hibernate to validate the schema. The default `demo` profile still creates fresh H2 data at startup. Switching profiles does not copy records between databases.

## Windows quick start

Use a Windows account with Java 17 or 21, Node.js, npm and MySQL Server 8 installed. The [launcher](../scripts/kova-mysql.ps1) uses the installed MySQL programs to start a separate local server. It does not change the existing Windows MySQL service. Run these commands from the repository root in PowerShell.

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\mvnw.cmd clean verify -Pbundle-frontend
.\scripts\kova-mysql.ps1 Start
```

If MySQL is installed elsewhere, pass `-MySqlBin 'D:\MySQL\bin'` with the action. The default location is `C:\Program Files\MySQL\MySQL Server 8.0\bin`.

| Resource | Location |
| --- | --- |
| Storefront | [127.0.0.1:8085](http://127.0.0.1:8085/) |
| Interactive API reference | [Swagger UI](http://127.0.0.1:8085/swagger-ui/index.html) |
| MySQL | `127.0.0.1:3317` / `kova_roasters` |
| [Optional local Redis cache](redis.md) | `127.0.0.1:6385` |
| Database, logs and backups | `%LOCALAPPDATA%\KovaRoasters\mysql8` |

These listeners are restricted to the local computer. The first launch creates an empty schema, generates credentials and loads sample accounts and menu data. The initializer skips an existing catalog or user database. The launcher keeps database and JWT secrets in a Windows user-encrypted credentials file outside the repository. Do not delete or share that file.

This setup is for local development with sample logins. Keep real customer and payment data out of it. After signing into Windows again, run **Start** to bring the services back. After rebuilding the application, use **Restart** to load the new JAR. Wait for outstanding requests to finish before stopping the site.

```powershell
.\scripts\kova-mysql.ps1 Status
.\scripts\kova-mysql.ps1 Backup
.\scripts\kova-mysql.ps1 Restart
.\scripts\kova-mysql.ps1 Stop
```

## Backups and recovery

The backup action creates a timestamped SQL dump using a consistent transaction. It includes the Flyway history and customer data. Keep a protected copy on a separate drive. A dump on the same disk cannot protect against disk failure. Keep it out of Git.

For recovery, use a separate MySQL instance or an empty schema with a new name. The dump can replace tables, so verify the target before importing it. The following example assumes a separate recovery server on port 3306 and an account with permission to create a schema. Replace the example account and dump path.

```powershell
mysql --host=127.0.0.1 --port=3306 --user=recovery_admin -p --execute="CREATE DATABASE kova_recovery CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
mysql --host=127.0.0.1 --port=3306 --user=recovery_admin -p kova_recovery --execute="source D:/Backups/backup-YYYYMMDD-HHMMSS-fff.sql"
mysql --host=127.0.0.1 --port=3306 --user=recovery_admin -p kova_recovery --execute="SELECT version, success FROM flyway_schema_history ORDER BY installed_rank; SELECT COUNT(*) FROM orders;"
```

Check the restored tables and run a test login before pointing an application at the recovered schema. The Windows launcher always targets its own local database. Use the manual profile below to connect to another schema.

## Existing MySQL servers and Docker

For a manually managed server, start with an empty `utf8mb4` database. Provide a database account limited to the Kova schema with permissions for migrations and normal application queries. Set `SPRING_PROFILES_ACTIVE=mysql`, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and a stable `JWT_SECRET` of at least 32 bytes in the Java process environment. See [backend.env.example](../backend.env.example). A standalone Java process does not automatically load a Compose `.env` file.

Flyway applies the [versioned migrations](../src/main/resources/db/migration) before Hibernate starts. Automatic baselining and Flyway cleaning are disabled. For an existing schema without Flyway history, review the tables and take a backup before planning a baseline. Never edit an applied migration.

Docker Compose keeps its own data in the `kova_mysql_data` volume. The database is reachable inside the Compose network. Ordinary container restarts preserve it. Removing the volume deletes the data. Keep seeding disabled and disable demo login buttons in the frontend build for public deployments.

## Running the concurrency tests

With the local Kova MySQL instance running, use PowerShell from the repository root.

```powershell
.\scripts\test-mysql-concurrency.ps1
```

The [test runner](../scripts/test-mysql-concurrency.ps1) creates a temporary database and a dedicated user, runs eight Java integration tests, then removes both. The tests use separate transactions for competing checkouts, bookings and cancellations. The storefront database stays separate.

[Migration V6](../src/main/resources/db/migration/V6__reservation_slot_locks_and_tables.sql) adds a lock row per requested time slot and a nullable table code on reservations. It recovers table selections from older notes beginning with a label such as `Preferred table: T1 (Window 1)`. Existing notes remain intact.

## Verification on MySQL 8.0.46

- A fresh test database applied V1 through V6 and passed all eight concurrency scenarios.
- Upgrading the persistent database to V6 retained 42 menu items, 15 orders and two bookings. No active table was claimed twice in a slot and no slot exceeded capacity.
- After restarting both processes, the original access token and a fresh login worked. A favorite, an order, its stock deduction, a reservation and a cart with five extras survived. The test account and its data were removed after verification.
- Applying the V4 and V5 SQL to an earlier schema preserved 15 orders, two reservations and four favorites. The cart option key can hold 300 characters.
- The earlier V5 backup restored into a disposable schema with matching row counts for all 22 tables, including Flyway history.
