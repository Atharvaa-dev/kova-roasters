package com.kovaroasters.cafe.repository;

import com.kovaroasters.cafe.entity.Review;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReviewRepository extends JpaRepository<Review, Long> {
    List<Review> findByMenuItemIdOrderByCreatedAtDesc(Long menuItemId);
    Optional<Review> findByMenuItemIdAndUserId(Long menuItemId, Long userId);
    List<Review> deleteByUserId(Long userId);
    void deleteByMenuItemId(Long menuItemId);
}
