package com.kovaroasters.cafe.repository;

import com.kovaroasters.cafe.entity.OrderItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {
    List<OrderItem> findByMenuItemId(Long menuItemId);
}
