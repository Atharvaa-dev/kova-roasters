package com.kovaroasters.cafe.integration;

import static org.junit.jupiter.api.Assertions.*;

import com.kovaroasters.cafe.repository.CategoryRepository;
import com.kovaroasters.cafe.repository.MenuItemRepository;
import com.kovaroasters.cafe.service.MenuService;
import jakarta.persistence.EntityManagerFactory;
import java.util.UUID;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import redis.clients.jedis.RedisClient;
import redis.clients.jedis.params.SetParams;

/** Opt in with -Dtest=RedisMenuIT. Only test-owned, expiring keys are written. */
@SpringBootTest(properties = {
    "kova.redis.enabled=true",
    "spring.datasource.url=jdbc:h2:mem:kova_redis_test;MODE=MySQL;DB_CLOSE_DELAY=-1"
})
@ActiveProfiles("demo")
class RedisMenuIT {
    private static final String NAMESPACE = "kova-test-" + UUID.randomUUID();
    @DynamicPropertySource
    static void isolate(DynamicPropertyRegistry properties) {
        properties.add("kova.redis.namespace", () -> NAMESPACE);
    }

    @Autowired RedisClient redis;
    @Autowired MenuService menu;
    @Autowired MenuItemRepository products;
    @Autowired CategoryRepository categories;
    @Autowired EntityManagerFactory emf;

    @Test
    void warmReadSkipsDetailsAndRecoversFromMalformedJson() {
        var cold = menu.getMenu(null, "double espresso", null, null, null, null, null, 0, 100);
        String key = NAMESPACE + ":menu:v1:" + cold.content().get(0).id();
        assertTrue(redis.ttl(key) > 0 && redis.ttl(key) <= 300);
        var stats = emf.unwrap(SessionFactory.class).getStatistics();
        stats.setStatisticsEnabled(true);
        try {
            long start = stats.getPrepareStatementCount();
            assertEquals(cold, menu.getMenu(null, "double espresso", null, null, null, null, null, 0, 100));
            assertEquals(1, stats.getPrepareStatementCount() - start);
            redis.set(key, "broken", SetParams.setParams().ex(10));
            assertEquals(cold, menu.getMenu(null, "double espresso", null, null, null, null, null, 0, 100));
            assertNotEquals("broken", redis.get(key));
        } finally {
            stats.setStatisticsEnabled(false);
        }
    }

    @Test
    void committedStockPriceAndCategoryChangesInvalidateCachedDetails() {
        var item = products.findBySlug("sea-salt-mocha").orElseThrow();
        var category = item.getCategory();
        var before = menu.getFeatured();
        assertEquals(before, menu.getFeatured());
        item.setStockQuantity(2);
        item.setPrice(new java.math.BigDecimal("321.00"));
        products.saveAndFlush(item);
        var updated = menu.getFeatured().stream().filter(m -> m.id().equals(item.getId())).findFirst().orElseThrow();
        assertEquals(2, updated.stockQuantity());
        assertEquals(item.getPrice(), updated.price());
        category.setName("New category title");
        categories.saveAndFlush(category);
        var renamed = menu.getFeatured().stream().filter(m -> m.id().equals(item.getId())).findFirst().orElseThrow();
        assertEquals(category.getName(), renamed.categoryName());
    }
}
