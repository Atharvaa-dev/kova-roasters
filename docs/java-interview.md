# Kova Roasters interview walkthrough

[Project overview](../README.md) · [Architecture](../README.md#architecture) · [Database relationships](../README.md#database)

## A 30-second introduction

> Kova Roasters is a café ordering and reservation app built with Spring Boot, MySQL and React. The most interesting problem was deciding what happens when two customers try to buy the last drink. I used a database transaction to lock the inventory, recheck stock and recalculate the price. I can show a test where one customer gets the order, the other keeps their cart, and cancelling the winning order twice restores only one unit.

Use the example you can explain in your own words. Be specific about which parts you implemented and tested.

## A five-minute demo

### 1. Quote a drink in Swagger UI

Start the [local demo](../README.md#run-locally) and send the [sample quote](../README.md#try-the-pricing-api). Walk through the calculation for two large oat milk mochas with an extra shot.

| Step | Amount |
| --- | ---: |
| Base price | ₹290 |
| Large size, oat milk and espresso shot | ₹60 + ₹60 + ₹60 |
| Unit price | ₹470 |
| Line total for two, before order-level charges | ₹940 |

Open [`CafeDtos`][dto] and [`CustomizationPricingService`][price]. The Java record carries the request data. In `normalize`, a stream cleans the option keys, filters out nulls, removes duplicates and sorts the extras. A second copy of `EXTRA_SHOT` therefore adds no charge. The `money` helper uses `BigDecimal` with two decimal places and `HALF_UP` rounding.

**Follow-up question — Why price it again at checkout?** The menu price can change after a quote. The server reads the current price inside the transaction and saves the price paid on each order line. That keeps old receipts accurate when the menu changes.

### 2. Race two customers for the last cortado

From the project root, run the focused integration test. Use `.\mvnw.cmd` in Windows PowerShell.

```sh
./mvnw "-Dtest=ConcurrencyIntegrationTest#lastItemHasOneWinnerAndTheLoserKeepsTheirCart" test
```

Open [the test][race] and find `lastItemHasOneWinnerAndTheLoserKeepsTheirCart`. It sets stock to one, adds a cortado to two carts and uses a `CyclicBarrier` to start two authenticated MockMvc requests together.

| What to check | Expected result |
| --- | --- |
| Two checkout requests | One `201 Created` and one `409 Conflict` |
| Stock after checkout | Zero units left |
| Customer who received the conflict | One item still in the cart and no new order |
| Two cancellation attempts on the winning order | One `200`, one `409` and exactly one unit restored |

Trace [`OrderService.placeOrder`][orders] in the IDE.

1. [`lockOwner`][cart] locks the user row. This gives concurrent changes to the same cart one shared lock, even if the cart is empty.
2. [`orderedMenuIds`][cart] returns distinct IDs in ascending order. [`lockStock`][stock] acquires a database row lock for each product. If two carts contain the same products in opposite order, both transactions still request locks in the same sequence.
3. The service checks stock, recalculates prices and writes the order in one transaction. An unchecked conflict rolls back the transaction. [The exception handler][errors] maps the conflict to HTTP 409.

**Follow-up question — Does `@Transactional` alone prevent overselling?** At `READ_COMMITTED`, two transactions could both read a stock count of one. The explicit row lock makes the second checkout wait. Once the first commits, the second sees the updated stock. Consistent lock ordering reduces the risk of deadlocks.

### 3. Explain the first booking of the day

Ask what row the database could lock if two people request table T1 for a time with no reservations yet.

[The repository][slots] inserts a lock row keyed by the start time or increments its revision if the row already exists. [The reservation service][booking] holds that lock while checking active reservations, capacity and the requested table. At `READ_COMMITTED`, the waiting transaction sees the first booking after it commits. Requests for other start times can acquire different locks.

In [the same test class][race], compare `firstClaimsOnAnEmptySlotCannotShareATableAndCancellationReleasesItOnce` with `differentTablesCanBothBeClaimedOnAnEmptySlot`. Together they show that a second party can still book a different available table.

## Trade-offs to discuss

| Interviewer asks | A concrete answer |
| --- | --- |
| Why wait until commit to notify the kitchen? | [The listener][events] sends an SSE update only after commit. [The test][eventtest] covers rollback. A process crash after commit can still lose a notification. For guaranteed retries, I would persist an outbox record in the order transaction. |
| Is Redis always faster? | [The cache][cache] still checks versions in SQL. The [local measurements](redis.md#local-measurements) show the trade-off for this dataset. Checkout uses the database directly, so a Redis outage does not decide who gets the last drink. |
| What would you change before running multiple app instances? | [Order][orders] and [reservation][booking] numbers use process-local `AtomicInteger` counters. They coordinate threads in one JVM. I would move number allocation into the database and share live events between instances. |

The default test uses H2. The [MySQL instructions](mysql.md#running-the-concurrency-tests) repeat the scenarios against InnoDB. Both suites check specific races in one app instance. A throughput claim would require a separate load test.

[dto]: ../src/main/java/com/kovaroasters/cafe/dto/CafeDtos.java
[price]: ../src/main/java/com/kovaroasters/cafe/service/CustomizationPricingService.java
[race]: ../src/test/java/com/kovaroasters/cafe/integration/ConcurrencyIntegrationTest.java
[orders]: ../src/main/java/com/kovaroasters/cafe/service/OrderService.java
[cart]: ../src/main/java/com/kovaroasters/cafe/repository/CartItemRepository.java
[stock]: ../src/main/java/com/kovaroasters/cafe/repository/MenuItemRepository.java
[errors]: ../src/main/java/com/kovaroasters/cafe/exception/GlobalExceptionHandler.java
[slots]: ../src/main/java/com/kovaroasters/cafe/repository/ReservationRepository.java
[booking]: ../src/main/java/com/kovaroasters/cafe/service/ReservationService.java
[events]: ../src/main/java/com/kovaroasters/cafe/service/OrderEventPublisher.java
[eventtest]: ../src/test/java/com/kovaroasters/cafe/integration/OrderEventIntegrationTest.java
[cache]: ../src/main/java/com/kovaroasters/cafe/service/MenuItemCache.java
