package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.V2Dtos.*;
import com.kovaroasters.cafe.entity.SavedAddress;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.exception.ApiExceptions.BadRequestException;
import com.kovaroasters.cafe.exception.ApiExceptions.NotFoundException;
import com.kovaroasters.cafe.repository.SavedAddressRepository;
import com.kovaroasters.cafe.repository.UserRepository;
import com.kovaroasters.cafe.security.CurrentUserService;
import com.kovaroasters.cafe.service.RefreshTokenService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Account", description = "Saved addresses and account credentials.")
@SecurityRequirement(name = "bearerAuth")
@RestController
@RequestMapping("/api/v1/account")
public class AccountExtrasController {

    private final SavedAddressRepository addressRepo;
    private final UserRepository userRepo;
    private final CurrentUserService currentUserService;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenService refreshTokenService;

    public AccountExtrasController(
        SavedAddressRepository addressRepo,
        UserRepository userRepo,
        CurrentUserService currentUserService,
        PasswordEncoder passwordEncoder,
        RefreshTokenService refreshTokenService
    ) {
        this.addressRepo = addressRepo;
        this.userRepo = userRepo;
        this.currentUserService = currentUserService;
        this.passwordEncoder = passwordEncoder;
        this.refreshTokenService = refreshTokenService;
    }

    @Operation(summary = "List my saved addresses")
    @GetMapping("/addresses")
    @Transactional(readOnly = true)
    public List<SavedAddressDto> listAddresses() {
        User u = currentUserService.requireCurrentUser();
        return addressRepo.findByUserIdOrderByCreatedAtDesc(u.getId()).stream()
            .map(a -> new SavedAddressDto(a.getId(), a.getLabel(), a.getAddressLine(), a.getLandmark(), a.getCreatedAt()))
            .toList();
    }

    @Operation(summary = "Save an address")
    @PostMapping("/addresses")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public SavedAddressDto createAddress(@Valid @RequestBody CreateAddressRequest req) {
        User u = currentUserService.requireCurrentUser();
        SavedAddress a = addressRepo.save(new SavedAddress(u, req.label().trim(), req.addressLine().trim(), req.landmark()));
        return new SavedAddressDto(a.getId(), a.getLabel(), a.getAddressLine(), a.getLandmark(), a.getCreatedAt());
    }

    @Operation(summary = "Delete a saved address")
    @ApiErrors({404})
    @DeleteMapping("/addresses/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteAddress(@PathVariable Long id) {
        User u = currentUserService.requireCurrentUser();
        SavedAddress a = addressRepo.findByIdAndUserId(id, u.getId())
            .orElseThrow(() -> new NotFoundException("Address not found."));
        addressRepo.delete(a);
    }

    @Operation(summary = "Change my password")
    @PostMapping("/change-password")
    @Transactional
    public MessageResponse changePassword(@Valid @RequestBody ChangePasswordRequest req) {
        User u = currentUserService.requireCurrentUser();
        if (!passwordEncoder.matches(req.currentPassword(), u.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect.");
        }
        u.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepo.save(u);
        refreshTokenService.revokeAllForUser(u.getId());
        return new MessageResponse(true, "Password updated successfully.", "IN_APP");
    }
}
