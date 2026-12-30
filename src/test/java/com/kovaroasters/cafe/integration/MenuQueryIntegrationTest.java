package com.kovaroasters.cafe.integration;

import static org.junit.jupiter.api.Assertions.*;

import com.kovaroasters.cafe.dto.CafeDtos.CategoryDto;
import com.kovaroasters.cafe.dto.CafeDtos.MenuItemDto;
import com.kovaroasters.cafe.exception.ApiExceptions.BadRequestException;
import com.kovaroasters.cafe.service.MenuService;
import jakarta.persistence.EntityManagerFactory;
import java.util.Comparator;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class MenuQueryIntegrationTest {
    @Autowired MenuService menu;
    @Autowired EntityManagerFactory emf;

    @Test
    void combinesSearchTagAndFlagsWithoutDuplicatingItems() {
        var page = menu.getMenu("COLD-BREW", "  orange PEEL ", " vegan ", true, true, false, null, 0, 10);
        assertEquals(1, page.totalElements());
        assertEquals("citrus-cold-brew", page.content().get(0).slug());
        var empty = menu.getMenu(null, "___", null, null, null, null, null, 0, 100);
        assertTrue(empty.content().isEmpty());
        assertEquals(1, empty.totalPages());
    }

    @Test
    void paginatesWithStablePriceTiesAndBounds() {
        var full = menu.getMenu("all", null, null, false, false, null, "price_desc", -1, 200);
        assertEquals(100, full.size());
        assertEquals(0, full.page());
        var sorted = full.content().stream().sorted(Comparator.comparing(MenuItemDto::price)
            .reversed().thenComparing(MenuItemDto::id)).toList();
        assertEquals(sorted, full.content());
        var second = menu.getMenu(null, null, null, null, null, null, "price_desc", 1, 6);
        assertEquals(sorted.subList(6, 12), second.content());
        assertEquals(full.totalElements(), second.totalElements());
        assertThrows(BadRequestException.class, () ->
            menu.getMenu(null, null, null, null, null, null, null, Integer.MAX_VALUE, 100));
    }

    @Test
    void categoryCountsAndPagesHaveBoundedSqlCost() {
        var stats = emf.unwrap(SessionFactory.class).getStatistics();
        boolean previous = stats.isStatisticsEnabled();
        stats.setStatisticsEnabled(true);
        try {
            long start = stats.getPrepareStatementCount();
            var categories = menu.getCategories();
            assertEquals(1, stats.getPrepareStatementCount() - start);
            var page = menu.getMenu(null, null, null, null, null, null, null, 0, 30);
            assertEquals(categories.stream().mapToLong(CategoryDto::itemCount).sum(), page.totalElements());
            assertTrue(stats.getPrepareStatementCount() - start <= 4, "At most three more queries for a page");
        } finally {
            stats.setStatisticsEnabled(previous);
        }
    }

    @Test
    void limitsSuggestionsToAvailableItemsInOtherCategories() {
        var product = menu.getBySlug("sea-salt-mocha");
        assertEquals(3, product.pairings().size());
        assertTrue(product.pairings().stream()
            .allMatch(item -> item.available() && !item.categoryId().equals(product.categoryId())));
        assertTrue(menu.getFeatured().stream().allMatch(MenuItemDto::bestseller));
    }
}
