package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.CafeDtos.FavoriteToggleResponse;
import com.kovaroasters.cafe.dto.CafeDtos.MenuItemDto;
import com.kovaroasters.cafe.service.FavoriteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Favorites", description = "Save menu items for later.")
@SecurityRequirement(name = "bearerAuth")
@RestController
@RequestMapping("/api/v1/favorites")
public class FavoriteController {

    private final FavoriteService favoriteService;

    public FavoriteController(FavoriteService favoriteService) {
        this.favoriteService = favoriteService;
    }

    @Operation(summary = "List my favorite items")
    @GetMapping
    public List<MenuItemDto> list() {
        return favoriteService.listMine();
    }

    @Operation(summary = "Add or remove a favorite")
    @ApiErrors({404})
    @PostMapping("/{menuItemId}/toggle")
    public FavoriteToggleResponse toggle(@PathVariable Long menuItemId) {
        return favoriteService.toggle(menuItemId);
    }
}
