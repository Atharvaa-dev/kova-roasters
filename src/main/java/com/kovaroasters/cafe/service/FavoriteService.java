package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.CafeDtos.FavoriteToggleResponse;
import com.kovaroasters.cafe.dto.CafeDtos.MenuItemDto;
import com.kovaroasters.cafe.entity.Favorite;
import com.kovaroasters.cafe.entity.MenuItem;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.exception.ApiExceptions.NotFoundException;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.FavoriteRepository;
import com.kovaroasters.cafe.repository.MenuItemRepository;
import com.kovaroasters.cafe.security.CurrentUserService;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FavoriteService {

    private final FavoriteRepository favoriteRepo;
    private final MenuItemRepository menuRepo;
    private final CurrentUserService currentUserService;
    private final DtoMapper mapper;

    public FavoriteService(FavoriteRepository favoriteRepo, MenuItemRepository menuRepo,
                           CurrentUserService currentUserService, DtoMapper mapper) {
        this.favoriteRepo = favoriteRepo;
        this.menuRepo = menuRepo;
        this.currentUserService = currentUserService;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public List<MenuItemDto> listMine() {
        User u = currentUserService.requireCurrentUser();
        return favoriteRepo.findByUserIdOrderByCreatedAtDesc(u.getId()).stream()
            .map(f -> mapper.toMenuItemDto(f.getMenuItem())).toList();
    }

    @Transactional
    public FavoriteToggleResponse toggle(Long menuItemId) {
        User u = currentUserService.requireCurrentUser();
        MenuItem m = menuRepo.findById(menuItemId)
            .orElseThrow(() -> new NotFoundException("Menu item not found."));
        Optional<Favorite> existing = favoriteRepo.findByUserIdAndMenuItemId(u.getId(), menuItemId);
        if (existing.isPresent()) {
            favoriteRepo.delete(existing.get());
            return new FavoriteToggleResponse(menuItemId, false);
        }
        favoriteRepo.save(new Favorite(u, m));
        return new FavoriteToggleResponse(menuItemId, true);
    }
}
