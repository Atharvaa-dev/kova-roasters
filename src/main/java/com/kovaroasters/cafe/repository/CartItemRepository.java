package com.kovaroasters.cafe.repository;

import com.kovaroasters.cafe.entity.CartItem;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CartItemRepository extends JpaRepository<CartItem, Long> {
    // A user row exists even when their cart is empty. All cart writers take this lock first.
    @Query(value = "SELECT id FROM users WHERE id = :userId FOR UPDATE", nativeQuery = true)
    Long lockOwner(@Param("userId") Long userId);

    @Query("select distinct c.menuItem.id from CartItem c where c.user.id = :userId order by c.menuItem.id")
    List<Long> orderedMenuIds(@Param("userId") Long userId);

    List<CartItem> findByUserIdOrderByIdAsc(Long userId);
    Optional<CartItem> findByUserIdAndMenuItemIdAndOptionsHash(Long userId, Long menuItemId, String optionsHash);
    void deleteByUserId(Long userId);
    void deleteByMenuItemId(Long menuItemId);
}
