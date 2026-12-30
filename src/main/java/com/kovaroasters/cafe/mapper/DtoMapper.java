package com.kovaroasters.cafe.mapper;

import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.entity.*;
import com.kovaroasters.cafe.entity.enums.OrderStatus;
import com.kovaroasters.cafe.repository.OrderRepository;
import com.kovaroasters.cafe.service.CustomizationPricingService;
import java.time.format.DateTimeFormatter;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class DtoMapper {

    private static final DateTimeFormatter SLOT_FMT = DateTimeFormatter.ofPattern("HH:mm");

    private final CustomizationPricingService pricing;
    private final OrderRepository orderRepo;

    public DtoMapper(CustomizationPricingService pricing, OrderRepository orderRepo) {
        this.pricing = pricing;
        this.orderRepo = orderRepo;
    }

    public UserDto toUserDto(User u) {
        return new UserDto(u.getId(), u.getName(), u.getEmail(), u.getPhone(), u.getRole(), u.isEnabled(), u.getCreatedAt());
    }

    public CategoryDto toCategoryDto(Category c, long count) {
        return new CategoryDto(c.getId(), c.getName(), c.getSlug(), c.getDescription(), c.getDisplayOrder(), count);
    }

    public MenuItemDto toMenuItemDto(MenuItem m) {
        return toMenuItemDto(m, null);
    }

    public MenuItemDto toMenuItemDto(MenuItem m, List<MenuItemDto> pairings) {
        return new MenuItemDto(
            m.getId(),
            m.getCategory().getId(),
            m.getCategory().getSlug(),
            m.getCategory().getName(),
            m.getName(),
            m.getSlug(),
            m.getDescription(),
            m.getTastingNotes(),
            m.getOrigin(),
            CustomizationPricingService.money(m.getPrice()),
            m.getImageUrl(),
            m.getDietaryTags() == null ? List.of() : List.copyOf(m.getDietaryTags()),
            m.isIced(),
            m.isCaffeineFree(),
            m.isBestseller(),
            m.isAvailable(),
            m.getStockQuantity(),
            m.getAverageRating(),
            m.getReviewCount(),
            m.isCustomizable(),
            m.getCustomizationType(),
            pairings
        );
    }

    public CartItemDto toCartItemDto(CartItem ci) {
        MenuItem m = ci.getMenuItem();
        SelectedOptionsDto opts = pricing.deserializeOptions(ci.getSelectedOptionsJson());
        return new CartItemDto(
            ci.getId(),
            m.getId(),
            m.getSlug(),
            m.getName(),
            m.getImageUrl(),
            m.getCategory().getName(),
            CustomizationPricingService.money(m.getPrice()),
            CustomizationPricingService.money(ci.getUnitPrice()),
            ci.getQuantity(),
            CustomizationPricingService.money(ci.getUnitPrice().multiply(java.math.BigDecimal.valueOf(ci.getQuantity()))),
            opts,
            pricing.summarizeOptions(opts),
            ci.getNotes(),
            m.isAvailable(),
            m.getStockQuantity()
        );
    }

    public OrderDto toOrderDto(Order o) {
        List<OrderItemDto> items = o.getItems().stream()
            .map(oi -> new OrderItemDto(
                oi.getId(),
                oi.getMenuItem() != null ? oi.getMenuItem().getId() : null,
                oi.getItemNameSnapshot(),
                oi.getItemImageSnapshot(),
                oi.getSelectedOptionsSummary(),
                CustomizationPricingService.money(oi.getUnitPrice()),
                oi.getQuantity(),
                CustomizationPricingService.money(oi.getLineTotal())
            ))
            .toList();
        return new OrderDto(
            o.getId(),
            o.getOrderNumber(),
            o.getUser().getId(),
            o.getUser().getName(),
            o.getUser().getEmail(),
            o.getOrderType(),
            o.getTableNumber(),
            o.getPickupTime(),
            o.getDeliveryAddress(),
            o.getPaymentMethod(),
            o.getPaymentStatus(),
            o.getStatus(),
            o.getPromoCode(),
            CustomizationPricingService.money(o.getSubtotal()),
            CustomizationPricingService.money(o.getDiscountAmount()),
            CustomizationPricingService.money(o.getTaxAmount()),
            CustomizationPricingService.money(o.getDeliveryFee()),
            CustomizationPricingService.money(o.getTotalAmount()),
            o.getCustomerNotes(),
            o.getCreatedAt(),
            o.getUpdatedAt(),
            items
        );
    }

    public ReviewDto toReviewDto(Review r) {
        boolean verified = orderRepo.existsByUserIdAndStatusAndMenuItemId(
            r.getUser().getId(), OrderStatus.COMPLETED, r.getMenuItem().getId()
        );
        return new ReviewDto(
            r.getId(),
            r.getMenuItem().getId(),
            r.getUser().getId(),
            r.getUser().getName(),
            r.getRating(),
            r.getComment(),
            verified,
            r.getCreatedAt()
        );
    }

    public ReservationDto toReservationDto(Reservation r) {
        return new ReservationDto(
            r.getId(),
            r.getReservationCode(),
            r.getUser().getId(),
            r.getGuestName(),
            r.getGuestPhone(),
            r.getReservationDate(),
            r.getTimeSlot().format(SLOT_FMT),
            r.getPartySize(),
            r.getSeatingZone(),
            r.getOccasion(),
            r.getNotes(),
            r.getStatus(),
            r.getCreatedAt(),
            r.getUpdatedAt(),
            r.getTableCode()
        );
    }

    public PromoDto toPromoDto(PromoCode p) {
        return new PromoDto(
            p.getId(), p.getCode(), p.getDescription(), p.getDiscountType(),
            CustomizationPricingService.money(p.getDiscountValue()),
            CustomizationPricingService.money(p.getMinOrderAmount()),
            p.getMaxDiscountAmount() != null ? CustomizationPricingService.money(p.getMaxDiscountAmount()) : null,
            p.isFirstOrderOnly(), p.isActive(), p.getExpiresAt(), p.getUsageLimit(), p.getTimesUsed()
        );
    }
}
