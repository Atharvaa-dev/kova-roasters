# Monitoring Kova Roasters

Spring Boot Actuator exposes a management listener on port 9085. Prometheus reads it every 15 seconds. Grafana loads the [Kova overview](../monitoring/grafana/dashboards/kova.json) and its Prometheus data source from version-controlled files. No manual import is needed.

## Windows

Build and start the [local MySQL site](mysql.md#windows-quick-start) first. Run these commands from the project root in PowerShell. If an older build is running, rebuild the bundled JAR and restart Kova before starting the monitors.

```powershell
.\scripts\kova-monitoring.ps1 Setup
.\scripts\kova-monitoring.ps1 Credentials
```

Setup downloads the pinned x64 Windows releases, checks both SHA-256 digests and starts two local processes. It requires no Windows services. The second command displays the initial Grafana login in your terminal. Keep it private. The password is stored using Windows user encryption outside the repository. If you change the password in Grafana, use the new one to sign in.

| Local page | What to check |
| --- | --- |
| [Grafana overview](http://127.0.0.1:3000/d/kova-overview) | Sign in as `admin`. The first row shows the scrape, database, Redis, API latency, server errors and cache hit rate. |
| [Prometheus targets](http://127.0.0.1:9090/targets) | The `kova` target should be up within one scrape interval. |
| [Prometheus alerts](http://127.0.0.1:9090/alerts) | Inspect inactive, pending and firing rules. |
| [Readiness](http://127.0.0.1:9085/actuator/health/readiness) | The app accepts requests and its database is healthy. |
| [Liveness](http://127.0.0.1:9085/actuator/health/liveness) | The Java process is functioning independently of database status. |
| [Metrics](http://127.0.0.1:9085/actuator/prometheus) | Inspect the exported text. This path is blocked on the storefront port. |

After a reboot, start the website and run `Start`. Use `Restart` after editing the dashboard, alerts or scrape configuration. The monitoring launcher is independent of the website launcher.

```powershell
.\scripts\kova-monitoring.ps1 Start
.\scripts\kova-monitoring.ps1 Status
.\scripts\kova-monitoring.ps1 Restart
.\scripts\kova-monitoring.ps1 Stop
```

Logs and data are under `%LOCALAPPDATA%\KovaRoasters\monitoring`. The Windows setup uses loopback only. Prometheus and the management listener have no login on this interface. Keep them private. Never forward these ports through a public reverse proxy.

## Docker Compose

Follow the [base configuration](delivery.md#run-the-stack-locally), then set a distinct, random `GRAFANA_ADMIN_PASSWORD` in the private `.env` file before the first start. Stop any native monitors on the same ports. Use both files for this stack.

```sh
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml up --build -d --wait --wait-timeout 180
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml ps
```

The overlay publishes only the Grafana and Prometheus ports on loopback. Prometheus reaches `app:9085` internally. The container health check uses Actuator readiness even when the overlay is omitted. Named volumes preserve Grafana and Prometheus data. Running the base Compose file alone requires no monitoring password.

## Reading the dashboard

Open the menu, view a product and revisit the menu. Wait for two scrapes before interpreting rates. The dashboard uses five-minute windows. With little traffic, an idle panel or an empty time range is expected.

- API charts exclude the public health check. The 95th percentile is a histogram estimate. Order and reservation charts estimate successful HTTP 201 responses and HTTP 409 conflicts from counters. Use MySQL for exact business totals.
- Redis is optional. When disabled, its status has no sample. When unavailable, the app falls back to SQL. Cache hit and miss counters count individual products after a successful Redis read. A failed operation increments the failure counter separately.
- Each scrape checks the database through Actuator and pings Redis when enabled. Readiness excludes Redis. The connection chart shows active, idle, pending and maximum HikariCP connections. The public `/api/v1/health` path remains a basic process check.
- Prometheus is configured for seven days of history with a 1 GB retention threshold. Grafana defaults to a 30-minute view. Monitoring history begins when scraping starts.

## Alerts and checks

The [rules](../monitoring/prometheus/alerts.yml) flag a failed scrape or unhealthy database after one minute and a failed Redis probe after two minutes. A server error rate above 5% requires at least 20 API requests in five minutes and must persist for two minutes. These starting thresholds can be tuned. Notifications to external services are not configured.

The [rule tests](../monitoring/prometheus/alerts.test.yml) simulate outages and low traffic. The [live check](../scripts/check-monitoring.py) verifies the data source, status gauges, dashboard queries and alert rules. It expects Redis to be enabled and reads the Grafana password from the process environment.

```powershell
& "$env:LOCALAPPDATA\KovaRoasters\monitoring\prometheus-3.17.0\promtool.exe" test rules .\monitoring\prometheus\alerts.test.yml
$env:GRAFANA_ADMIN_PASSWORD = (.\scripts\kova-monitoring.ps1 Credentials).Password
try { python scripts/check-monitoring.py } finally { Remove-Item Env:GRAFANA_ADMIN_PASSWORD }
```
