package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.entity.*;
import com.kovaroasters.cafe.entity.enums.*;
import com.kovaroasters.cafe.exception.ApiExceptions.*;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.*;
import com.kovaroasters.cafe.security.CurrentUserService;
import java.math.BigDecimal;
import java.time.Year;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

    private static final Map<OrderStatus, Set<OrderStatus>> ALLOWED_TRANSITIONS = Map.of(
        OrderStatus.PLACED, Set.of(OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
        OrderStatus.CONFIRMED, Set.of(OrderStatus.PREPARING, OrderStatus.CANCELLED),
        OrderStatus.PREPARING, Set.of(OrderStatus.READY, OrderStatus.CANCELLED),
        OrderStatus.READY, Set.of(OrderStatus.COMPLETED),
        OrderStatus.COMPLETED, Set.of(),
        OrderStatus.CANCELLED, Set.of()
    );

    private final AtomicInteger orderSeq = new AtomicInteger(1040);

    private final OrderRepository orderRepo;
    private final CartItemRepository cartRepo;
    private final MenuItemRepository menuRepo;
    private final PromoCodeRepository promoRepo;
    private final PromoService promoService;
    private final CustomizationPricingService pricing;
    private final CurrentUserService currentUserService;
    private final DtoMapper mapper;
    private final OrderEventPublisher eventPublisher;
    private final LoyaltyService loyaltyService;
    private final NotificationService notificationService;

    public OrderService(
        OrderRepository orderRepo, CartItemRepository cartRepo, MenuItemRepository menuRepo,
        PromoCodeRepository promoRepo, PromoService promoService, CustomizationPricingService pricing,
        CurrentUserService currentUserService, DtoMapper mapper,
        OrderEventPublisher eventPublisher, LoyaltyService loyaltyService,
        NotificationService notificationService
    ) {
        this.orderRepo = orderRepo;
        this.cartRepo = cartRepo;
        this.menuRepo = menuRepo;
        this.promoRepo = promoRepo;
        this.promoService = promoService;
        this.pricing = pricing;
        this.currentUserService = currentUserService;
        this.mapper = mapper;
        this.eventPublisher = eventPublisher;
        this.loyaltyService = loyaltyService;
        this.notificationService = notificationService;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public OrderDto placeOrder(PlaceOrderRequest req) {
        User user = currentUserService.requireCurrentUser();
        cartRepo.lockOwner(user.getId());
        // Lock each distinct product in primary-key order before loading eager cart associations.
        // Opposite cart insertion orders must never reverse the inventory lock order.
        for (Long itemId : cartRepo.orderedMenuIds(user.getId())) {
            if (menuRepo.lockStock(itemId) == null) {
                throw new ConflictException("One of your items is no longer available.");
            }
        }
        List<CartItem> cartItems = cartRepo.findByUserIdOrderByIdAsc(user.getId());
        if (cartItems.isEmpty()) {
            throw new ConflictException("Your bag is empty. Check your orders before trying again.");
        }
        if (req.orderType() == OrderType.DINE_IN && (req.tableNumber() == null || req.tableNumber().isBlank())) {
            throw new BadRequestException("Please enter your table number for Dine-In.");
        }
        if (req.orderType() == OrderType.DELIVERY && (req.deliveryAddress() == null || req.deliveryAddress().isBlank())) {
            throw new BadRequestException("Please enter a delivery address.");
        }

        Order order = new Order();
        order.setOrderNumber(generateOrderNumber());
        order.setUser(user);
        order.setOrderType(req.orderType());
        order.setTableNumber(trimOrNull(req.tableNumber()));
        order.setPickupTime(trimOrNull(req.pickupTime()));
        order.setDeliveryAddress(trimOrNull(req.deliveryAddress()));
        PaymentMethod pm = req.paymentMethod() == null ? PaymentMethod.UPI : req.paymentMethod();
        order.setPaymentMethod(pm);
        order.setPaymentStatus(pm == PaymentMethod.PAY_AT_COUNTER ? PaymentStatus.PAY_AT_COUNTER : PaymentStatus.SIMULATED_PAID);
        order.setStatus(OrderStatus.PLACED);
        order.setCustomerNotes(req.customerNotes() == null ? "" : req.customerNotes().trim());

        BigDecimal subtotal = BigDecimal.ZERO;
        for (CartItem ci : cartItems) {
            MenuItem m = ci.getMenuItem();
            if (!m.isAvailable() || m.getStockQuantity() < ci.getQuantity()) {
                throw new ConflictException(m.getName() + " does not have enough stock left.");
            }
            SelectedOptionsDto opts = pricing.deserializeOptions(ci.getSelectedOptionsJson());
            BigDecimal unitPrice = pricing.calculateUnitPrice(m.getPrice(), m.getCustomizationType(), opts);
            BigDecimal lineTotal = CustomizationPricingService.money(unitPrice.multiply(BigDecimal.valueOf(ci.getQuantity())));
            subtotal = subtotal.add(lineTotal);

            m.setStockQuantity(m.getStockQuantity() - ci.getQuantity());

            OrderItem oi = new OrderItem();
            oi.setMenuItem(m);
            oi.setItemNameSnapshot(m.getName());
            oi.setItemImageSnapshot(m.getImageUrl());
            oi.setCategoryNameSnapshot(m.getCategory().getName());
            oi.setSelectedOptionsSummary(pricing.summarizeOptions(opts));
            oi.setUnitPrice(unitPrice);
            oi.setQuantity(ci.getQuantity());
            oi.setLineTotal(lineTotal);
            order.addItem(oi);
        }

        TotalsDto totals = pricing.calculateOrderTotals(subtotal, BigDecimal.ZERO, req.orderType());
        if (req.promoCode() != null && !req.promoCode().isBlank()) {
            PromoValidationResponse check = promoService.evaluate(user.getId(), req.promoCode(), subtotal, req.orderType());
            if (!check.valid()) {
                throw new BadRequestException(check.message());
            }
            PromoCode promo = promoRepo.findByCodeIgnoreCase(check.code()).orElseThrow();
            promo.setTimesUsed(promo.getTimesUsed() + 1);
            promoRepo.save(promo);
            order.setPromoCode(promo.getCode());
            totals = new TotalsDto(check.subtotal(), check.discountAmount(), check.taxAmount(), check.deliveryFee(), check.totalAmount());
        }

        order.setSubtotal(totals.subtotal());
        order.setDiscountAmount(totals.discountAmount());
        order.setTaxAmount(totals.taxAmount());
        order.setDeliveryFee(totals.deliveryFee());
        order.setTotalAmount(totals.totalAmount());

        Order saved = orderRepo.save(order);
        cartRepo.deleteByUserId(user.getId());
        OrderDto dto = mapper.toOrderDto(saved);
        notificationService.notifyInApp(
            user.getId(),
            "Order placed: " + saved.getOrderNumber(),
            "Our baristas received your " + saved.getOrderType().name().replace('_', ' ') + " order."
        );
        eventPublisher.publish(dto);
        return dto;
    }

    @Transactional(readOnly = true)
    public List<OrderDto> myOrders() {
        User user = currentUserService.requireCurrentUser();
        return orderRepo.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
            .map(mapper::toOrderDto).toList();
    }

    @Transactional(readOnly = true)
    public OrderDto getByOrderNumber(String orderNumber) {
        User user = currentUserService.requireCurrentUser();
        Order order = orderRepo.findByOrderNumber(orderNumber)
            .orElseThrow(() -> new NotFoundException("Order not found."));
        if (!order.getUser().getId().equals(user.getId()) && !currentUserService.isStaff(user)) {
            throw new ForbiddenException("You cannot view this order.");
        }
        return mapper.toOrderDto(order);
    }

    @Transactional
    public OrderDto cancelMyOrder(String orderNumber) {
        User user = currentUserService.requireCurrentUser();
        Order order = orderRepo.findByOrderNumber(orderNumber)
            .orElseThrow(() -> new NotFoundException("Order not found."));
        if (!order.getUser().getId().equals(user.getId()) && !currentUserService.isAdmin(user)) {
            throw new ForbiddenException("You cannot cancel this order.");
        }
        if (order.getStatus() != OrderStatus.PLACED) {
            throw new ConflictException("Only newly placed orders can be cancelled.");
        }
        order.setStatus(OrderStatus.CANCELLED);
        restoreStock(order);
        OrderDto dto = mapper.toOrderDto(orderRepo.saveAndFlush(order));
        notificationService.notifyInApp(
            order.getUser().getId(),
            "Order cancelled: " + order.getOrderNumber(),
            "Your order has been cancelled and reserved stock restored."
        );
        eventPublisher.publish(dto);
        return dto;
    }

    @Transactional
    public OrderDto updateStatusAdmin(Long orderId, OrderStatus nextStatus) {
        Order order = orderRepo.findById(orderId)
            .orElseThrow(() -> new NotFoundException("Order not found."));
        Set<OrderStatus> allowed = ALLOWED_TRANSITIONS.getOrDefault(order.getStatus(), Set.of());
        if (!allowed.contains(nextStatus)) {
            throw new ConflictException("Cannot move order from " + order.getStatus() + " to " + nextStatus + ".");
        }
        order.setStatus(nextStatus);
        if (nextStatus == OrderStatus.CANCELLED) {
            restoreStock(order);
        }
        Order saved = orderRepo.saveAndFlush(order);
        if (nextStatus == OrderStatus.COMPLETED) {
            loyaltyService.awardForCompletedOrder(saved);
        }
        notificationService.notifyInApp(
            saved.getUser().getId(),
            "Order " + saved.getOrderNumber() + " is " + nextStatus.name(),
            "Track live status from your Orders page."
        );
        OrderDto dto = mapper.toOrderDto(saved);
        eventPublisher.publish(dto);
        return dto;
    }

    private void restoreStock(Order order) {
        for (OrderItem oi : order.getItems()) {
            if (oi.getMenuItem() != null) {
                MenuItem m = oi.getMenuItem();
                m.setStockQuantity(m.getStockQuantity() + oi.getQuantity());
                menuRepo.save(m);
            }
        }
    }

    private String generateOrderNumber() {
        String candidate;
        do {
            candidate = "KV-" + Year.now().getValue() + "-" + orderSeq.incrementAndGet();
        } while (orderRepo.findByOrderNumber(candidate).isPresent());
        return candidate;
    }

    private String trimOrNull(String v) {
        return (v == null || v.isBlank()) ? null : v.trim();
    }
}
