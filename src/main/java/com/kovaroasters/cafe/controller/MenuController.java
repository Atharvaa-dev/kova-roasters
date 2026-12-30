package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.service.MenuService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Menu & pricing", description = "Public catalogue and customization prices in Indian rupees.")
@RestController
@RequestMapping("/api/v1")
public class MenuController {

    private final MenuService menuService;

    public MenuController(MenuService menuService) {
        this.menuService = menuService;
    }

    @Operation(summary = "List categories with item counts")
    @GetMapping("/categories")
    public List<CategoryDto> categories() {
        return menuService.getCategories();
    }

    @Operation(summary = "Search and filter the menu",
        description = "Filter by category slug or dietary tag. Search names, descriptions, tasting notes and categories. Pages start at 0 and contain up to 100 items.")
    @GetMapping("/menu")
    public PageResponse<MenuItemDto> menu(
        @RequestParam(required = false) String category,
        @RequestParam(required = false) String q,
        @RequestParam(required = false) String dietary,
        @RequestParam(required = false) Boolean iced,
        @RequestParam(required = false) Boolean bestseller,
        @RequestParam(required = false) Boolean caffeineFree,
        @Parameter(schema = @io.swagger.v3.oas.annotations.media.Schema(
            allowableValues = {"featured", "price_asc", "price_desc", "rating"}))
        @RequestParam(defaultValue = "featured") String sort,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "30") int size
    ) {
        return menuService.getMenu(category, q, dietary, iced, bestseller, caffeineFree, sort, page, size);
    }

    @Operation(summary = "List featured menu items")
    @GetMapping("/menu/featured")
    public List<MenuItemDto> featured() {
        return menuService.getFeatured();
    }

    @Operation(summary = "List available customizations and price adjustments")
    @GetMapping("/menu/options")
    public OptionsCatalogDto options() {
        return menuService.getOptions();
    }

    @Operation(summary = "Get a menu item and suggested pairings",
        description = "Use the slug from a menu result, such as `sea-salt-mocha`. The response includes the numeric ID needed for a price quote.")
    @ApiErrors({404})
    @GetMapping("/menu/{slug}")
    public MenuItemDto bySlug(@Parameter(example = "sea-salt-mocha") @PathVariable String slug) {
        return menuService.getBySlug(slug);
    }

    @Operation(summary = "Quote a customized item",
        description = "Use an ID from the menu and keys from `GET /api/v1/menu/options`. The quote checks the requested quantity without reserving stock or modifying a cart.")
    @ApiErrors({404})
    @PostMapping("/menu/{menuItemId}/quote")
    public PriceQuoteResponse quote(
        @Parameter(description = "Numeric ID returned by a menu lookup") @PathVariable Long menuItemId,
        @Valid @RequestBody PriceQuoteRequest request
    ) {
        return menuService.quote(menuItemId, request);
    }
}
