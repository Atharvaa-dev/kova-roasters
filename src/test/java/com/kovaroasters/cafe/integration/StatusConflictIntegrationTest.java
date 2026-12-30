package com.kovaroasters.cafe.integration;

import static org.junit.jupiter.api.Assertions.assertThrows;

import com.kovaroasters.cafe.entity.Order;
import com.kovaroasters.cafe.entity.Reservation;
import com.kovaroasters.cafe.entity.enums.OrderStatus;
import com.kovaroasters.cafe.entity.enums.ReservationStatus;
import com.kovaroasters.cafe.repository.OrderRepository;
import com.kovaroasters.cafe.repository.ReservationRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
@Transactional
class StatusConflictIntegrationTest {
    @Autowired private OrderRepository orders;
    @Autowired private ReservationRepository reservations;
    @Autowired private EntityManager entityManager;

    @Test
    void staleCancellationCannotOverwriteConfirmedOrder() {
        Order stale = orders.findByStatusOrderByCreatedAtDesc(OrderStatus.PLACED).get(0);
        entityManager.clear();
        Order current = orders.findById(stale.getId()).orElseThrow();
        current.setStatus(OrderStatus.CONFIRMED);
        orders.flush();

        stale.setStatus(OrderStatus.CANCELLED);
        assertThrows(OptimisticLockingFailureException.class, () -> orders.saveAndFlush(stale));
    }

    @Test
    void staleCancellationCannotOverwriteSeatedReservation() {
        Reservation stale = reservations.findByStatusOrderByReservationDateDescTimeSlotDesc(
            ReservationStatus.CONFIRMED).get(0);
        entityManager.clear();
        Reservation current = reservations.findById(stale.getId()).orElseThrow();
        current.setStatus(ReservationStatus.SEATED);
        reservations.flush();

        stale.setStatus(ReservationStatus.CANCELLED);
        assertThrows(OptimisticLockingFailureException.class, () -> reservations.saveAndFlush(stale));
    }
}
