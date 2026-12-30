package com.kovaroasters.cafe.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

import com.kovaroasters.cafe.entity.Category;
import com.kovaroasters.cafe.entity.MenuItem;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.MenuItemRepository;
import com.kovaroasters.cafe.repository.MenuStamp;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import redis.clients.jedis.RedisClient;
import redis.clients.jedis.exceptions.JedisConnectionException;
import tools.jackson.databind.json.JsonMapper;

class MenuItemCacheTest {
    private final RedisClient redis = mock(RedisClient.class);
    private final MenuItemRepository menu = mock(MenuItemRepository.class);
    private final DtoMapper mapper = new DtoMapper(null, null);
    private final SimpleMeterRegistry metrics = new SimpleMeterRegistry();
    private final MenuItemCache cache = new MenuItemCache(menu, mapper, JsonMapper.builder().build(),
        Optional.of(redis), "test", metrics);
    private final List<MenuStamp> rows = List.of(new MenuStamp(1L, 0L, Instant.EPOCH, 2L, "hot", "Hot"));

    private MenuItem product() {
        var item = new MenuItem();
        item.setId(1L);
        item.setCategory(new Category("Hot", "hot", "", 1));
        item.getCategory().setId(2L);
        when(menu.loadDetails(List.of(1L))).thenReturn(List.of(item));
        return item;
    }

    @Test
    void cacheOutageFallsBackAndTemporarilySkipsRetries() {
        var expected = List.of(mapper.toMenuItemDto(product()));
        when(redis.mget("test:menu:v1:1")).thenThrow(new JedisConnectionException("offline"));
        TransactionSynchronizationManager.setCurrentTransactionReadOnly(true);
        try {
            assertEquals(expected, cache.resolve(rows));
            assertEquals(expected, cache.resolve(rows));
            verify(redis, times(1)).mget("test:menu:v1:1");
            verifyNoMoreInteractions(redis);
            assertEquals(1, metrics.get("kova.menu.cache.failures").counter().count());
            assertEquals(0, metrics.get("kova.menu.cache.items").tag("result", "miss").counter().count());
        } finally {
            TransactionSynchronizationManager.setCurrentTransactionReadOnly(false);
        }
    }

    @Test
    void skipsRedisOutsideReadOnlyTransactions() {
        assertEquals(List.of(mapper.toMenuItemDto(product())), cache.resolve(rows));
        verifyNoInteractions(redis);
    }
}
