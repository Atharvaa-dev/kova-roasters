# Container builds and automated delivery

The [workflow](../.github/workflows/ci-cd.yml) builds a single Linux image containing the React storefront and Spring Boot API. MySQL holds persistent data in a named volume. Redis caches public menu data in memory. The application runs as UID 10001 with a read-only filesystem and temporary storage at `/tmp`.

## Run the stack locally

Use a Docker engine with Linux containers, BuildKit and Docker Compose v2 or newer. Copy [backend.env.example](../backend.env.example) to `.env` in the repository root. Keep that file private. Set three distinct random values for `DB_PASSWORD`, `MYSQL_ROOT_PASSWORD` and `JWT_SECRET`. Use at least 32 bytes for the JWT secret.

For an isolated local demonstration set `SEED_ENABLED=true`, `COOKIE_SECURE=false` and `CORS_ALLOWED_ORIGINS=http://127.0.0.1:8080`. Sample users have known passwords. Never use the demo database for real customers. Turning off seeding later does not delete previously seeded accounts.

```sh
docker compose config --quiet
docker compose up --build --wait --wait-timeout 180
docker compose ps
python scripts/smoke-site.py --port 8080
```

Use Python 3 for the optional check. It fetches a compiled JS asset, opens the reservation route, compares repeated menu reads, quotes two mochas and checks reservation slots. It requires sample menu data and never creates an order or reservation.

Open [the storefront](http://127.0.0.1:8080/) or [Swagger UI](http://127.0.0.1:8080/swagger-ui/index.html). Only the app is published to the host. Set `APP_PORT` and update the allowed origin and smoke-test port if 8080 is occupied. The separate native Windows site uses port 8085 and a different database.

Use `docker compose logs --tail 100 app` to investigate startup errors. Stop with `docker compose down` to keep the database volume. The workflow deletes its own temporary volumes on the disposable runner only.

## GitHub Actions

Commit the source, frontend lockfile, Maven wrapper files, Docker configuration, `scripts/`, `monitoring/` and the hidden `.github/workflows` directory. Keep `.env`, backups, build outputs and dependency directories out of Git. Push to a GitHub repository with Actions enabled. Open **Actions → Kova CI and delivery** to view the checks.

The image job includes the [monitoring overlay](monitoring.md). It runs Prometheus rule tests, verifies dashboard queries against the running services and checks that the storefront port refuses metric requests. Its Grafana password is generated on the runner.

| Event | Checks | Delivery |
| --- | --- | --- |
| Branch push, pull request or manual run | Java, React, MySQL, Redis and container smoke tests | None |
| Push a tag such as `v1.0.0` | The same checks plus a strict numeric version check | Publish the tested image to GHCR after both jobs pass |

The test job uses an isolated schema and disposable credentials. The image job generates independent secrets for its Compose stack, checks the runtime user and confirms Redis cache hits. On release tags it saves the tested image for one day. A separate job downloads that image, verifies its revision label and pushes it with the version and full commit SHA. Only that job has package write permission. It uses the repository's temporary `GITHUB_TOKEN`. No personal or production credentials belong in this workflow.

## Release and rollback

Protect `v*` tags so only release maintainers can create them. Ensure repository or organization policy permits the workflow to write packages. For an existing GHCR package, grant the repository Actions access to it. After the first green run, tag the reviewed commit and push the tag when you intend to publish.

```sh
git tag -a v1.0.0 -m "Kova Roasters 1.0.0"
git push origin v1.0.0
```

The release job writes the lowercase image path to its summary. Each release produces `ghcr.io/<owner>/<repository>:v1.0.0` and `ghcr.io/<owner>/<repository>:sha-<full-commit>`. Use a new version for each release. Keep a record of the registry digest for exact rollback.

On a host with the Compose file and private runtime settings, sign in to GHCR if the package is private. Set `KOVA_IMAGE` in the host's `.env` to the published image reference. Keep `SEED_ENABLED=false`, use secure cookies and configure the HTTPS origin and reverse proxy for a public site. Back up MySQL before upgrades.

```sh
docker compose pull app
docker compose up -d --no-build --wait --wait-timeout 180
docker compose ps
```

For rollback, set `KOVA_IMAGE` to a previous compatible digest and repeat the pull and start commands. Reverting an image does not reverse Flyway migrations. Check schema compatibility before rolling back. The workflow ends at registry publication. It has no server credentials or production deployment target.
