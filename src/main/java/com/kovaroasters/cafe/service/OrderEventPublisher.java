package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.CafeDtos.OrderDto;
import com.kovaroasters.cafe.entity.enums.OrderStatus;
import com.kovaroasters.cafe.entity.enums.PaymentStatus;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Service
public class OrderEventPublisher {

    private static final long EMITTER_TIMEOUT_MS = 30 * 60 * 1000L;
    private final ApplicationEventPublisher events;
    private final Map<String, List<SseEmitter>> orderChannels = new ConcurrentHashMap<>();
    private final List<SseEmitter> kitchenChannel = new CopyOnWriteArrayList<>();

    record OrderUpdate(String orderNumber, OrderStatus status, PaymentStatus paymentStatus, Instant updatedAt) {}

    public OrderEventPublisher(ApplicationEventPublisher events) {
        this.events = events;
    }

    public SseEmitter subscribeOrder(String orderNumber) {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT_MS);
        orderChannels.compute(orderNumber, (key, listeners) -> {
            if (listeners == null) listeners = new CopyOnWriteArrayList<>();
            listeners.add(emitter);
            return listeners;
        });
        Runnable cleanup = () -> unsubscribe(orderNumber, emitter);
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(e -> cleanup.run());
        if (!sendQuiet(emitter, "connected", Map.of("orderNumber", orderNumber))) cleanup.run();
        return emitter;
    }

    private void unsubscribe(String orderNumber, SseEmitter emitter) {
        orderChannels.computeIfPresent(orderNumber, (key, listeners) -> {
            listeners.remove(emitter);
            return listeners.isEmpty() ? null : listeners;
        });
    }

    public SseEmitter subscribeKitchen() {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT_MS);
        kitchenChannel.add(emitter);
        Runnable cleanup = () -> kitchenChannel.remove(emitter);
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(e -> cleanup.run());
        if (!sendQuiet(emitter, "connected", Map.of("channel", "kitchen"))) cleanup.run();
        return emitter;
    }

    public void publish(OrderDto order) {
        events.publishEvent(new OrderUpdate(order.orderNumber(), order.status(), order.paymentStatus(), order.updatedAt()));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void broadcast(OrderUpdate order) {
        Map<String, Object> payload = Map.of(
            "orderNumber", order.orderNumber(),
            "status", order.status().name(),
            "paymentStatus", order.paymentStatus().name(),
            "updatedAt", String.valueOf(order.updatedAt())
        );
        List<SseEmitter> orderListeners = orderChannels.get(order.orderNumber());
        if (orderListeners != null) {
            for (SseEmitter emitter : orderListeners) {
                if (!sendQuiet(emitter, "order-update", payload)) {
                    unsubscribe(order.orderNumber(), emitter);
                }
            }
        }
        for (SseEmitter emitter : kitchenChannel) {
            if (!sendQuiet(emitter, "kitchen-update", payload)) {
                kitchenChannel.remove(emitter);
            }
        }
    }

    private boolean sendQuiet(SseEmitter emitter, String eventName, Object data) {
        try {
            emitter.send(SseEmitter.event().name(eventName).data(data));
            return true;
        } catch (IOException | IllegalStateException ex) {
            emitter.complete();
            return false;
        }
    }
}
