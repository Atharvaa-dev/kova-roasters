package com.kovaroasters.cafe.repository;

import com.kovaroasters.cafe.entity.LoyaltyTransaction;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LoyaltyTransactionRepository extends JpaRepository<LoyaltyTransaction, Long> {
    boolean existsByReferenceKey(String referenceKey);
    List<LoyaltyTransaction> findByUserIdOrderByCreatedAtDesc(Long userId);
    void deleteByUserId(Long userId);

    @Query("select coalesce(sum(t.points), 0) from LoyaltyTransaction t where t.user.id = :userId")
    int sumPointsByUserId(@Param("userId") Long userId);

    @Query("select coalesce(sum(t.points), 0) from LoyaltyTransaction t where t.user.id = :userId and t.points > 0")
    int sumEarnedPointsByUserId(@Param("userId") Long userId);
}
