package com.kovaroasters.cafe.repository;

import com.kovaroasters.cafe.entity.Reservation;
import com.kovaroasters.cafe.entity.enums.ReservationStatus;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {
    boolean existsByReservationCode(String reservationCode);
    List<Reservation> findByUserIdOrderByReservationDateDescTimeSlotDesc(Long userId);
    List<Reservation> findAllByOrderByReservationDateDescTimeSlotDesc();
    List<Reservation> findByStatusOrderByReservationDateDescTimeSlotDesc(ReservationStatus status);
    boolean existsByUserId(Long userId);
    long countByUserIdAndStatusIn(Long userId, Collection<ReservationStatus> statuses);
    long countByStatusIn(Collection<ReservationStatus> statuses);

    interface SlotOccupancy {
        LocalTime getTimeSlot();
        String getTableCode();
        long getSeats();
    }

    @Query("""
        select r.timeSlot as timeSlot, r.tableCode as tableCode, sum(r.partySize) as seats from Reservation r
        where r.reservationDate = :date and r.status in :activeStatuses
        group by r.timeSlot, r.tableCode
        """)
    List<SlotOccupancy> occupancyForDate(
        @Param("date") LocalDate date,
        @Param("activeStatuses") Collection<ReservationStatus> activeStatuses
    );

    // The unique key and write lock serialize creators until the enclosing transaction ends.
    @Modifying
    @Query(value = """
        INSERT INTO reservation_slot_locks (starts_at, revision) VALUES (:start, 1)
        ON DUPLICATE KEY UPDATE revision = revision + 1
        """, nativeQuery = true)
    void lockSlot(@Param("start") LocalDateTime start);

    @Query("""
        select r.user.id from Reservation r
        where r.reservationDate = :date and r.timeSlot = :slot and r.status in :statuses
          and (r.user.id = :userId or r.tableCode = :tableCode)
        """)
    List<Long> conflictingOwners(@Param("date") LocalDate date, @Param("slot") LocalTime slot,
        @Param("statuses") Collection<ReservationStatus> statuses, @Param("userId") Long userId,
        @Param("tableCode") String tableCode);

    @Query("""
        select coalesce(sum(r.partySize), 0) from Reservation r
        where r.reservationDate = :date
          and r.timeSlot = :slot
          and r.status in :activeStatuses
        """)
    int sumActiveSeatsForSlot(
        @Param("date") LocalDate date,
        @Param("slot") LocalTime slot,
        @Param("activeStatuses") Collection<ReservationStatus> activeStatuses
    );
}
