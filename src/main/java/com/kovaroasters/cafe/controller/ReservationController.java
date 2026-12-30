package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.service.ReservationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Reservations", description = "Check seat availability before requesting a booking.")
@RestController
@RequestMapping("/api/v1/reservations")
public class ReservationController {

    private final ReservationService reservationService;

    public ReservationController(ReservationService reservationService) {
        this.reservationService = reservationService;
    }

    @Operation(summary = "Check remaining seats for a date",
        description = "Use a date in YYYY-MM-DD format. Capacity is shared across the café for each time slot.")
    @GetMapping("/availability")
    public AvailabilityResponse availability(
        @Parameter(description = "Café date in YYYY-MM-DD format")
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return reservationService.getAvailability(date);
    }

    @Operation(summary = "List my reservations")
    @SecurityRequirement(name = "bearerAuth")
    @GetMapping("/mine")
    public List<ReservationDto> mine() {
        return reservationService.mine();
    }

    @Operation(summary = "Request a table",
        description = "Choose an upcoming slot. One active request per account and slot. Optional tableCode holds a specific table until cancellation or completion. Omit it to request a zone only.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiErrors({409})
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ReservationDto create(@Valid @RequestBody CreateReservationRequest req) {
        return reservationService.create(req);
    }

    @Operation(summary = "Cancel my reservation",
        description = "PENDING and CONFIRMED reservations can be cancelled. The released seats become available again.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiErrors({403, 404, 409})
    @PostMapping("/{id}/cancel")
    public ReservationDto cancel(@PathVariable Long id) {
        return reservationService.cancel(id);
    }
}
