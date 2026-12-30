package com.kovaroasters.cafe.repository;

import com.kovaroasters.cafe.entity.RewardItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RewardItemRepository extends JpaRepository<RewardItem, Long> {
    List<RewardItem> findByActiveTrueOrderByPointsCostAsc();
    List<RewardItem> findAllByOrderByPointsCostAsc();
    boolean existsByCodeIgnoreCase(String code);
}
