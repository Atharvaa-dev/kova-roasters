package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.dto.V2Dtos.*;
import com.kovaroasters.cafe.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Authentication", description = "Sign in, refresh a session or manage your own profile.")
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @Operation(summary = "Create an account",
        description = "Returns an access token and sets the HTTP-only refresh cookie.")
    @ApiErrors({409})
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest req, HttpServletResponse res) {
        return authService.register(req, res);
    }

    @Operation(summary = "Sign in",
        description = "Copy the response `token` into **Authorize** without the Bearer prefix. `expiresIn` is measured in seconds. The browser stores the refresh cookie.")
    @ApiErrors({401, 403})
    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req, HttpServletResponse res) {
        return authService.login(req, res);
    }

    @Operation(summary = "Refresh the access token",
        description = "Send the refresh cookie issued by login or registration. A successful request rotates the cookie. Replace the access token in **Authorize**.")
    @SecurityRequirement(name = "refreshCookie")
    @ApiErrors({403})
    @PostMapping("/refresh")
    public AuthResponse refresh(HttpServletRequest req, HttpServletResponse res) {
        return authService.refresh(req, res);
    }

    @Operation(summary = "Sign out",
        description = "Revokes the refresh cookie. Clear the access token in **Authorize** separately.")
    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest req, HttpServletResponse res) {
        authService.logout(req, res);
    }

    @Operation(summary = "Request a password reset")
    @PostMapping("/forgot-password")
    public MessageResponse forgotPassword(@Valid @RequestBody ForgotPasswordRequest req) {
        return authService.forgotPassword(req);
    }

    @Operation(summary = "Set a new password using a reset token")
    @PostMapping("/reset-password")
    public MessageResponse resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        return authService.resetPassword(req);
    }

    @Operation(summary = "Get my profile")
    @SecurityRequirement(name = "bearerAuth")
    @GetMapping("/me")
    public UserDto me() {
        return authService.me();
    }

    @Operation(summary = "Update my name and phone")
    @SecurityRequirement(name = "bearerAuth")
    @PutMapping("/me")
    public UserDto updateMe(@Valid @RequestBody UpdateProfileRequest req) {
        return authService.updateMe(req);
    }
}
