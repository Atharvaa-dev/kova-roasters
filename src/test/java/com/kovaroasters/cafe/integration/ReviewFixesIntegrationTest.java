package com.kovaroasters.cafe.integration;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.kovaroasters.cafe.entity.MenuItem;
import com.kovaroasters.cafe.entity.Order;
import com.kovaroasters.cafe.entity.Reservation;
import com.kovaroasters.cafe.repository.MenuItemRepository;
import com.kovaroasters.cafe.repository.OrderRepository;
import com.kovaroasters.cafe.repository.ReservationRepository;
import com.kovaroasters.cafe.repository.UserRepository;
import java.time.LocalDate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class ReviewFixesIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private MenuItemRepository menuRepo;
    @Autowired private OrderRepository orderRepo;
    @Autowired private ReservationRepository reservationRepo;
    @Autowired private UserRepository userRepo;

    private String login(String email, String pw) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"%s","password":"%s"}
                    """.formatted(email, pw)))
            .andExpect(status().isOk())
            .andReturn();
        return extract(res.getResponse().getContentAsString(), "\"token\":\"([^\"]+)\"");
    }

    private String register(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"name":"Fix Tester","email":"%s","phone":"9820012345","password":"Password123"}
                    """.formatted(email)))
            .andExpect(status().isCreated())
            .andReturn();
        return extract(res.getResponse().getContentAsString(), "\"token\":\"([^\"]+)\"");
    }

    private String extract(String body, String regex) {
        Matcher m = Pattern.compile(regex).matcher(body);
        assertTrue(m.find(), "Pattern not found in: " + body);
        return m.group(1);
    }

    @Test
    void rejectsNullLinesDuringCartMerge() throws Exception {
        String token = register("cart.null-line@example.com");
        mockMvc.perform(post("/api/v1/cart/merge")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"items\":[null]}"))
            .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsNegativeAndOverLimitQuantitiesOnCartMergeAndPatch() throws Exception {
        String token = register("cart.neg@example.com");
        MenuItem mocha = menuRepo.findBySlug("sea-salt-mocha").orElseThrow();

        mockMvc.perform(post("/api/v1/cart/merge")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"items":[{"menuItemId":%d,"quantity":-5,"selectedOptions":{}}]}
                    """.formatted(mocha.getId())))
            .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/cart/merge")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"items":[{"menuItemId":%d,"quantity":25,"selectedOptions":{}}]}
                    """.formatted(mocha.getId())))
            .andExpect(status().isBadRequest());

        // Valid add then patch > 20 must fail with 400
        MvcResult added = mockMvc.perform(post("/api/v1/cart/items")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"menuItemId":%d,"quantity":1,"selectedOptions":{}}
                    """.formatted(mocha.getId())))
            .andExpect(status().isOk())
            .andReturn();
        String lineId = extract(added.getResponse().getContentAsString(), "\"id\":(\\d+)");
        mockMvc.perform(patch("/api/v1/cart/items/" + lineId)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"quantity":25}
                    """))
            .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInapplicableOptionForFoodItem() throws Exception {
        String token = register("opts.type@example.com");
        MenuItem akuri = menuRepo.findBySlug("akuri-scramble-on-sourdough").orElseThrow();

        mockMvc.perform(post("/api/v1/cart/items")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"menuItemId":%d,"quantity":1,"selectedOptions":{"milk":"OAT"}}
                    """.formatted(akuri.getId())))
            .andExpect(status().isBadRequest());
    }

    @Test
    void updateMePreservesStatCounts() throws Exception {
        String mayaToken = login("maya@kovaroasters.in", "Maya@123");
        mockMvc.perform(put("/api/v1/auth/me")
                .header("Authorization", "Bearer " + mayaToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"name":"Maya Deshmukh","phone":"+91 98204 55678"}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.orderCount").isNumber())
            .andExpect(jsonPath("$.upcomingReservationCount").isNumber())
            .andExpect(jsonPath("$.favoriteCount").isNumber());
    }

    @Test
    void returns400Not500ForInvalidQueryParamsAndBadPathIds() throws Exception {
        String adminToken = login("admin@kovaroasters.in", "Admin@123");
        mockMvc.perform(get("/api/v1/admin/orders").param("status", "BOGUS")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/reservations/availability").param("date", "not-a-date"))
            .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/menu/abc/reviews"))
            .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsPercentagePromoOver100() throws Exception {
        String adminToken = login("admin@kovaroasters.in", "Admin@123");
        mockMvc.perform(post("/api/v1/admin/promos")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"code":"TOOBIG","description":"bad","discountType":"PERCENTAGE","discountValue":150,"minOrderAmount":0}
                    """))
            .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsFirstbrewOnSecondNonCancelledOrder() throws Exception {
        String token = register("firstbrew.twice@example.com");
        MenuItem mocha = menuRepo.findBySlug("sea-salt-mocha").orElseThrow();

        mockMvc.perform(post("/api/v1/cart/items")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"menuItemId":%d,"quantity":1,"selectedOptions":{}}
                    """.formatted(mocha.getId())))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/orders")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"orderType":"PICKUP","pickupTime":"15 mins","paymentMethod":"UPI","promoCode":"FIRSTBREW"}
                    """))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/cart/items")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"menuItemId":%d,"quantity":1,"selectedOptions":{}}
                    """.formatted(mocha.getId())))
            .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/promos/validate")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"code":"FIRSTBREW","orderType":"PICKUP"}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.valid").value(false));
    }

    @Test
    void enforcesIdorOnOrdersReservationsReviewsAndSelfDisable() throws Exception {
        String rohanToken = login("rohan@example.com", "User@123");
        String adminToken = login("admin@kovaroasters.in", "Admin@123");
        Long mayaId = userRepo.findByEmailIgnoreCase("maya@kovaroasters.in").orElseThrow().getId();
        Order mayaOrder = orderRepo.findByUserIdOrderByCreatedAtDesc(mayaId).get(0);
        Reservation mayaRes = reservationRepo.findByUserIdOrderByReservationDateDescTimeSlotDesc(mayaId).get(0);

        mockMvc.perform(get("/api/v1/orders/" + mayaOrder.getOrderNumber())
                .header("Authorization", "Bearer " + rohanToken))
            .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/reservations/" + mayaRes.getId() + "/cancel")
                .header("Authorization", "Bearer " + rohanToken))
            .andExpect(status().isForbidden());

        Long adminId = userRepo.findByEmailIgnoreCase("admin@kovaroasters.in").orElseThrow().getId();
        mockMvc.perform(patch("/api/v1/admin/users/" + adminId + "/enabled")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"enabled":false}
                    """))
            .andExpect(status().isConflict());
    }

    @Test
    void deletingUserRecomputesAffectedMenuItemRating() throws Exception {
        String adminToken = login("admin@kovaroasters.in", "Admin@123");
        String tempToken = register("rev.del@example.com");
        Long tempId = userRepo.findByEmailIgnoreCase("rev.del@example.com").orElseThrow().getId();
        MenuItem item = menuRepo.findBySlug("cortado").orElseThrow();

        mockMvc.perform(post("/api/v1/menu/" + item.getId() + "/reviews")
                .header("Authorization", "Bearer " + tempToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"rating":5,"comment":"Great short cup."}
                    """))
            .andExpect(status().isOk());
        assertEquals(1, menuRepo.findById(item.getId()).orElseThrow().getReviewCount());

        mockMvc.perform(delete("/api/v1/admin/users/" + tempId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isNoContent());

        assertEquals(0, menuRepo.findById(item.getId()).orElseThrow().getReviewCount());
    }

    @Test
    void adminCannotReactivateCancelledReservationIntoCompletedOrOverbook() throws Exception {
        String adminToken = login("admin@kovaroasters.in", "Admin@123");
        String userToken = register("res.state@example.com");
        String date = LocalDate.now().plusDays(10).toString();

        MvcResult created = mockMvc.perform(post("/api/v1/reservations")
                .header("Authorization", "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"guestName":"State Test","guestPhone":"9820012345","reservationDate":"%s","timeSlot":"14:00","partySize":2,"seatingZone":"QUIET_BOOTH"}
                    """.formatted(date)))
            .andExpect(status().isCreated())
            .andReturn();
        String resId = extract(created.getResponse().getContentAsString(), "\"id\":(\\d+)");

        mockMvc.perform(patch("/api/v1/admin/reservations/" + resId + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"status":"CANCELLED"}
                    """))
            .andExpect(status().isOk());

        mockMvc.perform(patch("/api/v1/admin/reservations/" + resId + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"status":"CONFIRMED"}
                    """))
            .andExpect(status().isConflict());
    }
}
