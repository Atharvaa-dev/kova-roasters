# Java backend review

This review covers pricing, guest cart merges, checkout, live order updates and reservations. The automated Java suite uses H2 for its database integration tests. A [separate MySQL run](mysql.md) verified migrations, persistence and backup recovery.

## What changed

| Scenario | Behavior after the fix | Evidence |
| --- | --- | --- |
| A ₹290 mocha contains three spellings of the same ₹60 extra | The pricing service trims and uppercases the keys before removing duplicates. Both the cart key and total match a single shot at ₹350. | [Pricing tests](../src/test/java/com/kovaroasters/cafe/service/CustomizationPricingServiceTest.java) |
| A customer asks for three drinks with two left | The quote reports two in stock and marks the requested quantity unavailable. Checkout still checks stock again. | [Quote API tests](../src/test/java/com/kovaroasters/cafe/V5PricingQuoteIntegrationTest.java) |
| A guest signs in with an old cart | Removed products can be skipped. Null lines fail validation. Database failures abort the transaction instead of appearing as skipped items. | [Cart tests](../src/test/java/com/kovaroasters/cafe/service/CartServiceTest.java) |
| A transaction rolls back after creating an order update | Neither the kitchen nor the customer receives that update. Spring dispatches the event after commit. | [Live stream test](../src/test/java/com/kovaroasters/cafe/integration/OrderEventIntegrationTest.java) |
| A customer cancels after staff have seated the party | The customer and staff paths use the same transition rules. Seated reservations can only move to completed. | [Reservation rules](../src/main/java/com/kovaroasters/cafe/entity/enums/ReservationStatus.java) |
| Two updates target the same order or booking | JPA checks the entity version. Stale writes fail and the API maps optimistic locking failures to HTTP 409. | [Stale write tests](../src/test/java/com/kovaroasters/cafe/integration/StatusConflictIntegrationTest.java) |
| The reservation page loads all nine slots | One grouped query sums active guests per slot. The service fills in missing slots with the full capacity. | [Reservation tests](../src/test/java/com/kovaroasters/cafe/service/ReservationServiceTest.java) |

## Design decisions

**Database commit is the boundary for live updates.** A successful flush can still be followed by a rollback. [OrderEventPublisher](../src/main/java/com/kovaroasters/cafe/service/OrderEventPublisher.java) sends a small immutable status snapshot after commit. Streams are best effort. A client that reconnects should fetch the current order to recover missed changes.

**A quote is a snapshot.** A quote does not reserve inventory. [OrderService](../src/main/java/com/kovaroasters/cafe/service/OrderService.java) recalculates prices and deducts stock in the checkout transaction. If an item runs out, the transaction rolls back and the cart stays intact.

## Concurrent checkouts and reservations

**Checkout.** Cart writes and checkout first lock the same user row, which exists even for an empty cart. Checkout then locks each distinct menu item in ascending ID order so carts containing the same products in different sequences take locks consistently. It loads the cart and validates stock after acquiring the locks. The order, stock deduction and cart removal commit together. A duplicate submission finds an empty cart and returns HTTP 409. A competing shopper who loses the last item can edit their intact cart.

**Reservations.** [ReservationService](../src/main/java/com/kovaroasters/cafe/service/ReservationService.java) inserts or updates a row keyed by the slot's start time before checking availability. This also serializes the first two requests for a previously empty slot. At `READ_COMMITTED`, the waiting request can see the previous commit even if it already looked up the signed-in user. Each account and each explicitly chosen table can have only one active reservation in that slot.

Pending, confirmed and seated reservations count toward the seat limit. Zone-only bookings consume seats without claiming a table. Cancellation releases the claim through the status change. Version checks prevent two cancellations from restoring the same stock or cancelling the same booking twice. The availability view is a snapshot. A conflicting submission returns HTTP 409 so the customer can refresh their choices.

## Menu performance

[MenuItemRepository](../src/main/java/com/kovaroasters/cafe/repository/MenuItemRepository.java) filters and sorts in SQL, with item ID breaking ties so prices and ratings paginate consistently. The category list and its counts use a single grouped query. [MenuItemCache](../src/main/java/com/kovaroasters/cafe/service/MenuItemCache.java) compares cached public details with the database versions returned by the search. See [Redis setup and measurements](redis.md) for the trade-offs and tests.

## How to check the changes

Run the Java suite from the repository root on Windows with `./mvnw.cmd test`. On macOS or Linux use `./mvnw test`. Run `npm --prefix frontend test -- --run` after installing frontend dependencies to check the customer interface and mock API.

[ConcurrencyIntegrationTest](../src/test/java/com/kovaroasters/cafe/integration/ConcurrencyIntegrationTest.java) starts pairs of authenticated requests together on separate threads and checks responses and database state. The default suite uses H2. Follow the [MySQL instructions](mysql.md#running-the-concurrency-tests) to run the same eight scenarios against InnoDB. These checks cover competing requests within one application instance. They do not measure sustained throughput.

## Remaining work, in priority order

1. **Release validation.** Confirm the first [GitHub Actions run](delivery.md) against the Linux containers, then make its test and image jobs required checks for the default branch.
2. **Payment lifecycle.** The order status model currently represents online payment as `SIMULATED_PAID`, including the gateway verification path. Keep the demo clearly labeled. Model pending, captured and failed payments separately before using real transactions.
3. **Persistent identifiers.** Order and reservation counters restart with the application and probe the database for unused codes. Move allocation to a database-backed mechanism before running multiple application instances.
