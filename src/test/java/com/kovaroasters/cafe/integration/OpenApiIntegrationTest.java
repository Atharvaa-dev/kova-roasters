package com.kovaroasters.cafe.integration;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.kovaroasters.cafe.repository.MenuItemRepository;
import java.util.HashSet;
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
class OpenApiIntegrationTest {
    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper json;
    @Autowired private MenuItemRepository menu;

    private JsonNode document() throws Exception {
        var result = mvc.perform(get("/v3/api-docs")).andExpect(status().isOk()).andReturn();
        return json.readTree(result.getResponse().getContentAsByteArray());
    }

    @Test
    void swaggerUiServesTheLocalContractWithoutSigningIn() throws Exception {
        mvc.perform(get("/swagger-ui/index.html"))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("swagger-ui-bundle.js")));
        mvc.perform(get("/v3/api-docs/swagger-config"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.url").value("/v3/api-docs"));
    }

    @Test
    void operationsHaveDescriptionsAndDistinctIds() throws Exception {
        var ids = new HashSet<String>();
        for (var path : document().path("paths").properties()) {
            assertTrue(path.getKey().startsWith("/api/v1/"), path.getKey());
            for (JsonNode op : path.getValue()) {
                assertFalse(op.path("summary").asString("").isBlank(), path.getKey());
                assertFalse(op.path("tags").isEmpty(), path.getKey());
                assertTrue(ids.add(op.path("operationId").asString()), path.getKey());
            }
        }
        assertFalse(ids.isEmpty());
    }

    @Test
    void documentsPublicRoutesAndTheRequiredCredentialsForOtherRoutes() throws Exception {
        var spec = document();
        var paths = spec.path("paths");
        assertFalse(spec.has("security"));
        assertFalse(paths.path("/api/v1/auth/login").path("post").has("security"));
        assertFalse(paths.path("/api/v1/menu/{menuItemId}/quote").path("post").has("security"));
        assertFalse(paths.path("/api/v1/reservations/availability").path("get").has("security"));
        assertTrue(paths.path("/api/v1/menu/{menuItemId}/reviews").path("post").at("/security/0/bearerAuth").isArray());
        assertTrue(paths.path("/api/v1/auth/refresh").path("post").at("/security/0/refreshCookie").isArray());
        assertTrue(paths.path("/api/v1/payments/razorpay/webhook").path("post").at("/security/0/razorpaySignature").isArray());
        var admin = paths.path("/api/v1/admin/orders").path("get");
        assertTrue(admin.at("/security/0/bearerAuth").isArray());
        assertTrue(admin.path("responses").has("401"));
        assertTrue(admin.path("responses").has("403"));
        var checkout = paths.path("/api/v1/orders").path("post").path("responses");
        assertTrue(checkout.has("201"));
        assertEquals("#/components/responses/Problem409", checkout.at("/409/$ref").asString());
        assertTrue(spec.at("/components/responses/Problem409/content").has("application/problem+json"));
        assertTrue(paths.path("/api/v1/kitchen/stream").at("/get/responses/200/content").has("text/event-stream"));
    }

    @Test
    void publishedPriceExampleWorksAgainstTheDemoMenu() throws Exception {
        JsonNode example = document().at("/components/schemas/PriceQuoteRequest/example");
        var mocha = menu.findBySlug("sea-salt-mocha").orElseThrow();
        mvc.perform(post("/api/v1/menu/{id}/quote", mocha.getId())
                .contentType(MediaType.APPLICATION_JSON).content(example.toString()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.unitPrice").value(470.0))
            .andExpect(jsonPath("$.lineTotal").value(940.0));
    }
}
