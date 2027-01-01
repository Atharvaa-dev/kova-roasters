# Kova Roasters

**[Open the live demo](https://kova-roasters.vercel.app/)** · Browse the menu immediately. Sign-in, orders and reservations may take a few minutes to start after inactivity. Please use sample details.

A full-stack café ordering and table reservation app built with **Java, Spring Boot, MySQL and React**. Customers customize drinks in 3D, baristas manage a live queue, and staff track sales and stock.

[Run locally](#run-locally) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Database](#database) · [Java design decisions](#java-design-decisions) · [Tests](#tests) · [Interview walkthrough](docs/java-interview.md)

![Kova Roasters homepage with a latte, menu link and table reservation button](docs/screenshots/storefront.jpg)

**What happens when two customers buy the last coffee?** The checkout service lets one order commit. The second customer receives HTTP 409 and keeps their cart. The [concurrency tests][races] exercise this case with two authenticated requests in separate transactions.

## Run locally

Use **JDK 21** and **Node.js 22** with npm. The Maven wrapper is included. The default demo starts with 42 menu items, eight categories and sample orders in an in-memory H2 database. Restarting resets the demo.

```sh
npm --prefix frontend ci
npm --prefix frontend run build
./mvnw -B package -Pbundle-frontend
java -jar target/kova-roasters-cafe-1.0.0.jar --spring.profiles.active=demo --server.address=127.0.0.1
```

On Windows PowerShell, use `.\mvnw.cmd` in place of `./mvnw`. If your ZIP extractor drops executable permissions on macOS or Linux, run `chmod +x mvnw` first.

Open [the storefront](http://127.0.0.1:8080/) or [Swagger UI](http://127.0.0.1:8080/swagger-ui/index.html). The app uses port 8080 and reserves port 9085 for local monitoring.

| Demo role | Email | Password | What to try |
| --- | --- | --- | --- |
| Customer | `maya@kovaroasters.in` | `Maya@123` | Customize a drink and place a pickup order |
| Barista | `barista@kovaroasters.in` | `Barista@123` | Advance that order in the [kitchen](http://127.0.0.1:8080/kitchen) |
| Admin | `admin@kovaroasters.in` | `Admin@123` | Inspect [sales, stock and reservations](http://127.0.0.1:8080/admin) |

Use separate browser profiles for the customer and barista to watch an order update live. Choose **Pay at Counter** for the demo. Online payments are simulated. Use a fresh, unseeded database for any public deployment.

<details>
<summary><strong>Development setup</strong> · Run React and Spring Boot separately</summary>

After installing frontend dependencies with `npm --prefix frontend ci`, start `./mvnw spring-boot:run` in one terminal and `npm --prefix frontend run dev` in another. Open [Vite on port 5173](http://localhost:5173/). Vite forwards `/api` requests to Spring Boot on port 8080.

Keep `VITE_API_MODE=http` to use the Java backend. The [OpenAPI document](http://127.0.0.1:8080/v3/api-docs) lists the API routes. The local demo works without Razorpay, SMTP or WhatsApp credentials. Live integrations require separate configuration in the [backend environment](backend.env.example).

</details>

## Screenshots

These screens come from the running demo. Select an image to view it at full size.

| Drink studio | Table reservation |
| --- | --- |
| [![Large Sea Salt Mocha with oat milk and an extra shot quoted at ₹470](docs/screenshots/drink-studio.jpg)](docs/screenshots/drink-studio.jpg) | [![Interactive café with table T1 selected for two guests](docs/screenshots/reservations.jpg)](docs/screenshots/reservations.jpg) |
| **Menu** | **Admin dashboard** |
| [![Coffee menu with category filters, prices and add buttons](docs/screenshots/menu.jpg)](docs/screenshots/menu.jpg) | [![Admin dashboard with seven-day revenue and sales by category](docs/screenshots/admin.jpg)](docs/screenshots/admin.jpg) |

<details>
<summary><strong>Kitchen display</strong> · Follow an order from placement to handoff</summary>

![Kitchen tickets grouped by Placed, Confirmed, Preparing and Ready](docs/screenshots/kitchen.jpg)

The [kitchen controller][kitchen] streams order changes to staff. Customers receive updates for their own orders. A status update is broadcast only after the transaction commits.

</details>

## Architecture

Kova runs as a **single Spring Boot application**. Maven packages the React build into the executable JAR. The browser calls the REST API on the same origin and receives order updates through Server-Sent Events (SSE).

![React sends requests to Spring Security, controllers and transactional services. JPA connects to MySQL or H2, Redis caches menu details, and Prometheus feeds Grafana.](docs/diagrams/architecture.svg)

| Layer | Implementation |
| --- | --- |
| Frontend | React 19, Vite, React Router, Three.js and GSAP. The [drink studio][studio] loads the 3D scene on demand. |
| API | Spring Boot 4.1.2, Spring MVC, request and response records, Bean Validation and [centralized error handling][errors]. |
| Security | [Spring Security][security] checks JWTs and staff roles. Order access also checks ownership. Passwords use BCrypt. |
| Persistence | Spring Data JPA and Hibernate with MySQL 8, [Flyway migrations][migrations] and an H2 demo profile. |
| Operations | Optional Redis caching, Actuator and Micrometer metrics, Prometheus alerts and a [Grafana dashboard][grafana]. |

## Database

The diagram shows the tables involved in ordering, reviews and reservations. It lists selected columns. The [migration scripts][migrations] define the full schema.

![Users own orders, cart lines, reservations and reviews. Order lines optionally reference menu items. Categories group menu items. A separate slot lock coordinates bookings.](docs/diagrams/database.svg)

- **Cart identity.** A unique key on `(user_id, menu_item_id, options_hash)` keeps two different customizations of the same drink on separate lines.
- **Order history.** Each order line stores the item name, unit price and selected options. [Removing a menu item][admin] clears its nullable reference while preserving the receipt.
- **Table availability.** A reservation belongs to a user. A separate lock row keyed by `starts_at` coordinates requests for the same date and time, even before the first booking exists. Zone-only bookings count toward capacity without claiming a numbered table.

## Java design decisions

| Interview question | How Kova handles it |
| --- | --- |
| Why recalculate the price at checkout? | A quote can go stale. [The pricing service][pricing] uses `BigDecimal` and normalizes duplicate extras. Checkout recalculates from current prices and selected options. |
| Why use two kinds of locking? | [Checkout][orders] locks the cart owner and then each distinct product in ascending ID order. A consistent order reduces deadlock risk. JPA `@Version` detects competing updates to existing records. |
| Why can't a seat count alone prevent double bookings? | Two requests can read the same count. [The reservation service][reservations] locks the slot first, then checks active bookings, table choice and remaining capacity at `READ_COMMITTED`. |
| What if an order rolls back? | [The event listener][events] runs at `AFTER_COMMIT`. The kitchen never receives a ticket for a rolled-back order. [The integration test][eventtest] checks both outcomes. |
| What happens when Redis fails? | [The menu cache][cache] falls back to SQL and pauses retries for ten seconds. Cache hits still require a database version check. Quotes, checkout and bookings bypass Redis. |

[Interview walkthrough](docs/java-interview.md) · [Backend review](docs/backend-review.md) · [Local performance measurements](docs/redis.md#local-measurements)

### Try the pricing API

In [Swagger UI](http://127.0.0.1:8080/swagger-ui/index.html), call `GET /api/v1/menu/sea-salt-mocha`. Use its `id` in `POST /api/v1/menu/{menuItemId}/quote` with this body.

```json
{
  "quantity": 2,
  "selectedOptions": {
    "size": "LARGE",
    "milk": "OAT",
    "extras": ["EXTRA_SHOT"]
  }
}
```

The seeded mocha costs ₹290. Size, oat milk and the extra shot each add ₹60. The response returns **₹470 per drink** and **₹940 for two**. This public endpoint leaves the cart and inventory unchanged.

## Tests

| Suite | Last local result | Coverage |
| --- | ---: | --- |
| Java default suite | 76 passed | Portfolio setup, pricing, authentication, API contracts, transactions and concurrent requests |
| React and Vitest | 63 passed | Menu, checkout, table selection, pricing and 3D fallback behavior |
| Redis integration | 2 passed | Cache reuse, invalidation and malformed entries |
| MySQL concurrency | 8 passed | The same eight concurrency scenarios from the default suite, repeated on InnoDB |

```sh
./mvnw test
npm --prefix frontend test -- --run
./mvnw -Dtest=ConcurrencyIntegrationTest test
```

The [Redis checks](docs/redis.md#verification) and [MySQL race tests](docs/mysql.md#running-the-concurrency-tests) run separately. The concurrency tests use pairs of requests in one application instance. They do not measure sustained load.

## Deployment and monitoring

### Single-service portfolio demo

[Deploy a copy on Render](https://render.com/deploy?repo=https://github.com/Atharvaa-dev/kova-roasters) using the [free web service configuration](render.yaml). The Docker build bundles React with Spring Boot. The `portfolio` profile starts an in-memory H2 database with the menu, promos and rewards. MySQL and Redis are optional for local development and are not needed for this deployment.

The public demo serves React from Vercel and forwards `/api/v1` to Spring Boot on Render. The [free Java service](https://render.com/docs/free) can sleep after 15 minutes of inactivity. Visitors can browse a bundled sample menu while the database loads. Prices are estimates until Java responds. The app never queues orders or bookings during startup.

Register with fictional details to try checkout and reservations. The local demo logins are disabled on this profile. Accounts, orders and reservations disappear on restart. Vercel deploys the `frontend` directory from `main`. Deploy backend changes manually on Render. For your own Vercel deployment, change the API destination in [frontend/vercel.json](frontend/vercel.json) to your Render service.

### Continuous integration

The [GitHub Actions workflow](.github/workflows/ci-cd.yml) defines tests and a container smoke check for pushes and pull requests. A passing version tag such as `v1.0.0` publishes the tested image to GitHub Container Registry. A live deployment requires a separate host.

| Guide | Use it to |
| --- | --- |
| [Persistent MySQL](docs/mysql.md) | Start the Windows setup on port 8085, back up data and test migrations |
| [Docker and releases](docs/delivery.md) | Run the Compose stack, publish a release or roll back an image |
| [Redis](docs/redis.md) | Enable the optional cache and measure API response times |
| [Monitoring](docs/monitoring.md) | Check readiness, open Grafana and test four Prometheus alerts |

The [first GitHub Actions run](https://github.com/Atharvaa-dev/kova-roasters/actions/runs/52781574792) passed the Linux container smoke test and the React, Java and database checks. Registry publication runs only for release tags.

[Backend environment template](backend.env.example) · [Frontend environment template](frontend/.env.example) · [Image credits](frontend/public/images/ASSET_LICENSES.md)

[orders]: src/main/java/com/kovaroasters/cafe/service/OrderService.java
[reservations]: src/main/java/com/kovaroasters/cafe/service/ReservationService.java
[pricing]: src/main/java/com/kovaroasters/cafe/service/CustomizationPricingService.java
[events]: src/main/java/com/kovaroasters/cafe/service/OrderEventPublisher.java
[admin]: src/main/java/com/kovaroasters/cafe/service/AdminService.java
[cache]: src/main/java/com/kovaroasters/cafe/service/MenuItemCache.java
[security]: src/main/java/com/kovaroasters/cafe/security/SecurityConfig.java
[errors]: src/main/java/com/kovaroasters/cafe/exception/GlobalExceptionHandler.java
[kitchen]: src/main/java/com/kovaroasters/cafe/controller/KitchenController.java
[studio]: frontend/src/components/three/BeverageExperience.jsx
[grafana]: monitoring/grafana/dashboards/kova.json
[migrations]: src/main/resources/db/migration
[races]: src/test/java/com/kovaroasters/cafe/integration/ConcurrencyIntegrationTest.java
[eventtest]: src/test/java/com/kovaroasters/cafe/integration/OrderEventIntegrationTest.java
