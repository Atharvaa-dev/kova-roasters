package com.kovaroasters.cafe.config;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.binder.MeterBinder;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.health.actuate.endpoint.HealthEndpoint;
import org.springframework.boot.health.contributor.Status;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class MonitoringConfig {
    @Bean
    MeterBinder databaseHealthMetric(ObjectProvider<HealthEndpoint> health) {
        return registry -> Gauge.builder("kova.database.up", () -> {
            var db = health.getObject().healthForPath("db");
            return db != null && Status.UP.equals(db.getStatus()) ? 1 : 0;
        }).description("Database connectivity reported by Actuator at scrape time").register(registry);
    }
}
