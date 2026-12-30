package com.kovaroasters.cafe.repository;

import com.kovaroasters.cafe.entity.Favorite;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FavoriteRepository extends JpaRepository<Favorite, Long> {
    List<Favorite> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<Favorite> findByUserIdAndMenuItemId(Long userId, Long menuItemId);
    long countByUserId(Long userId);
    void deleteByUserId(Long userId);
    void deleteByMenuItemId(Long menuItemId);
}
