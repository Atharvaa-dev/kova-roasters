package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.CafeDtos.OrderDto;
import com.kovaroasters.cafe.dto.CafeDtos.UpdateOrderStatusRequest;
import com.kovaroasters.cafe.entity.enums.OrderStatus;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.OrderRepository;
import com.kovaroasters.cafe.service.OrderEventPublisher;
import com.kovaroasters.cafe.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Tag(name = "Kitchen", description = "Requires ADMIN, MANAGER, BARISTA or STAFF access.")
@SecurityRequirement(name = "bearerAuth")
@RestController
@RequestMapping("/api/v1/kitchen")
@PreAuthorize("hasAnyRole('ADMIN','MANAGER','BARISTA','STAFF')")
public class KitchenController {

    private static final List<OrderStatus> ACTIVE_QUEUE = List.of(
        OrderStatus.PLACED, OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.READY
    );

    private final OrderRepository orderRepo;
    private final OrderService orderService;
    private final OrderEventPublisher publisher;
    private final DtoMapper mapper;

    public KitchenController(OrderRepository orderRepo, OrderService orderService,
                             OrderEventPublisher publisher, DtoMapper mapper) {
        this.orderRepo = orderRepo;
        this.orderService = orderService;
        this.publisher = publisher;
        this.mapper = mapper;
    }

    @Operation(summary = "List orders in the active kitchen queue")
    @GetMapping("/orders")
    public List<OrderDto> queue() {
        return orderRepo.findAllByOrderByCreatedAtDesc().stream()
            .filter(o -> ACTIVE_QUEUE.contains(o.getStatus()))
            .map(mapper::toOrderDto)
            .toList();
    }

    @Operation(summary = "Advance an order’s status",
        description = "Use the numeric order ID from the kitchen queue. Status changes must follow the order workflow.")
    @ApiErrors({404, 409})
    @PatchMapping("/orders/{id}/status")
    public OrderDto advance(@PathVariable Long id, @Valid @RequestBody UpdateOrderStatusRequest req) {
        return orderService.updateStatusAdmin(id, req.status());
    }

    @Operation(summary = "Watch the kitchen queue",
        description = "Server-sent events. A connected event is followed by kitchen-update events for committed order changes. Use a streaming client.")
    @GetMapping(path = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        return publisher.subscribeKitchen();
    }
}
