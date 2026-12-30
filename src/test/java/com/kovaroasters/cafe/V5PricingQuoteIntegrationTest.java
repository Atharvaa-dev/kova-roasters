package com.kovaroasters.cafe;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.kovaroasters.cafe.dto.CafeDtos.SelectedOptionsDto;
import com.kovaroasters.cafe.repository.MenuItemRepository;
import com.kovaroasters.cafe.service.CustomizationPricingService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class V5PricingQuoteIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private CustomizationPricingService pricing;

    @Autowired
    private MenuItemRepository menu;

    @Test
    @Transactional
    void quoteChecksTheWholeRequestedQuantity() throws Exception {
        var mocha = menu.findBySlug("sea-salt-mocha").orElseThrow();
        mocha.setStockQuantity(2);
        menu.flush();
        for (int quantity : new int[]{2, 3}) {
            mvc.perform(post("/api/v1/menu/{id}/quote", mocha.getId())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"quantity\":" + quantity + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stockQuantity").value(2))
                .andExpect(jsonPath("$.available").value(quantity == 2));
        }
    }

    private long getMenuItemIdBySlug(String slug) {
        return menu.findBySlug(slug).orElseThrow().getId();
    }

    @Test
    void quotesCustomizedSeaSaltMochaServerSideForGuests() throws Exception {
        long mochaId = getMenuItemIdBySlug("sea-salt-mocha");
        // Base 290 + LARGE(60) + OAT(60) + EXTRA_SHOT(60) + CHOCOLATE_DRIZZLE(35) + WHIPPED_CREAM(45) = 550; x2 = 1100
        String payload = """
            {
              "quantity": 2,
              "selectedOptions": {
                "size": "LARGE",
                "milk": "OAT",
                "sweetness": "LIGHT",
                "extras": ["EXTRA_SHOT", "CHOCOLATE_DRIZZLE", "WHIPPED_CREAM"]
              }
            }
            """;

        mvc.perform(post("/api/v1/menu/" + mochaId + "/quote")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.slug", is("sea-salt-mocha")))
            .andExpect(jsonPath("$.basePrice", is(290.0)))
            .andExpect(jsonPath("$.extrasDelta", is(260.0)))
            .andExpect(jsonPath("$.unitPrice", is(550.0)))
            .andExpect(jsonPath("$.quantity", is(2)))
            .andExpect(jsonPath("$.lineTotal", is(1100.0)))
            .andExpect(jsonPath("$.available", is(true)))
            .andExpect(jsonPath("$.appliedExtras", hasSize(3)));
    }

    @Test
    void supportsIceLevelOnCitrusColdBrewAndMatcha() throws Exception {
        long cbId = getMenuItemIdBySlug("citrus-cold-brew");
        String payload = """
            {
              "quantity": 1,
              "selectedOptions": {
                "size": "REGULAR",
                "iceLevel": "LESS_ICE",
                "sweetness": "NO_SUGAR",
                "extras": ["CARAMEL_SYRUP"]
              }
            }
            """;

        mvc.perform(post("/api/v1/menu/" + cbId + "/quote")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.slug", is("citrus-cold-brew")))
            .andExpect(jsonPath("$.unitPrice", is(300.0)))
            .andExpect(jsonPath("$.optionsSummary", containsString("Less Ice")));

        long matchaId = getMenuItemIdBySlug("iced-strawberry-matcha-cloud");
        mvc.perform(post("/api/v1/menu/" + matchaId + "/quote")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"quantity\":1,\"selectedOptions\":{\"size\":\"REGULAR\",\"milk\":\"OAT\",\"iceLevel\":\"EXTRA_ICE\",\"extras\":[]}}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.unitPrice", is(410.0)))
            .andExpect(jsonPath("$.optionsSummary", containsString("Extra Ice")));
    }

    @Test
    void rejectsInvalidOptionsInapplicableExtrasAndBadQuantities() throws Exception {
        long mochaId = getMenuItemIdBySlug("sea-salt-mocha");
        mvc.perform(post("/api/v1/menu/" + mochaId + "/quote")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"quantity\":1,\"selectedOptions\":{\"size\":\"MEGA\"}}"))
            .andExpect(status().isBadRequest());

        mvc.perform(post("/api/v1/menu/" + mochaId + "/quote")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"quantity\":0,\"selectedOptions\":{}}"))
            .andExpect(status().isBadRequest());

        long foodId = getMenuItemIdBySlug("akuri-scramble-on-sourdough");
        mvc.perform(post("/api/v1/menu/" + foodId + "/quote")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"quantity\":1,\"selectedOptions\":{\"extras\":[\"WHIPPED_CREAM\"]}}"))
            .andExpect(status().isBadRequest());

        mvc.perform(post("/api/v1/menu/999999/quote")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"quantity\":1,\"selectedOptions\":{}}"))
            .andExpect(status().isNotFound());
    }

    @Test
    void deserializesLegacyOptionsWithoutIceLevelSafely() {
        SelectedOptionsDto legacy = pricing.deserializeOptions("size=LARGE;milk=OAT;brewMethod=;sweetness=LIGHT;extras=EXTRA_SHOT");
        assertEquals("LARGE", legacy.size());
        assertEquals("OAT", legacy.milk());
        assertNull(legacy.iceLevel());

        String encoded = pricing.serializeOptions(
            new SelectedOptionsDto("REGULAR", "WHOLE", null, "LIGHT", java.util.List.of(), "LESS_ICE")
        );
        SelectedOptionsDto roundTrip = pricing.deserializeOptions(encoded);
        assertEquals("LESS_ICE", roundTrip.iceLevel());
    }
}
