package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.CafeDtos.MenuItemDto;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.MenuItemRepository;
import com.kovaroasters.cafe.repository.MenuStamp;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import redis.clients.jedis.RedisClient;
import redis.clients.jedis.exceptions.JedisException;
import redis.clients.jedis.params.SetParams;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

/** Reuse public product details only when the current database snapshot matches. */
@Component
public class MenuItemCache {
    private static final Logger log = LoggerFactory.getLogger(MenuItemCache.class);
    private static final int TTL_SECONDS = 300;
    private final MenuItemRepository menu;
    private final DtoMapper mapper;
    private final ObjectMapper json;
    private final Optional<RedisClient> redis;
    private final String prefix;
    private final Counter hits;
    private final Counter misses;
    private final Counter failures;
    private volatile long lastFailure = System.nanoTime() - TimeUnit.MINUTES.toNanos(1);

    record Entry(MenuStamp stamp, MenuItemDto item) {}

    public MenuItemCache(MenuItemRepository menu, DtoMapper mapper, ObjectMapper json,
                         Optional<RedisClient> redis, @Value("${kova.redis.namespace}") String namespace,
                         MeterRegistry metrics) {
        this.menu = menu;
        this.mapper = mapper;
        this.json = json;
        this.redis = redis;
        this.prefix = namespace + ":menu:v1:";
        hits = metrics.counter("kova.menu.cache.items", "result", "hit");
        misses = metrics.counter("kova.menu.cache.items", "result", "miss");
        failures = metrics.counter("kova.menu.cache.failures");
    }

    List<MenuItemDto> resolve(List<MenuStamp> rows) {
        if (rows.isEmpty()) return List.of();
        // Never publish data from a surrounding write transaction that might roll back.
        var client = redis.filter(r -> TransactionSynchronizationManager.isCurrentTransactionReadOnly()
            && System.nanoTime() - lastFailure >= TimeUnit.SECONDS.toNanos(10));
        Map<Long, MenuItemDto> items = new HashMap<>();
        if (client.isPresent()) {
            try {
                read(client.get(), rows, items);
                hits.increment(items.size());
                misses.increment(rows.size() - items.size());
            } catch (JedisException ex) {
                pause(ex);
                client = Optional.empty();
            }
        }
        var missing = rows.stream().filter(row -> !items.containsKey(row.id())).toList();
        if (!missing.isEmpty()) {
            var ids = missing.stream().map(MenuStamp::id).toList();
            menu.loadDetails(ids).forEach(item -> items.put(item.getId(), mapper.toMenuItemDto(item)));
            client.ifPresent(r -> write(r, missing, items));
        }
        return rows.stream().map(row -> items.get(row.id())).toList();
    }

    private void read(RedisClient client, List<MenuStamp> rows, Map<Long, MenuItemDto> items) {
        String[] keys = rows.stream().map(row -> prefix + row.id()).toArray(String[]::new);
        var values = client.mget(keys);
        for (int i = 0; i < values.size(); i++) {
            if (values.get(i) == null) continue;
            var row = rows.get(i);
            try {
                Entry entry = json.readValue(values.get(i), Entry.class);
                if (entry != null && row.equals(entry.stamp()) && entry.item() != null
                        && row.id().equals(entry.item().id())) {
                    items.put(row.id(), entry.item());
                }
            } catch (JacksonException malformed) {
                log.debug("Rebuilding invalid menu cache entry for item {}", row.id());
            }
        }
    }

    private void write(RedisClient client, List<MenuStamp> rows, Map<Long, MenuItemDto> items) {
        try (var pipeline = client.pipelined()) {
            for (var row : rows) {
                var value = json.writeValueAsString(new Entry(row, items.get(row.id())));
                pipeline.set(prefix + row.id(), value, SetParams.setParams().ex(TTL_SECONDS));
            }
            pipeline.sync();
        } catch (JedisException | JacksonException ex) {
            pause(ex);
        }
    }

    private void pause(RuntimeException ex) {
        failures.increment();
        lastFailure = System.nanoTime();
        log.warn("Menu cache unavailable ({}). Using the database for 10 seconds.", ex.getClass().getSimpleName());
    }
}
