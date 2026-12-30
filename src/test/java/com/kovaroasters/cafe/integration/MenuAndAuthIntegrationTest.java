package com.kovaroasters.cafe.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class MenuAndAuthIntegrationTest {

    @Autowired private MockMvc mockMvc;

    @Test
    void listsSeededCategoriesAndFilteredMenu() throws Exception {
        mockMvc.perform(get("/api/v1/categories"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(8));

        mockMvc.perform(get("/api/v1/menu").param("size", "50"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalElements").value(42));

        mockMvc.perform(get("/api/v1/menu").param("category", "cold-brew").param("iced", "true"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalElements").value(5));

        mockMvc.perform(get("/api/v1/menu").param("q", "Sea Salt Mocha"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content[0].slug").value("sea-salt-mocha"));
    }

    @Test
    void veganColdBrewsIncludeCitrusButExcludeHoneyAndCream() throws Exception {
        mockMvc.perform(get("/api/v1/menu").param("category", "cold-brew").param("dietary", "VEGAN"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content[*].slug").value(org.hamcrest.Matchers.containsInAnyOrder(
                "citrus-cold-brew", "elderflower-tonic-cold-brew", "cucumber-mint-cold-brew")));
    }

    @Test
    void returnsJsonProblemDetail404ForMissingMenuItem() throws Exception {
        mockMvc.perform(get("/api/v1/menu/nonexistent-drink"))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status").value(404))
            .andExpect(jsonPath("$.title").value("Not Found"));
    }

    @Test
    void registerRejectsDuplicateEmailAndLoginValidatesPassword() throws Exception {
        String registerBody = """
            {"name":"Priya Nair","email":"priya.int@example.com","phone":"9820000001","password":"Password123"}
            """;
        mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(registerBody))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.token").isNotEmpty())
            .andExpect(jsonPath("$.user.role").value("USER"));

        mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(registerBody))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.status").value(409));

        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"priya.int@example.com","password":"WrongPassword"}
                    """))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status").value(401));
    }
}
