package com.kovaroasters.cafe.dto;

import com.kovaroasters.cafe.entity.enums.*;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class CafeDtos {
    private CafeDtos() {}

    // --- Auth ---
    @Schema(example = """
        {"name":"Test Guest","email":"guest@example.com","password":"ReplaceMe123!"}
        """)
    public record RegisterRequest(
        @NotBlank(message = "Name is required.") @Size(max = 120) String name,
        @NotBlank(message = "Email is required.") @Email(message = "Enter a valid email.") @Size(max = 180) String email,
        @Size(max = 30) String phone,
        @NotBlank(message = "Password is required.") @Size(min = 6, max = 100, message = "Password must be at least 6 characters.") String password
    ) {}

    @Schema(example = """
        {"email":"guest@example.com","password":"ReplaceMe123!"}
        """)
    public record LoginRequest(
        @NotBlank(message = "Email is required.") @Email String email,
        @NotBlank(message = "Password is required.") String password
    ) {}

    public record UpdateProfileRequest(
        @NotBlank(message = "Name is required.") @Size(max = 120) String name,
        @Size(max = 30) String phone
    ) {}

    public record UserDto(
        Long id, String name, String email, String phone, Role role, boolean enabled,
        Instant createdAt, Long orderCount, Long upcomingReservationCount, Long favoriteCount
    ) {
        public UserDto(Long id, String name, String email, String phone, Role role, boolean enabled, Instant createdAt) {
            this(id, name, email, phone, role, enabled, createdAt, null, null, null);
        }
    }

    public record AuthResponse(String token, long expiresIn, UserDto user) {}

    // --- Catalog & Customization ---
    public record CategoryDto(Long id, String name, String slug, String description, int displayOrder, long itemCount) {}

    public record OptionDto(String key, String label, BigDecimal priceDelta, List<String> applicableTypes) {}

    public record OptionsCatalogDto(
        List<OptionDto> sizes,
        List<OptionDto> milks,
        List<OptionDto> brewMethods,
        List<OptionDto> extras,
        List<OptionDto> sweetnessLevels,
        List<OptionDto> iceLevels
    ) {
        public OptionsCatalogDto(
            List<OptionDto> sizes,
            List<OptionDto> milks,
            List<OptionDto> brewMethods,
            List<OptionDto> extras,
            List<OptionDto> sweetnessLevels
        ) {
            this(sizes, milks, brewMethods, extras, sweetnessLevels, List.of());
        }
    }

    public record SelectedOptionsDto(
        String size, String milk, String brewMethod, String sweetness, List<String> extras, String iceLevel
    ) {
        public SelectedOptionsDto(String size, String milk, String brewMethod, String sweetness, List<String> extras) {
            this(size, milk, brewMethod, sweetness, extras, null);
        }

        public static SelectedOptionsDto empty() {
            return new SelectedOptionsDto(null, null, null, null, List.of(), null);
        }
    }

    @Schema(example = """
        {"quantity":2,"selectedOptions":{"size":"LARGE","milk":"OAT","extras":["EXTRA_SHOT"]}}
        """)
    public record PriceQuoteRequest(
        SelectedOptionsDto selectedOptions,
        @Min(1) @Max(20) int quantity
    ) {}

    public record PriceQuoteResponse(
        Long menuItemId,
        String slug,
        String name,
        BigDecimal basePrice,
        BigDecimal extrasDelta,
        BigDecimal unitPrice,
        int quantity,
        BigDecimal lineTotal,
        boolean available,
        int stockQuantity,
        String optionsSummary,
        List<String> appliedExtras
    ) {}

    public record MenuItemDto(
        Long id, Long categoryId, String categorySlug, String categoryName,
        String name, String slug, String description, String tastingNotes, String origin,
        BigDecimal price, String imageUrl, List<String> dietaryTags,
        boolean iced, boolean caffeineFree, boolean bestseller, boolean available,
        int stockQuantity, BigDecimal averageRating, int reviewCount,
        boolean customizable, CustomizationType customizationType,
        List<MenuItemDto> pairings
    ) {}

    public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages) {}

    public record MenuItemWriteRequest(
        @NotNull Long categoryId,
        @NotBlank @Size(max = 140) String name,
        @Size(max = 600) String description,
        @Size(max = 255) String tastingNotes,
        @Size(max = 200) String origin,
        @NotNull @DecimalMin(value = "1.00") BigDecimal price,
        @Size(max = 500) String imageUrl,
        List<String> dietaryTags,
        boolean iced,
        boolean caffeineFree,
        boolean bestseller,
        boolean available,
        @Min(0) int stockQuantity,
        boolean customizable,
        @NotNull CustomizationType customizationType
    ) {}

    public record AvailabilityPatchRequest(Boolean available, @Min(0) Integer stockQuantity) {}

    // --- Cart ---
    @Schema(example = """
        {"menuItemId":1,"quantity":1,"selectedOptions":{"size":"LARGE","milk":"OAT","extras":["EXTRA_SHOT"]}}
        """)
    public record AddCartItemRequest(
        @NotNull Long menuItemId,
        @Min(1) @Max(20) int quantity,
        SelectedOptionsDto selectedOptions,
        @Size(max = 200) String notes
    ) {}

    public record MergeCartRequest(@NotNull List<@NotNull @Valid AddCartItemRequest> items) {}

    public record UpdateCartQtyRequest(@Min(0) @Max(20) int quantity) {}

    public record CartItemDto(
        Long id, Long menuItemId, String slug, String name, String imageUrl, String categoryName,
        BigDecimal basePrice, BigDecimal unitPrice, int quantity, BigDecimal lineTotal,
        SelectedOptionsDto selectedOptions, String optionsSummary, String notes,
        boolean available, int stockQuantity
    ) {}

    public record CartDto(
        List<CartItemDto> items, int itemCount, BigDecimal subtotal,
        BigDecimal estimatedTax, BigDecimal freeDeliveryThreshold, BigDecimal deliveryFeePreview
    ) {}

    public record MergeCartResponse(CartDto cart, List<String> skippedMessages) {}

    // --- Pricing & Promos ---
    public record TotalsDto(
        BigDecimal subtotal, BigDecimal discountAmount, BigDecimal taxAmount,
        BigDecimal deliveryFee, BigDecimal totalAmount
    ) {}

    public record ValidatePromoRequest(@NotBlank String code, OrderType orderType) {}

    public record PromoValidationResponse(
        boolean valid, String code, String description, String message,
        BigDecimal subtotal, BigDecimal discountAmount, BigDecimal taxAmount,
        BigDecimal deliveryFee, BigDecimal totalAmount
    ) {}

    public record PromoDto(
        Long id, String code, String description, DiscountType discountType,
        BigDecimal discountValue, BigDecimal minOrderAmount, BigDecimal maxDiscountAmount,
        boolean firstOrderOnly, boolean active, LocalDate expiresAt, Integer usageLimit, int timesUsed
    ) {}

    public record CreatePromoRequest(
        @NotBlank @Size(max = 40) String code,
        @Size(max = 240) String description,
        @NotNull DiscountType discountType,
        @NotNull @DecimalMin("0.01") BigDecimal discountValue,
        @DecimalMin("0.00") BigDecimal minOrderAmount,
        @DecimalMin("0.00") BigDecimal maxDiscountAmount,
        boolean firstOrderOnly,
        LocalDate expiresAt,
        @Min(1) Integer usageLimit
    ) {}

    // --- Orders ---
    @Schema(example = """
        {"orderType":"PICKUP","paymentMethod":"PAY_AT_COUNTER","customerNotes":"No cutlery needed"}
        """)
    public record PlaceOrderRequest(
        @NotNull OrderType orderType,
        @Size(max = 40) String tableNumber,
        @Size(max = 60) String pickupTime,
        @Size(max = 400) String deliveryAddress,
        PaymentMethod paymentMethod,
        @Size(max = 40) String promoCode,
        @Size(max = 400) String customerNotes
    ) {}

    public record OrderItemDto(
        Long id, Long menuItemId, String itemNameSnapshot, String itemImageSnapshot,
        String selectedOptionsSummary, BigDecimal unitPrice, int quantity, BigDecimal lineTotal
    ) {}

    public record OrderDto(
        Long id, String orderNumber, Long userId, String customerName, String customerEmail,
        OrderType orderType, String tableNumber, String pickupTime, String deliveryAddress,
        PaymentMethod paymentMethod, PaymentStatus paymentStatus, OrderStatus status,
        String promoCode, BigDecimal subtotal, BigDecimal discountAmount, BigDecimal taxAmount,
        BigDecimal deliveryFee, BigDecimal totalAmount, String customerNotes,
        Instant createdAt, Instant updatedAt, List<OrderItemDto> items
    ) {}

    public record UpdateOrderStatusRequest(@NotNull OrderStatus status) {}

    // --- Favorites & Reviews ---
    public record FavoriteToggleResponse(Long menuItemId, boolean favorited) {}

    public record UpsertReviewRequest(
        @Min(1) @Max(5) int rating,
        @NotBlank(message = "Please share a short comment.") @Size(max = 800) String comment
    ) {}

    public record ReviewDto(
        Long id, Long menuItemId, Long userId, String userName, int rating,
        String comment, boolean verifiedPurchase, Instant createdAt
    ) {}

    // --- Reservations ---
    public record SlotAvailabilityDto(String timeSlot, int remainingSeats, boolean available,
                                      List<String> reservedTables) {}

    public record AvailabilityResponse(LocalDate date, int maxCapacityPerSlot, List<SlotAvailabilityDto> slots) {}

    @Schema(example = """
        {"guestName":"Test Guest","guestPhone":"9000000000","reservationDate":"2030-06-15",
         "timeSlot":"16:00","partySize":2,"seatingZone":"WINDOW_SEAFACE","tableCode":"T1"}
        """)
    public record CreateReservationRequest(
        @Size(max = 120) String guestName,
        @NotBlank(message = "Phone number is required.") @Size(max = 30) String guestPhone,
        @NotNull LocalDate reservationDate,
        @NotBlank String timeSlot,
        @Min(1) @Max(8) int partySize,
        @NotNull SeatingZone seatingZone,
        @Size(max = 120) String occasion,
        @Size(max = 300) String notes,
        @Pattern(regexp = "T[1-8]") String tableCode
    ) {
        public CreateReservationRequest(String guestName, String guestPhone, LocalDate reservationDate,
                String timeSlot, int partySize, SeatingZone seatingZone, String occasion, String notes) {
            this(guestName, guestPhone, reservationDate, timeSlot, partySize, seatingZone, occasion, notes, null);
        }
    }

    public record ReservationDto(
        Long id, String reservationCode, Long userId, String guestName, String guestPhone,
        LocalDate reservationDate, String timeSlot, int partySize, SeatingZone seatingZone,
        String occasion, String notes, ReservationStatus status, Instant createdAt, Instant updatedAt, String tableCode
    ) {}

    public record UpdateReservationStatusRequest(@NotNull ReservationStatus status) {}

    // --- Admin Analytics ---
    public record DailyRevenuePoint(String date, String label, BigDecimal revenue, long orders) {}
    public record CategoryBreakdownPoint(String name, BigDecimal revenue, int count) {}
    public record TopItemPoint(Long menuItemId, String name, int quantitySold, BigDecimal revenue) {}

    public record AdminAnalyticsDto(
        BigDecimal totalRevenue, long totalOrders, BigDecimal averageOrderValue,
        long pendingOrders, long activeReservations, long lowStockCount,
        List<DailyRevenuePoint> dailyRevenue,
        List<CategoryBreakdownPoint> categoryBreakdown,
        List<TopItemPoint> topItems
    ) {}

    public record ToggleEnabledRequest(@NotNull Boolean enabled) {}
}
