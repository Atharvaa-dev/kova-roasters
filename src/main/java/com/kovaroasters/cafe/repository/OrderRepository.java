package com.kovaroasters.cafe.repository;

import com.kovaroasters.cafe.entity.Order;
import com.kovaroasters.cafe.entity.enums.OrderStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrderRepository extends JpaRepository<Order, Long> {
    Optional<Order> findByOrderNumber(String orderNumber);
    List<Order> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<Order> findAllByOrderByCreatedAtDesc();
    List<Order> findByStatusOrderByCreatedAtDesc(OrderStatus status);
    boolean existsByUserId(Long userId);
    boolean existsByUserIdAndStatusNot(Long userId, OrderStatus status);
    long countByUserId(Long userId);

    @Query("""
        select count(o) > 0 from Order o
        join o.items oi
        where o.user.id = :userId
          and o.status = :status
          and oi.menuItem.id = :menuItemId
        """)
    boolean existsByUserIdAndStatusAndMenuItemId(
        @Param("userId") Long userId,
        @Param("status") OrderStatus status,
        @Param("menuItemId") Long menuItemId
    );
}
