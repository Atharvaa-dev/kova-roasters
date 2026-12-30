package com.kovaroasters.cafe.repository;

import com.kovaroasters.cafe.entity.InventoryItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface InventoryItemRepository extends JpaRepository<InventoryItem, Long> {
    boolean existsBySkuIgnoreCase(String sku);
    List<InventoryItem> findAllByOrderByNameAsc();

    @Query("select count(i) from InventoryItem i where i.currentStock <= i.minThreshold")
    long countLowStock();
}
