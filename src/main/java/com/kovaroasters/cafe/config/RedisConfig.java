package com.kovaroasters.cafe.config;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.binder.MeterBinder;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import redis.clients.jedis.ConnectionPoolConfig;
import redis.clients.jedis.DefaultJedisClientConfig;
import redis.clients.jedis.RedisClient;
import redis.clients.jedis.exceptions.JedisException;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "kova.redis.enabled", havingValue = "true")
public class RedisConfig {
    // A failed cache probe must not take the MySQL-backed storefront out of service.
    @Bean
    MeterBinder redisHealthMetric(RedisClient client) {
        return registry -> Gauge.builder("kova.redis.up", () -> {
            try {
                return "PONG".equals(client.ping()) ? 1 : 0;
            } catch (JedisException unavailable) {
                return 0;
            }
        }).description("Redis connectivity at scrape time").register(registry);
    }

    @Bean(destroyMethod = "close")
    RedisClient menuRedisClient(@Value("${kova.redis.host}") String host,
                                @Value("${kova.redis.port}") int port,
                                @Value("${kova.redis.password}") String password) {
        var pool = new ConnectionPoolConfig();
        pool.setMaxTotal(8);
        pool.setMaxWait(Duration.ofMillis(50));
        var config = DefaultJedisClientConfig.builder()
            .connectionTimeoutMillis(150).socketTimeoutMillis(150);
        if (!password.isBlank()) config.password(password);
        return RedisClient.builder().hostAndPort(host, port)
            .clientConfig(config.build()).poolConfig(pool).build();
    }
}
