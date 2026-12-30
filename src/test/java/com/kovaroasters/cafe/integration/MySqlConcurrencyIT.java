package com.kovaroasters.cafe.integration;

import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** Explicit opt-in only. Never run inventory-changing tests on the storefront database. */
@ActiveProfiles(value = "mysql", inheritProfiles = false)
class MySqlConcurrencyIT extends ConcurrencyIntegrationTest {
    @DynamicPropertySource
    static void useScratchDatabase(DynamicPropertyRegistry properties) {
        String database = System.getenv("KOVA_RACE_DATABASE");
        if (database == null || !database.matches("kova_race_[0-9a-f]{32}")) {
            throw new IllegalStateException("Run the MySQL concurrency tests with a fresh scratch schema.");
        }
        properties.add("spring.datasource.url", () -> "jdbc:mysql://127.0.0.1:3317/" + database
            + "?sslMode=REQUIRED&connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true");
        properties.add("kova.seed.enabled", () -> true);
        properties.add("kova.redis.namespace", () -> database);
    }
}
