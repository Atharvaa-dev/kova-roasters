package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.entity.PromoCode;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.entity.enums.DiscountType;
import com.kovaroasters.cafe.entity.enums.OrderStatus;
import com.kovaroasters.cafe.entity.enums.OrderType;
import com.kovaroasters.cafe.repository.CartItemRepository;
import com.kovaroasters.cafe.repository.OrderRepository;
import com.kovaroasters.cafe.repository.PromoCodeRepository;
import com.kovaroasters.cafe.security.CurrentUserService;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PromoService {

    private final PromoCodeRepository promoRepo;
    private final OrderRepository orderRepo;
    private final CartItemRepository cartRepo;
    private final CustomizationPricingService pricing;
    private final CurrentUserService currentUserService;

    public PromoService(PromoCodeRepository promoRepo, OrderRepository orderRepo,
                        CartItemRepository cartRepo, CustomizationPricingService pricing,
                        CurrentUserService currentUserService) {
        this.promoRepo = promoRepo;
        this.orderRepo = orderRepo;
        this.cartRepo = cartRepo;
        this.pricing = pricing;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public PromoValidationResponse validateForCurrentCart(ValidatePromoRequest req) {
        User u = currentUserService.requireCurrentUser();
        BigDecimal subtotal = cartRepo.findByUserIdOrderByIdAsc(u.getId()).stream()
            .map(ci -> ci.getUnitPrice().multiply(BigDecimal.valueOf(ci.getQuantity())))
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        return evaluate(u.getId(), req.code(), subtotal, req.orderType() == null ? OrderType.PICKUP : req.orderType());
    }

    public PromoValidationResponse evaluate(Long userId, String rawCode, BigDecimal subtotal, OrderType orderType) {
        String code = rawCode == null ? "" : rawCode.trim().toUpperCase();
        BigDecimal safeSub = CustomizationPricingService.money(subtotal);
        if (code.isEmpty()) {
            return invalid("", "", "Enter a promo code.", safeSub, orderType);
        }
        PromoCode promo = promoRepo.findByCodeIgnoreCase(code).orElse(null);
        if (promo == null || !promo.isActive()) {
            return invalid(code, "", "Promo code is invalid or inactive.", safeSub, orderType);
        }
        if (promo.getExpiresAt() != null && promo.getExpiresAt().isBefore(LocalDate.now())) {
            return invalid(promo.getCode(), promo.getDescription(), "This promo code has expired.", safeSub, orderType);
        }
        if (promo.getUsageLimit() != null && promo.getTimesUsed() >= promo.getUsageLimit()) {
            return invalid(promo.getCode(), promo.getDescription(), "This promo code has reached its usage limit.", safeSub, orderType);
        }
        if (promo.isFirstOrderOnly() && orderRepo.existsByUserIdAndStatusNot(userId, OrderStatus.CANCELLED)) {
            return invalid(promo.getCode(), promo.getDescription(), promo.getCode() + " is only valid on your first order.", safeSub, orderType);
        }
        if (safeSub.compareTo(promo.getMinOrderAmount()) < 0) {
            BigDecimal diff = promo.getMinOrderAmount().subtract(safeSub);
            return invalid(promo.getCode(), promo.getDescription(),
                "Add ₹" + CustomizationPricingService.money(diff) + " more to use " + promo.getCode() + ".", safeSub, orderType);
        }

        BigDecimal discount = promo.getDiscountType() == DiscountType.PERCENTAGE
            ? safeSub.multiply(promo.getDiscountValue()).divide(new BigDecimal("100"))
            : promo.getDiscountValue();
        if (promo.getMaxDiscountAmount() != null) {
            discount = discount.min(promo.getMaxDiscountAmount());
        }
        TotalsDto totals = pricing.calculateOrderTotals(safeSub, discount, orderType);
        return new PromoValidationResponse(
            true, promo.getCode(), promo.getDescription(),
            promo.getCode() + " applied — you save ₹" + totals.discountAmount() + "!",
            totals.subtotal(), totals.discountAmount(), totals.taxAmount(),
            totals.deliveryFee(), totals.totalAmount()
        );
    }

    private PromoValidationResponse invalid(String code, String desc, String msg, BigDecimal subtotal, OrderType orderType) {
        TotalsDto t = pricing.calculateOrderTotals(subtotal, BigDecimal.ZERO, orderType);
        return new PromoValidationResponse(false, code, desc, msg, t.subtotal(), t.discountAmount(),
            t.taxAmount(), t.deliveryFee(), t.totalAmount());
    }
}
