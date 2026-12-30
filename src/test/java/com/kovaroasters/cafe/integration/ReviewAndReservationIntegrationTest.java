package com.kovaroasters.cafe.integration;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.kovaroasters.cafe.entity.MenuItem;
import com.kovaroasters.cafe.repository.MenuItemRepository;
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
class ReviewAndReservationIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private MenuItemRepository menuRepo;

    private String login(String email, String pw) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"%s","password":"%s"}
                    """.formatted(email, pw)))
            .andExpect(status().isOk())
            .andReturn();
        Matcher m = Pattern.compile("\"token\":\"([^\"]+)\"").matcher(res.getResponse().getContentAsString());
        assertTrue(m.find());
        return m.group(1);
    }

    @Test
    void setsVerifiedPurchaseBadgeBasedOnCompletedOrderAndRecomputesRating() throws Exception {
        // Maya has a COMPLETED order containing sea-salt-mocha
        MenuItem mocha = menuRepo.findBySlug("sea-salt-mocha").orElseThrow();
        mockMvc.perform(get("/api/v1/menu/" + mocha.getId() + "/reviews"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].verifiedPurchase").value(true));

        // New user reviewing double-espresso (no completed order) gets verifiedPurchase=false
        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"name":"New Taster","email":"taster.rev@example.com","password":"Password123"}
                    """))
            .andExpect(status().isCreated())
            .andReturn();
        Matcher m = Pattern.compile("\"token\":\"([^\"]+)\"").matcher(reg.getResponse().getContentAsString());
        assertTrue(m.find());
        String newToken = m.group(1);

        MenuItem espresso = menuRepo.findBySlug("double-espresso").orElseThrow();
        mockMvc.perform(post("/api/v1/menu/" + espresso.getId() + "/reviews")
                .header("Authorization", "Bearer " + newToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"rating":4,"comment":"Balanced hazelnut crema."}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.verifiedPurchase").value(false));

        MenuItem updated = menuRepo.findById(espresso.getId()).orElseThrow();
        assertTrue(updated.getReviewCount() >= 1);
    }

    @Test
    void createsReservationAndReducesAvailableSeats() throws Exception {
        String token = login("rohan@example.com", "User@123");
        String date = LocalDate.now().plusDays(5).toString();

        mockMvc.perform(post("/api/v1/reservations")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"guestName":"Rohan","guestPhone":"9819233445","reservationDate":"%s","timeSlot":"16:00","partySize":6,"seatingZone":"COFFEE_BAR"}
                    """.formatted(date)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("PENDING"));

        mockMvc.perform(get("/api/v1/reservations/availability").param("date", date))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.slots[?(@.timeSlot=='16:00')].remainingSeats").value(14));
    }
}
