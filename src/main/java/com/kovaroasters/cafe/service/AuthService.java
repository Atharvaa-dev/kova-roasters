package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.dto.V2Dtos.*;
import com.kovaroasters.cafe.entity.PasswordResetToken;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.entity.enums.ReservationStatus;
import com.kovaroasters.cafe.entity.enums.Role;
import com.kovaroasters.cafe.exception.ApiExceptions.*;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.*;
import com.kovaroasters.cafe.security.CurrentUserService;
import com.kovaroasters.cafe.security.JwtService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private static final SecureRandom RNG = new SecureRandom();

    private final UserRepository userRepo;
    private final OrderRepository orderRepo;
    private final ReservationRepository reservationRepo;
    private final FavoriteRepository favoriteRepo;
    private final PasswordResetTokenRepository resetRepo;
    private final RefreshTokenService refreshTokenService;
    private final NotificationService notificationService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final CurrentUserService currentUserService;
    private final DtoMapper mapper;

    public AuthService(
        UserRepository userRepo, OrderRepository orderRepo, ReservationRepository reservationRepo,
        FavoriteRepository favoriteRepo, PasswordResetTokenRepository resetRepo,
        RefreshTokenService refreshTokenService, NotificationService notificationService,
        PasswordEncoder passwordEncoder, JwtService jwtService,
        CurrentUserService currentUserService, DtoMapper mapper
    ) {
        this.userRepo = userRepo;
        this.orderRepo = orderRepo;
        this.reservationRepo = reservationRepo;
        this.favoriteRepo = favoriteRepo;
        this.resetRepo = resetRepo;
        this.refreshTokenService = refreshTokenService;
        this.notificationService = notificationService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.currentUserService = currentUserService;
        this.mapper = mapper;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req, HttpServletResponse res) {
        String email = req.email().trim().toLowerCase();
        if (userRepo.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("An account with this email already exists.");
        }
        User u = new User();
        u.setName(req.name().trim());
        u.setEmail(email);
        u.setPhone(req.phone() == null ? "" : req.phone().trim());
        u.setPasswordHash(passwordEncoder.encode(req.password()));
        u.setRole(Role.USER);
        u.setEnabled(true);
        User saved = userRepo.save(u);
        notificationService.notifyInApp(
            saved.getId(),
            "Welcome to Kova Roasters",
            "Explore single-origin brews, reserve Seaface seating, and earn Kova Beans on every completed order."
        );
        if (res != null) refreshTokenService.issueCookie(saved, res);
        return new AuthResponse(jwtService.generateToken(saved), jwtService.getExpirationSeconds(), mapper.toUserDto(saved));
    }

    @Transactional
    public AuthResponse login(LoginRequest req, HttpServletResponse res) {
        User u = userRepo.findByEmailIgnoreCase(req.email().trim())
            .orElseThrow(() -> new UnauthorizedException("Invalid email or password."));
        if (!passwordEncoder.matches(req.password(), u.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password.");
        }
        if (!u.isEnabled()) {
            throw new ForbiddenException("This account has been disabled.");
        }
        if (res != null) refreshTokenService.issueCookie(u, res);
        return new AuthResponse(jwtService.generateToken(u), jwtService.getExpirationSeconds(), mapper.toUserDto(u));
    }

    @Transactional
    public AuthResponse refresh(HttpServletRequest req, HttpServletResponse res) {
        User u = refreshTokenService.rotateCookie(req, res);
        if (!u.isEnabled()) {
            throw new ForbiddenException("This account has been disabled.");
        }
        return new AuthResponse(jwtService.generateToken(u), jwtService.getExpirationSeconds(), mapper.toUserDto(u));
    }

    @Transactional
    public void logout(HttpServletRequest req, HttpServletResponse res) {
        refreshTokenService.revokeCookie(req, res);
    }

    @Transactional
    public MessageResponse forgotPassword(ForgotPasswordRequest req) {
        String email = req.email().trim().toLowerCase();
        boolean emailSent = false;
        var optUser = userRepo.findByEmailIgnoreCase(email);
        if (optUser.isPresent()) {
            byte[] raw = new byte[24];
            RNG.nextBytes(raw);
            String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
            resetRepo.save(new PasswordResetToken(
                optUser.get(),
                RefreshTokenService.sha256Hex(token),
                Instant.now().plusSeconds(3600)
            ));
            emailSent = notificationService.sendEmailIfConfigured(
                email,
                "Kova Roasters — Reset your password",
                "Use this single-use reset token within 60 minutes: " + token
            );
        }
        if (!notificationService.isEmailConfigured()) {
            return new MessageResponse(
                true,
                "Password reset tokens are generated securely, but outbound SMTP is not configured in this environment. Set SMTP_HOST, SMTP_USERNAME, and SMTP_PASSWORD to deliver reset emails.",
                "EMAIL_NOT_CONFIGURED"
            );
        }
        return new MessageResponse(
            true,
            emailSent
                ? "If an account exists for that email, a reset link has been sent."
                : "If an account exists for that email, please check your inbox shortly.",
            "SMTP"
        );
    }

    @Transactional
    public MessageResponse resetPassword(ResetPasswordRequest req) {
        String hash = RefreshTokenService.sha256Hex(req.token().trim());
        PasswordResetToken prt = resetRepo.findByTokenHash(hash)
            .orElseThrow(() -> new BadRequestException("Invalid or expired reset token."));
        if (prt.isUsed() || prt.getExpiresAt().isBefore(Instant.now())) {
            throw new BadRequestException("This reset token has expired or already been used.");
        }
        User u = prt.getUser();
        u.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepo.save(u);
        prt.setUsed(true);
        resetRepo.save(prt);
        refreshTokenService.revokeAllForUser(u.getId());
        return new MessageResponse(true, "Your password has been reset. You can now sign in.", "IN_APP");
    }

    @Transactional(readOnly = true)
    public UserDto me() {
        return toUserDtoWithStats(currentUserService.requireCurrentUser());
    }

    @Transactional
    public UserDto updateMe(UpdateProfileRequest req) {
        User u = currentUserService.requireCurrentUser();
        u.setName(req.name().trim());
        u.setPhone(req.phone() == null ? "" : req.phone().trim());
        return toUserDtoWithStats(userRepo.save(u));
    }

    private UserDto toUserDtoWithStats(User u) {
        long orders = orderRepo.countByUserId(u.getId());
        long upcoming = reservationRepo.countByUserIdAndStatusIn(
            u.getId(), List.of(ReservationStatus.PENDING, ReservationStatus.CONFIRMED, ReservationStatus.SEATED)
        );
        long favs = favoriteRepo.countByUserId(u.getId());
        return new UserDto(u.getId(), u.getName(), u.getEmail(), u.getPhone(), u.getRole(), u.isEnabled(),
            u.getCreatedAt(), orders, upcoming, favs);
    }
}
