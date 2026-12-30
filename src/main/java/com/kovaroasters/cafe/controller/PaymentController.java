package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.V2Dtos.*;
import com.kovaroasters.cafe.service.RazorpayService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Payments", description = "Check the payment mode before using gateway operations.")
@RestController
@RequestMapping("/api/v1/payments")
public class PaymentController {

    private final RazorpayService razorpayService;

    public PaymentController(RazorpayService razorpayService) {
        this.razorpayService = razorpayService;
    }

    @Operation(summary = "Check whether Razorpay is configured")
    @GetMapping("/status")
    public PaymentStatusResponse status() {
        return razorpayService.getStatus();
    }

    @Operation(summary = "Create a Razorpay order",
        description = "Use a Kova order number. Without gateway credentials the response indicates demo mode.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiErrors({403, 404})
    @PostMapping("/razorpay/order")
    public RazorpayOrderResponse createOrder(@Valid @RequestBody RazorpayOrderRequest req) {
        return razorpayService.createGatewayOrder(req.orderNumber());
    }

    @Operation(summary = "Verify a checkout payment",
        description = "Requires a configured gateway and the values returned by Razorpay checkout.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiErrors({403, 404})
    @PostMapping("/razorpay/verify")
    public MessageResponse verify(@Valid @RequestBody RazorpayVerifyRequest req) {
        return razorpayService.verifyPayment(req);
    }

    @Operation(summary = "Receive a Razorpay webhook",
        description = "Provider callback only. The server checks the signature against the raw body when a webhook secret is configured.")
    @SecurityRequirement(name = "razorpaySignature")
    @ApiErrors({403})
    @PostMapping("/razorpay/webhook")
    public MessageResponse webhook(
        @RequestBody String rawBody,
        @Parameter(hidden = true) @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature
    ) {
        return razorpayService.handleWebhook(rawBody, signature);
    }
}
