package com.kovaroasters.cafe.integration;

import static org.junit.jupiter.api.Assertions.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "management.server.port=0",
    "spring.datasource.url=jdbc:h2:mem:kova_monitor_test;MODE=MySQL;DB_CLOSE_DELAY=-1"
})
@ActiveProfiles("demo")
class MonitoringIntegrationTest {
    @Value("${local.server.port}") int site;
    @Value("${local.management.port}") int management;
    private final HttpClient client = HttpClient.newHttpClient();

    private HttpResponse<String> get(int port, String path) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
            .timeout(Duration.ofSeconds(10)).build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void healthIsMinimalAndOnlyAvailableOnManagementPort() throws Exception {
        assertNotEquals(site, management);
        for (String path : new String[]{"/actuator/health", "/actuator/health/liveness", "/actuator/health/readiness"}) {
            var health = get(management, path);
            assertEquals(200, health.statusCode(), path);
            var body = JsonMapper.builder().build().readTree(health.body());
            assertEquals("UP", body.path("status").asString());
            assertFalse(body.has("components") || body.has("details"));
        }
        assertEquals(200, get(site, "/api/v1/health").statusCode());
        assertTrue(get(site, "/actuator/prometheus").statusCode() >= 400);
        assertTrue(get(management, "/actuator/env").statusCode() >= 400);
    }

    @Test
    void scrapeIncludesBoundedMetricsAndNoCustomerInput() throws Exception {
        assertEquals(200, get(site, "/api/v1/menu?q=private-test-search").statusCode());
        var scrape = get(management, "/actuator/prometheus");
        assertEquals(200, scrape.statusCode());
        String metrics = scrape.body();
        assertTrue(metrics.contains("kova_database_up 1"));
        assertTrue(metrics.contains("kova_menu_cache_items_total"));
        assertTrue(metrics.contains("http_server_requests_seconds_bucket"));
        assertTrue(metrics.contains("uri=\"/api/v1/menu\""));
        assertFalse(metrics.contains("private-test-search"));
    }
}
