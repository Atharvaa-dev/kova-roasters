package com.kovaroasters.cafe.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

/** A database lock target, independent of the number of reservations in the slot. */
@Entity
@Table(name = "reservation_slot_locks")
public class ReservationSlotLock {
    @Id
    private LocalDateTime startsAt;
    private long revision;
}
