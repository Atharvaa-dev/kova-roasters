package com.kovaroasters.cafe.dto;

import com.kovaroasters.cafe.entity.enums.Role;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class V2Dtos {
    private V2Dtos() {}

    // --- Inventory ---
    public record InventoryItemDto(
        Long id, String sku, String name, String unit,
        BigDecimal currentStock, BigDecimal minThreshold, boolean lowStock, Instant updatedAt
    ) {}

    public record CreateInventoryRequest(
        @NotBlank @Size(max = 60) String sku,
        @NotBlank @Size(max = 140) String name,
        @NotBlank @Size(max = 30) String unit,
        @NotNull @DecimalMin("0.00") BigDecimal currentStock,
        @NotNull @DecimalMin("0.00") BigDecimal minThreshold
    ) {}

    public record AdjustInventoryRequest(
        @NotNull BigDecimal delta,
        @Size(max = 200) String reason
    ) {}

    // --- Categories ---
    public record WriteCategoryRequest(
        @NotBlank @Size(max = 100) String name,
        @Size(max = 100) String slug,
        @Size(max = 300) String description,
        @Min(0) int displayOrder
    ) {}

    // --- Loyalty ---
    public record RewardItemDto(Long id, String code, String title, String description, int pointsCost, boolean active) {}

    public record CreateRewardRequest(
        @NotBlank @Size(max = 40) String code,
        @NotBlank @Size(max = 140) String title,
        @Size(max = 300) String description,
        @Min(10) int pointsCost
    ) {}

    public record LoyaltyTxDto(Long id, int points, String txType, String referenceKey, String description, Instant createdAt) {}

    public record LoyaltySummaryDto(
        int balance, int lifetimeEarned, String tier, String nextTier, int pointsToNextTier,
        List<RewardItemDto> rewards, List<LoyaltyTxDto> transactions
    ) {}

    public record RedeemRewardResponse(
        int newBalance, String rewardTitle, String voucherCode, String message
    ) {}

    // --- Saved Addresses & Account Security ---
    public record SavedAddressDto(Long id, String label, String addressLine, String landmark, Instant createdAt) {}

    public record CreateAddressRequest(
        @NotBlank @Size(max = 60) String label,
        @NotBlank @Size(max = 400) String addressLine,
        @Size(max = 160) String landmark
    ) {}

    public record ChangePasswordRequest(
        @NotBlank String currentPassword,
        @NotBlank @Size(min = 6, max = 100) String newPassword
    ) {}

    public record ForgotPasswordRequest(@NotBlank @Email String email) {}

    public record ResetPasswordRequest(
        @NotBlank String token,
        @NotBlank @Size(min = 6, max = 100) String newPassword
    ) {}

    public record MessageResponse(boolean ok, String message, String channel) {}

    // --- Notifications ---
    public record NotificationDto(Long id, String title, String message, String channel, boolean read, Instant createdAt) {}
    public record NotificationFeedDto(long unreadCount, List<NotificationDto> items) {}

    // --- Audit Logs ---
    public record AuditLogDto(Long id, String actorEmail, String action, String targetRef, String details, Instant createdAt) {}

    // --- Admin Reviews & Roles ---
    public record AdminReviewDto(
        Long id, Long menuItemId, String menuItemName, String userName, String userEmail,
        int rating, String comment, Instant createdAt
    ) {}

    public record UpdateUserRoleRequest(@NotNull Role role) {}

    // --- Newsletter ---
    public record NewsletterRequest(@NotBlank @Email @Size(max = 180) String email) {}

    // --- Tables / QR ---
    public record CafeTableDto(
        String id, String label, String seatingZone, int capacity, String locationHint, String qrPath
    ) {}

    // --- Payments (Razorpay) ---
    public record PaymentStatusResponse(
        boolean configured, String mode, String provider, String keyId, String note
    ) {}

    public record RazorpayOrderRequest(@NotBlank String orderNumber) {}

    public record RazorpayOrderResponse(
        boolean configured, String mode, String providerOrderId, long amountPaise,
        String currency, String keyId, String orderNumber, String message
    ) {}

    public record RazorpayVerifyRequest(
        @NotBlank String orderNumber,
        @NotBlank String razorpayOrderId,
        @NotBlank String razorpayPaymentId,
        @NotBlank String razorpaySignature
    ) {}

    // --- Settings / Integrations Status ---
    public record IntegrationStatusDto(
        boolean razorpayConfigured, boolean smtpConfigured, boolean whatsappConfigured,
        boolean flywayEnabled, long inventoryLowStockCount, long totalSubscribers
    ) {}
}
