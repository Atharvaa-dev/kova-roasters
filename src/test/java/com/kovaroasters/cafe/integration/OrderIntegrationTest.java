package com.kovaroasters.cafe.integration;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.kovaroasters.cafe.entity.MenuItem;
import com.kovaroasters.cafe.repository.MenuItemRepository;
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
class OrderIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private MenuItemRepository menuRepo;

    private String registerAndGetToken(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"name":"Test Shopper","email":"%s","phone":"9820011111","password":"Password123"}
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
    void fullCartMergePromoCheckoutAndCancelFlow() throws Exception {
        String token = registerAndGetToken("flow.order@example.com");
        MenuItem mocha = menuRepo.findBySlug("sea-salt-mocha").orElseThrow();
        int initialStock = mocha.getStockQuantity();

        // Merge duplicate customization + distinct customization
        mockMvc.perform(post("/api/v1/cart/merge")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"items":[
                      {"menuItemId":%d,"quantity":1,"selectedOptions":{"size":"LARGE","milk":"OAT","sweetness":"LIGHT","extras":["EXTRA_SHOT"]}},
                      {"menuItemId":%d,"quantity":1,"selectedOptions":{"size":"LARGE","milk":"OAT","sweetness":"LIGHT","extras":["EXTRA_SHOT"]}},
                      {"menuItemId":999999,"quantity":1,"selectedOptions":{}}
                    ]}
                    """.formatted(mocha.getId(), mocha.getId())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.cart.items.length()").value(1))
            .andExpect(jsonPath("$.cart.items[0].quantity").value(2))
            .andExpect(jsonPath("$.cart.items[0].unitPrice").value(470.00))
            .andExpect(jsonPath("$.skippedMessages.length()").value(1));

        // FIRSTBREW succeeds on first order
        mockMvc.perform(post("/api/v1/promos/validate")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"code":"FIRSTBREW","orderType":"PICKUP"}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.valid").value(true))
            .andExpect(jsonPath("$.discountAmount").value(188.00));

        // Place order
        MvcResult placed = mockMvc.perform(post("/api/v1/orders")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"orderType":"PICKUP","pickupTime":"15 mins","paymentMethod":"UPI","promoCode":"FIRSTBREW"}
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("PLACED"))
            .andExpect(jsonPath("$.orderNumber", startsWith("KV-")))
            .andReturn();

        String orderNum = extract(placed.getResponse().getContentAsString(), "\"orderNumber\":\"([^\"]+)\"");
        assertEquals(initialStock - 2, menuRepo.findById(mocha.getId()).orElseThrow().getStockQuantity());

        // Cart cleared
        mockMvc.perform(get("/api/v1/cart").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.itemCount").value(0));

        // Cancel order restores stock; second cancel returns 409
        mockMvc.perform(post("/api/v1/orders/" + orderNum + "/cancel")
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CANCELLED"));
        assertEquals(initialStock, menuRepo.findById(mocha.getId()).orElseThrow().getStockQuantity());

        mockMvc.perform(post("/api/v1/orders/" + orderNum + "/cancel")
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isConflict());
    }

    @Test
    void rollsBackCheckoutWhenItemStockIsInsufficient() throws Exception {
        String token = registerAndGetToken("stock.rollback@example.com");
        MenuItem croissant = menuRepo.findBySlug("butter-croissant").orElseThrow();
        int orig = croissant.getStockQuantity();

        mockMvc.perform(post("/api/v1/cart/items")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"menuItemId":%d,"quantity":3,"selectedOptions":{}}
                    """.formatted(croissant.getId())))
            .andExpect(status().isOk());

        // Simulate concurrent stock drop
        croissant.setStockQuantity(1);
        menuRepo.save(croissant);

        mockMvc.perform(post("/api/v1/orders")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"orderType":"PICKUP","pickupTime":"15 mins","paymentMethod":"UPI"}
                    """))
            .andExpect(status().isConflict());

        // Cart must remain intact and stock unchanged
        assertEquals(1, menuRepo.findById(croissant.getId()).orElseThrow().getStockQuantity());
        mockMvc.perform(get("/api/v1/cart").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.itemCount").value(3));

        // Restore seeded stock using fresh versioned entity so other tests stay isolated
        MenuItem latest = menuRepo.findById(croissant.getId()).orElseThrow();
        latest.setStockQuantity(orig);
        menuRepo.save(latest);
    }
}
