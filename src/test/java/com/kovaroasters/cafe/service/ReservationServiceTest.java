package com.kovaroasters.cafe.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.kovaroasters.cafe.config.AppProperties;
import com.kovaroasters.cafe.dto.CafeDtos.CreateReservationRequest;
import com.kovaroasters.cafe.entity.Reservation;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.entity.enums.ReservationStatus;
import com.kovaroasters.cafe.entity.enums.SeatingZone;
import com.kovaroasters.cafe.exception.ApiExceptions.BadRequestException;
import com.kovaroasters.cafe.exception.ApiExceptions.ConflictException;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.OrderRepository;
import com.kovaroasters.cafe.repository.ReservationRepository;
import com.kovaroasters.cafe.security.CurrentUserService;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ReservationServiceTest {

    @Mock private ReservationRepository reservationRepo;
    @Mock private CurrentUserService currentUserService;
    @Mock private OrderRepository orderRepo;
    @Mock private NotificationService notificationService;
    private ReservationService service;

    @BeforeEach
    void setUp() {
        AppProperties props = new AppProperties();
        props.getReservation().setMaxCapacityPerSlot(20);
        DtoMapper mapper = new DtoMapper(new CustomizationPricingService(), orderRepo);
        service = new ReservationService(reservationRepo, currentUserService, props, mapper, notificationService);
    }

    @Test
    void loadsAllSlotsWithOneQueryAndHandlesEmptyAndFullSlots() {
        LocalDate date = LocalDate.of(2031, 6, 3);
        var fullSlot = mock(ReservationRepository.SlotOccupancy.class);
        when(fullSlot.getTimeSlot()).thenReturn(LocalTime.of(11, 0));
        when(fullSlot.getSeats()).thenReturn(20L);
        when(reservationRepo.occupancyForDate(date, ReservationService.ACTIVE_STATUSES))
            .thenReturn(List.of(fullSlot));

        var slots = service.getAvailability(date).slots();
        assertEquals(ReservationService.TIME_SLOTS.size(), slots.size());
        assertEquals("08:00", slots.get(0).timeSlot());
        assertEquals(20, slots.get(0).remainingSeats());
        assertTrue(slots.get(0).available());
        assertEquals("11:00", slots.get(2).timeSlot());
        assertEquals(0, slots.get(2).remainingSeats());
        assertFalse(slots.get(2).available());
        verify(reservationRepo, only()).occupancyForDate(date, ReservationService.ACTIVE_STATUSES);
    }

    @Test
    void rejectsOverbookingWhenSeatsExceedCapacity() {
        User u = new User();
        u.setId(2L);
        u.setName("Tara");
        when(currentUserService.requireCurrentUser()).thenReturn(u);
        when(reservationRepo.sumActiveSeatsForSlot(any(), any(), any())).thenReturn(16);

        CreateReservationRequest req = new CreateReservationRequest(
            "Tara", "9820012345", LocalDate.now().plusDays(1), "11:00", 5,
            SeatingZone.WINDOW_SEAFACE, "", ""
        );
        assertThrows(ConflictException.class, () -> service.create(req));
    }

    @Test
    void acceptsBookingWithinRemainingCapacity() {
        User u = new User();
        u.setId(2L);
        u.setName("Tara");
        when(currentUserService.requireCurrentUser()).thenReturn(u);
        when(reservationRepo.sumActiveSeatsForSlot(any(), any(), any())).thenReturn(16);
        when(reservationRepo.save(any(Reservation.class))).thenAnswer(inv -> {
            Reservation r = inv.getArgument(0);
            r.setId(99L);
            return r;
        });

        CreateReservationRequest req = new CreateReservationRequest(
            "Tara", "9820012345", LocalDate.now().plusDays(1), "11:00", 4,
            SeatingZone.COFFEE_BAR, "", ""
        );
        var created = service.create(req);
        assertEquals(4, created.partySize());
        assertTrue(created.reservationCode().startsWith("RSV-"));
    }

    @Test
    void rejectsPastReservationDate() {
        User u = new User();
        u.setId(2L);
        when(currentUserService.requireCurrentUser()).thenReturn(u);

        CreateReservationRequest req = new CreateReservationRequest(
            "Tara", "9820012345", LocalDate.now().minusDays(1), "11:00", 2,
            SeatingZone.QUIET_BOOTH, "", ""
        );
        assertThrows(BadRequestException.class, () -> service.create(req));
    }

    @ParameterizedTest
    @EnumSource(value = ReservationStatus.class, names = {"SEATED", "COMPLETED", "CANCELLED"})
    void refusesCancellationAfterSeatingOrClosing(ReservationStatus status) {
        User guest = new User();
        guest.setId(2L);
        Reservation booking = new Reservation();
        booking.setUser(guest);
        booking.setStatus(status);
        booking.setTimeSlot(LocalTime.of(11, 0));
        when(currentUserService.requireCurrentUser()).thenReturn(guest);
        when(reservationRepo.findById(7L)).thenReturn(Optional.of(booking));

        assertThrows(ConflictException.class, () -> service.cancel(7L));
        assertEquals(status, booking.getStatus());
        verify(reservationRepo, never()).save(any());
        verifyNoInteractions(notificationService);
    }
}
