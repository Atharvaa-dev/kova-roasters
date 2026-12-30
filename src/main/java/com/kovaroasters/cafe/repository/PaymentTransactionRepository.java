package com.kovaroasters.cafe.repository;

import com.kovaroasters.cafe.entity.PaymentTransaction;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {
    Optional<PaymentTransaction> findByProviderOrderId(String providerOrderId);
}
