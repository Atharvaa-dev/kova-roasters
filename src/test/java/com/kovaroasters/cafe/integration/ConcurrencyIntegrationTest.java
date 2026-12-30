package com.kovaroasters.cafe.integration;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

import com.kovaroasters.cafe.repository.MenuItemRepository;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class ConcurrencyIntegrationTest {
    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper json;
    @Autowired private MenuItemRepository menu;

    record Result(int status, JsonNode body) {}

    private Result send(String token, String path, String payload) throws Exception {
        var request = post("/api/v1" + path).contentType(MediaType.APPLICATION_JSON).content(payload);
        if (token != null) request.header("Authorization", "Bearer " + token);
        var response = mvc.perform(request).andReturn().getResponse();
        return new Result(response.getStatus(), json.readTree(response.getContentAsByteArray()));
    }

    private String register() throws Exception {
        var result = send(null, "/auth/register", """
            {"name":"Race test","email":"%s@example.com","password":"CoffeeTest123"}
            """.formatted(UUID.randomUUID()));
        assertEquals(201, result.status());
        return result.body().path("token").asString();
    }

    // No outer test transaction. Each worker has a separate request and must commit or roll back.
    @SafeVarargs
    private final List<Result> race(Callable<Result>... actions) throws Exception {
        var start = new CyclicBarrier(actions.length);
        var pool = Executors.newFixedThreadPool(actions.length);
        try {
            var futures = new ArrayList<java.util.concurrent.Future<Result>>();
            for (var action : actions) {
                futures.add(pool.submit(() -> {
                    start.await(10, TimeUnit.SECONDS);
                    return action.call();
                }));
            }
            var results = new ArrayList<Result>();
            for (var future : futures) results.add(future.get(30, TimeUnit.SECONDS));
            return results;
        } finally {
            pool.shutdownNow();
        }
    }

    private static void expectStatuses(List<Result> results, Integer... expected) {
        assertEquals(List.of(expected), results.stream().map(Result::status).sorted().toList(),
            () -> results.stream().map(r -> r.body().path("detail").asString("")).toList().toString());
    }

    private JsonNode read(String token, String path) throws Exception {
        var request = get("/api/v1" + path);
        if (token != null) request.header("Authorization", "Bearer " + token);
        var response = mvc.perform(request).andReturn().getResponse();
        assertEquals(200, response.getStatus());
        return json.readTree(response.getContentAsByteArray());
    }

    private void add(String token, long id) throws Exception {
        assertEquals(200, send(token, "/cart/items", """
            {"menuItemId":%d,"quantity":1}
            """.formatted(id)).status());
    }

    private Result checkout(String token) throws Exception {
        return send(token, "/orders", """
            {"orderType":"PICKUP","paymentMethod":"PAY_AT_COUNTER"}
            """);
    }

    private int stock(long id) {
        return menu.findById(id).orElseThrow().getStockQuantity();
    }

    private int listedCortadoStock(String token) throws Exception {
        var result = read(token, "/menu?q=cortado").path("content").get(0);
        assertEquals("cortado", result.path("slug").asString());
        return result.path("stockQuantity").asInt();
    }

    @Test
    void lastItemHasOneWinnerAndTheLoserKeepsTheirCart() throws Exception {
        String a = register(), b = register();
        var item = menu.findBySlug("cortado").orElseThrow();
        long id = item.getId();
        int original = item.getStockQuantity();
        try {
            item.setStockQuantity(1);
            menu.saveAndFlush(item);
            assertEquals(1, listedCortadoStock(a));
            add(a, id);
            add(b, id);
            var results = race(() -> checkout(a), () -> checkout(b));
            expectStatuses(results, 201, 409);
            assertEquals(0, stock(id));
            assertEquals(0, listedCortadoStock(b));
            int winner = results.get(0).status() == 201 ? 0 : 1;
            String owner = winner == 0 ? a : b;
            String other = winner == 0 ? b : a;
            assertEquals(0, read(owner, "/cart").path("itemCount").asInt());
            assertEquals(1, read(other, "/cart").path("itemCount").asInt());
            assertEquals(0, read(other, "/orders/mine").size());
            String cancel = "/orders/" + results.get(winner).body().path("orderNumber").asString() + "/cancel";
            expectStatuses(race(() -> send(owner, cancel, "{}"), () -> send(owner, cancel, "{}")), 200, 409);
            assertEquals(1, stock(id));
            assertEquals(1, listedCortadoStock(a));
        } finally {
            var current = menu.findById(id).orElseThrow();
            current.setStockQuantity(original);
            menu.saveAndFlush(current);
        }
    }

    @Test
    void submittingTheSameCartTwiceCreatesOneOrder() throws Exception {
        String owner = register();
        var item = menu.findBySlug("cappuccino").orElseThrow();
        add(owner, item.getId());
        expectStatuses(race(() -> checkout(owner), () -> checkout(owner)), 201, 409);
        assertEquals(1, read(owner, "/orders/mine").size());
        assertEquals(item.getStockQuantity() - 1, stock(item.getId()));
    }

    @Test
    void oppositeCartOrdersBothSucceedWithEnoughStock() throws Exception {
        String a = register(), b = register();
        var first = menu.findBySlug("classic-americano").orElseThrow();
        var second = menu.findBySlug("spiced-jaggery-latte").orElseThrow();
        add(a, first.getId());
        add(a, second.getId());
        add(b, second.getId());
        add(b, first.getId());
        expectStatuses(race(() -> checkout(a), () -> checkout(b)), 201, 201);
        assertEquals(first.getStockQuantity() - 2, stock(first.getId()));
        assertEquals(second.getStockQuantity() - 2, stock(second.getId()));
    }

    private Result book(String token, LocalDate date, int size, String table) throws Exception {
        return send(token, "/reservations", """
            {"guestPhone":"9000000000","reservationDate":"%s","partySize":%d,"timeSlot":"11:00",
             "seatingZone":"WINDOW_SEAFACE","tableCode":%s}
            """.formatted(date, size, json.writeValueAsString(table)));
    }

    private JsonNode slot(LocalDate date) throws Exception {
        for (var slot : read(null, "/reservations/availability?date=" + date).path("slots")) {
            if (slot.path("timeSlot").asString().equals("11:00")) return slot;
        }
        throw new AssertionError("Missing time slot");
    }

    @Test
    void twoPartiesCompetingForTheLastFourSeatsCannotExceedCapacity() throws Exception {
        var date = LocalDate.now().plusDays(81);
        String a = register(), b = register();
        assertEquals(201, book(register(), date, 8, null).status());
        assertEquals(201, book(register(), date, 8, null).status());
        expectStatuses(race(() -> book(a, date, 4, null), () -> book(b, date, 4, null)), 201, 409);
        assertEquals(0, slot(date).path("remainingSeats").asInt());
    }

    @Test
    void firstClaimsOnAnEmptySlotCannotShareATableAndCancellationReleasesItOnce() throws Exception {
        var date = LocalDate.now().plusDays(82);
        String a = register(), b = register();
        var results = race(() -> book(a, date, 2, "T1"), () -> book(b, date, 2, "T1"));
        expectStatuses(results, 201, 409);
        int winner = results.get(0).status() == 201 ? 0 : 1;
        String owner = winner == 0 ? a : b;
        var occupied = slot(date);
        assertEquals("T1", occupied.path("reservedTables").get(0).asString());
        assertEquals(18, occupied.path("remainingSeats").asInt());
        String cancel = "/reservations/" + results.get(winner).body().path("id").asLong() + "/cancel";
        expectStatuses(race(() -> send(owner, cancel, "{}"), () -> send(owner, cancel, "{}")), 200, 409);
        assertTrue(slot(date).path("reservedTables").isEmpty());
        assertEquals(20, slot(date).path("remainingSeats").asInt());
        assertEquals(201, book(a, date, 2, "T1").status());
    }

    @Test
    void differentTablesCanBothBeClaimedOnAnEmptySlot() throws Exception {
        var date = LocalDate.now().plusDays(85);
        String a = register(), b = register();
        expectStatuses(race(() -> book(a, date, 2, "T1"), () -> book(b, date, 2, "T2")), 201, 201);
        var occupied = slot(date);
        assertEquals(16, occupied.path("remainingSeats").asInt());
        assertEquals(json.readTree("[\"T1\",\"T2\"]"), occupied.path("reservedTables"));
    }

    @Test
    void invalidTableChoicesDoNotUseSeatsAndOldClientsStillHoldTheirTable() throws Exception {
        var date = LocalDate.now().plusDays(86);
        String owner = register();
        assertEquals(400, book(owner, date, 3, "T1").status());
        assertEquals(400, book(owner, date, 2, "T4").status());
        assertEquals(400, book(owner, date, 2, "T9").status());
        assertEquals(20, slot(date).path("remainingSeats").asInt());
        var legacy = send(owner, "/reservations", """
            {"guestPhone":"9000000000","reservationDate":"%s","partySize":2,"timeSlot":"11:00",
             "seatingZone":"WINDOW_SEAFACE","notes":"Preferred table: T1 (Window 1)"}
            """.formatted(date));
        assertEquals(201, legacy.status());
        assertEquals("T1", legacy.body().path("tableCode").asString());
        assertEquals(409, book(register(), date, 2, "T1").status());
    }

    @Test
    void duplicateAccountRequestsCannotHoldTwoTablesAtTheSameTime() throws Exception {
        var date = LocalDate.now().plusDays(83);
        String owner = register();
        expectStatuses(race(() -> book(owner, date, 2, "T1"), () -> book(owner, date, 2, "T2")), 201, 409);
        assertEquals(18, slot(date).path("remainingSeats").asInt());
        assertEquals(1, read(owner, "/reservations/mine").size());
        assertEquals(201, book(owner, date.plusDays(1), 2, "T1").status());
    }
}
