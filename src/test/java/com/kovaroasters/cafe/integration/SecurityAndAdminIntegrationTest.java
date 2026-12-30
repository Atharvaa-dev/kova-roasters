package com.kovaroasters.cafe.integration;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.kovaroasters.cafe.repository.UserRepository;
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
class SecurityAndAdminIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepo;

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
    void enforcesAuthAndAdminRbac() throws Exception {
        mockMvc.perform(get("/api/v1/cart")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/analytics")).andExpect(status().isUnauthorized());

        String userToken = login("maya@kovaroasters.in", "Maya@123");
        mockMvc.perform(get("/api/v1/admin/analytics")
                .header("Authorization", "Bearer " + userToken))
            .andExpect(status().isForbidden());

        String adminToken = login("admin@kovaroasters.in", "Admin@123");
        mockMvc.perform(get("/api/v1/admin/analytics").param("days", "7")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.dailyRevenue.length()").value(7))
            .andExpect(jsonPath("$.topItems.length()").value(5));
    }

    @Test
    void preventsCrossUserCartModificationAndUnsafeUserDeletion() throws Exception {
        String mayaToken = login("maya@kovaroasters.in", "Maya@123");
        String rohanToken = login("rohan@example.com", "User@123");

        MvcResult added = mockMvc.perform(post("/api/v1/cart/items")
                .header("Authorization", "Bearer " + mayaToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"menuItemId":1,"quantity":1,"selectedOptions":{}}
                    """))
            .andExpect(status().isOk())
            .andReturn();
        Matcher m = Pattern.compile("\"id\":(\\d+)").matcher(added.getResponse().getContentAsString());
        assertTrue(m.find());
        String cartItemId = m.group(1);

        // Rohan tries to modify Maya's cart item
        mockMvc.perform(patch("/api/v1/cart/items/" + cartItemId)
                .header("Authorization", "Bearer " + rohanToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"quantity":5}
                    """))
            .andExpect(status().isForbidden());

        // Cleanup Maya's cart
        mockMvc.perform(delete("/api/v1/cart/items/" + cartItemId)
                .header("Authorization", "Bearer " + mayaToken))
            .andExpect(status().isOk());

        // Admin cannot delete self or Maya (who has order history)
        String adminToken = login("admin@kovaroasters.in", "Admin@123");
        Long adminId = userRepo.findByEmailIgnoreCase("admin@kovaroasters.in").orElseThrow().getId();
        Long mayaId = userRepo.findByEmailIgnoreCase("maya@kovaroasters.in").orElseThrow().getId();

        mockMvc.perform(delete("/api/v1/admin/users/" + adminId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isConflict());

        mockMvc.perform(delete("/api/v1/admin/users/" + mayaId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isConflict());
    }
}
