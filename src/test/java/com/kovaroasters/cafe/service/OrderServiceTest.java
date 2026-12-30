package com.kovaroasters.cafe.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.kovaroasters.cafe.entity.*;
import com.kovaroasters.cafe.entity.enums.*;
import com.kovaroasters.cafe.exception.ApiExceptions.ConflictException;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.*;
import com.kovaroasters.cafe.security.CurrentUserService;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock private OrderRepository orderRepo;
    @Mock private CartItemRepository cartRepo;
    @Mock private MenuItemRepository menuRepo;
    @Mock private PromoCodeRepository promoRepo;
    @Mock private CurrentUserService currentUserService;
    @Mock private OrderEventPublisher eventPublisher;
    @Mock private LoyaltyService loyaltyService;
    @Mock private NotificationService notificationService;
    private OrderService service;

    @BeforeEach
    void setUp() {
        CustomizationPricingService pricing = new CustomizationPricingService();
        PromoService promoService = new PromoService(promoRepo, orderRepo, cartRepo, pricing, currentUserService);
        DtoMapper mapper = new DtoMapper(pricing, orderRepo);
        service = new OrderService(
            orderRepo, cartRepo, menuRepo, promoRepo, promoService, pricing,
            currentUserService, mapper, eventPublisher, loyaltyService, notificationService
        );
    }

    @Test
    void rejectsIllegalOrderStatusTransitions() {
        Order completed = new Order();
        completed.setId(1L);
        completed.setStatus(OrderStatus.COMPLETED);
        when(orderRepo.findById(1L)).thenReturn(Optional.of(completed));

        assertThrows(ConflictException.class, () ->
            service.updateStatusAdmin(1L, OrderStatus.PREPARING)
        );
    }

    @Test
    void cancelsPlacedOrderRestoringStockAndRejectsDoubleCancel() {
        User owner = new User();
        owner.setId(10L);
        owner.setRole(Role.USER);

        MenuItem item = new MenuItem();
        item.setId(5L);
        item.setStockQuantity(8);

        OrderItem oi = new OrderItem();
        oi.setMenuItem(item);
        oi.setQuantity(2);
        oi.setItemNameSnapshot("Cortado");
        oi.setUnitPrice(new BigDecimal("230.00"));
        oi.setLineTotal(new BigDecimal("460.00"));

        Order order = new Order();
        order.setId(1L);
        order.setOrderNumber("KV-2026-1001");
        order.setUser(owner);
        order.setOrderType(OrderType.DINE_IN);
        order.setPaymentMethod(PaymentMethod.PAY_AT_COUNTER);
        order.setPaymentStatus(PaymentStatus.PAY_AT_COUNTER);
        order.setStatus(OrderStatus.PLACED);
        order.addItem(oi);

        when(currentUserService.requireCurrentUser()).thenReturn(owner);
        when(orderRepo.findByOrderNumber("KV-2026-1001")).thenReturn(Optional.of(order));
        when(orderRepo.saveAndFlush(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        var cancelled = service.cancelMyOrder("KV-2026-1001");
        assertEquals(OrderStatus.CANCELLED, cancelled.status());
        assertEquals(10, item.getStockQuantity());

        assertThrows(ConflictException.class, () -> service.cancelMyOrder("KV-2026-1001"));
        assertEquals(10, item.getStockQuantity());
    }
}
