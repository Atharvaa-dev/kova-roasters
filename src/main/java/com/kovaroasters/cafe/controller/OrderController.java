package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.CafeDtos.OrderDto;
import com.kovaroasters.cafe.dto.CafeDtos.PlaceOrderRequest;
import com.kovaroasters.cafe.service.OrderEventPublisher;
import com.kovaroasters.cafe.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Tag(name = "Orders", description = "Checkout, order history and live status updates.")
@SecurityRequirement(name = "bearerAuth")
@RestController
@RequestMapping("/api/v1/orders")
public class OrderController {

    private final OrderService orderService;
    private final OrderEventPublisher eventPublisher;

    public OrderController(OrderService orderService, OrderEventPublisher eventPublisher) {
        this.orderService = orderService;
        this.eventPublisher = eventPublisher;
    }

    @Operation(summary = "Place an order from my cart",
        description = "Rechecks prices and stock. Dine-in requires `tableNumber` and delivery requires `deliveryAddress`. A successful checkout clears the cart. Use PAY_AT_COUNTER for a demo.")
    @ApiErrors({409})
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrderDto placeOrder(@Valid @RequestBody PlaceOrderRequest req) {
        return orderService.placeOrder(req);
    }

    @Operation(summary = "List my recent orders")
    @GetMapping("/mine")
    public List<OrderDto> mine() {
        return orderService.myOrders();
    }

    @Operation(summary = "Get an order by its order number",
        description = "Available to the owner and staff.")
    @ApiErrors({403, 404})
    @GetMapping("/{orderNumber}")
    public OrderDto byOrderNumber(@PathVariable String orderNumber) {
        return orderService.getByOrderNumber(orderNumber);
    }

    @Operation(summary = "Watch an order change",
        description = "Server-sent events for the owner or staff. A connected event is followed by order-update events after committed changes. Use a streaming client for this long-lived request.")
    @ApiErrors({403, 404})
    @GetMapping(path = "/{orderNumber}/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(@PathVariable String orderNumber) {
        // Authorization enforced via getByOrderNumber before subscribing
        orderService.getByOrderNumber(orderNumber);
        return eventPublisher.subscribeOrder(orderNumber);
    }

    @Operation(summary = "Cancel a newly placed order",
        description = "Only PLACED orders can be cancelled here. Cancellation returns the items to stock.")
    @ApiErrors({403, 404, 409})
    @PostMapping("/{orderNumber}/cancel")
    public OrderDto cancel(@PathVariable String orderNumber) {
        return orderService.cancelMyOrder(orderNumber);
    }
}
