package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.config.AppProperties;
import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.entity.Reservation;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.entity.enums.ReservationStatus;
import com.kovaroasters.cafe.exception.ApiExceptions.*;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.ReservationRepository;
import com.kovaroasters.cafe.repository.ReservationRepository.SlotOccupancy;
import com.kovaroasters.cafe.security.CurrentUserService;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReservationService {

    public static final List<String> TIME_SLOTS = List.of(
        "08:00", "09:30", "11:00", "12:30", "14:00", "16:00", "18:00", "19:30", "21:00"
    );
    public static final List<ReservationStatus> ACTIVE_STATUSES = List.of(
        ReservationStatus.PENDING, ReservationStatus.CONFIRMED, ReservationStatus.SEATED
    );

    private final AtomicInteger seq = new AtomicInteger(4120);

    private final ReservationRepository reservationRepo;
    private final CurrentUserService currentUserService;
    private final AppProperties props;
    private final DtoMapper mapper;
    private final NotificationService notificationService;

    public ReservationService(ReservationRepository reservationRepo, CurrentUserService currentUserService,
                              AppProperties props, DtoMapper mapper, NotificationService notificationService) {
        this.reservationRepo = reservationRepo;
        this.currentUserService = currentUserService;
        this.props = props;
        this.mapper = mapper;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public AvailabilityResponse getAvailability(LocalDate date) {
        int cap = props.getReservation().getMaxCapacityPerSlot();
        Map<LocalTime, List<SlotOccupancy>> occupancy = reservationRepo.occupancyForDate(date, ACTIVE_STATUSES)
            .stream().collect(Collectors.groupingBy(SlotOccupancy::getTimeSlot));
        List<SlotAvailabilityDto> slots = TIME_SLOTS.stream().map(slotStr -> {
            var groups = occupancy.getOrDefault(LocalTime.parse(slotStr), List.of());
            long used = groups.stream().mapToLong(SlotOccupancy::getSeats).sum();
            int remaining = (int) Math.max(0, cap - used);
            var taken = groups.stream().map(SlotOccupancy::getTableCode)
                .filter(Objects::nonNull).sorted().toList();
            return new SlotAvailabilityDto(slotStr, remaining, remaining > 0, taken);
        }).toList();
        return new AvailabilityResponse(date, cap, slots);
    }

    @Transactional(readOnly = true)
    public List<ReservationDto> mine() {
        User u = currentUserService.requireCurrentUser();
        return reservationRepo.findByUserIdOrderByReservationDateDescTimeSlotDesc(u.getId()).stream()
            .map(mapper::toReservationDto).toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ReservationDto create(CreateReservationRequest req) {
        User u = currentUserService.requireCurrentUser();
        if (req.reservationDate().isBefore(LocalDate.now())) {
            throw new BadRequestException("Reservation date cannot be in the past.");
        }
        if (!TIME_SLOTS.contains(req.timeSlot())) {
            throw new BadRequestException("Unsupported time slot: " + req.timeSlot());
        }
        LocalTime slot = LocalTime.parse(req.timeSlot());
        if (req.reservationDate().isEqual(LocalDate.now()) && !slot.isAfter(LocalTime.now())) {
            throw new BadRequestException("Please choose an upcoming time slot for today.");
        }
        String table = CafeTables.requestedTable(req.tableCode(), req.notes(), req.seatingZone(), req.partySize());
        // READ_COMMITTED sees bookings committed while waiting, even after the user lookup.
        reservationRepo.lockSlot(req.reservationDate().atTime(slot));
        var conflicts = reservationRepo.conflictingOwners(req.reservationDate(), slot, ACTIVE_STATUSES, u.getId(), table);
        if (conflicts.contains(u.getId())) {
            throw new ConflictException("You already have a reservation at this time. Choose another slot.");
        }
        if (!conflicts.isEmpty()) {
            throw new ConflictException("Table " + table + " is already reserved. Choose another table or time.");
        }
        int cap = props.getReservation().getMaxCapacityPerSlot();
        int used = reservationRepo.sumActiveSeatsForSlot(req.reservationDate(), slot, ACTIVE_STATUSES);
        if (used + req.partySize() > cap) {
            throw new ConflictException("Only " + Math.max(0, cap - used) + " seats remaining for " + req.timeSlot() + ".");
        }
        Reservation r = new Reservation();
        r.setReservationCode(generateReservationCode());
        r.setUser(u);
        r.setGuestName((req.guestName() == null || req.guestName().isBlank()) ? u.getName() : req.guestName().trim());
        r.setGuestPhone(req.guestPhone().trim());
        r.setReservationDate(req.reservationDate());
        r.setTimeSlot(slot);
        r.setTableCode(table);
        r.setPartySize(req.partySize());
        r.setSeatingZone(req.seatingZone());
        r.setOccasion(req.occasion() == null ? "" : req.occasion().trim());
        r.setNotes(req.notes() == null ? "" : req.notes().trim());
        r.setStatus(ReservationStatus.PENDING);
        Reservation saved = reservationRepo.save(r);
        notificationService.notifyInApp(
            u.getId(),
            "Table request received: " + saved.getReservationCode(),
            "Requested " + saved.getPartySize() + " guests on " + saved.getReservationDate() + " at " + req.timeSlot() + "."
        );
        return mapper.toReservationDto(saved);
    }

    @Transactional
    public ReservationDto cancel(Long id) {
        User u = currentUserService.requireCurrentUser();
        Reservation r = reservationRepo.findById(id)
            .orElseThrow(() -> new NotFoundException("Reservation not found."));
        if (!r.getUser().getId().equals(u.getId()) && !currentUserService.isAdmin(u)) {
            throw new ForbiddenException("You cannot cancel this reservation.");
        }
        if (!r.getStatus().canTransitionTo(ReservationStatus.CANCELLED)) {
            throw new ConflictException("This reservation can no longer be cancelled.");
        }
        r.setStatus(ReservationStatus.CANCELLED);
        Reservation saved = reservationRepo.save(r);
        notificationService.notifyInApp(
            saved.getUser().getId(),
            "Reservation cancelled: " + saved.getReservationCode(),
            "Your seats for " + saved.getReservationDate() + " have been released."
        );
        return mapper.toReservationDto(saved);
    }

    private String generateReservationCode() {
        String candidate;
        do {
            candidate = "RSV-" + seq.incrementAndGet();
        } while (reservationRepo.existsByReservationCode(candidate));
        return candidate;
    }
}
