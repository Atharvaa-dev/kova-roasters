package com.kovaroasters.cafe.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.kovaroasters.cafe.repository.CategoryRepository;
import com.kovaroasters.cafe.repository.MenuItemRepository;
import com.kovaroasters.cafe.repository.UserRepository;
import com.kovaroasters.cafe.seed.DataInitializer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@ActiveProfiles("portfolio")
@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:catalog_only;MODE=MySQL;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE",
    "kova.seed.enabled=true"
})
class CatalogSeedIntegrationTest {
    @Test
    void catalogOnlyTakesPrecedenceAndIsSafeToRestart(
            @Autowired DataInitializer initializer, @Autowired CategoryRepository categories,
            @Autowired MenuItemRepository menu, @Autowired UserRepository users) {
        assertEquals(42, menu.count());
        assertEquals(0, users.count());
        initializer.run(null);
        assertEquals(8, categories.count());
        assertEquals(42, menu.count());
        assertEquals(0, users.count());
    }
}
