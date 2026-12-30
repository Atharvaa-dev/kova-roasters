package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.config.AppProperties;
import com.kovaroasters.cafe.dto.V2Dtos.*;
import com.kovaroasters.cafe.entity.Order;
import com.kovaroasters.cafe.entity.PaymentTransaction;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.entity.enums.PaymentStatus;
import com.kovaroasters.cafe.exception.ApiExceptions.*;
import com.kovaroasters.cafe.repository.OrderRepository;
import com.kovaroasters.cafe.repository.PaymentTransactionRepository;
import com.kovaroasters.cafe.security.CurrentUserService;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RazorpayService {

    private static final Logger log = LoggerFactory.getLogger(RazorpayService.class);
    private static final Pattern JSON_ID = Pattern.compile("\"id\"\\s*:\\s*\"([^\"]+)\"");
    private static final Pattern JSON_ORDER_ID = Pattern.compile("\"order_id\"\\s*:\\s*\"([^\"]+)\"");
    private static final Pattern JSON_EVENT = Pattern.compile("\"event\"\\s*:\\s*\"([^\"]+)\"");

    private final AppProperties props;
    private final OrderRepository orderRepo;
    private final PaymentTransactionRepository txRepo;
    private final CurrentUserService currentUserService;
    private final NotificationService notificationService;
    private final HttpClient httpClient = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(8))
        .build();

    public RazorpayService(
        AppProperties props,
        OrderRepository orderRepo,
        PaymentTransactionRepository txRepo,
        CurrentUserService currentUserService,
        NotificationService notificationService
    ) {
        this.props = props;
        this.orderRepo = orderRepo;
        this.txRepo = txRepo;
        this.currentUserService = currentUserService;
        this.notificationService = notificationService;
    }

    public boolean isConfigured() {
        return props.getRazorpay().isConfigured();
    }

    public PaymentStatusResponse getStatus() {
        boolean configured = isConfigured();
        return new PaymentStatusResponse(
            configured,
            configured ? "LIVE_OR_TEST_KEY" : "DEMO",
            "RAZORPAY",
            configured ? props.getRazorpay().getKeyId() : "",
            configured
                ? "Razorpay gateway credentials detected. Server-side signature verification enabled."
                : "RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not configured. Running in honest demo mode."
        );
    }

    @Transactional
    public RazorpayOrderResponse createGatewayOrder(String orderNumber) {
        User user = currentUserService.requireCurrentUser();
        Order order = orderRepo.findByOrderNumber(orderNumber)
            .orElseThrow(() -> new NotFoundException("Order not found."));
        if (!order.getUser().getId().equals(user.getId()) && !currentUserService.isAdmin(user)) {
            throw new ForbiddenException("You cannot initiate payment for this order.");
        }
        long amountPaise = order.getTotalAmount().multiply(new BigDecimal("100")).longValueExact();
        if (!isConfigured()) {
            return new RazorpayOrderResponse(
                false, "DEMO", null, amountPaise, "INR", "",
                order.getOrderNumber(),
                "Razorpay credentials are not set. Use demo checkout or configure RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET."
            );
        }

        try {
            String auth = Base64.getEncoder().encodeToString(
                (props.getRazorpay().getKeyId() + ":" + props.getRazorpay().getKeySecret())
                    .getBytes(StandardCharsets.UTF_8)
            );
            String payload = "{\"amount\":" + amountPaise + ",\"currency\":\"INR\",\"receipt\":\"" + order.getOrderNumber() + "\"}";
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create("https://api.razorpay.com/v1/orders"))
                .timeout(Duration.ofSeconds(12))
                .header("Authorization", "Basic " + auth)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload))
                .build();
            HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() < 200 || res.statusCode() >= 300) {
                log.warn("Razorpay order creation failed: HTTP {}", res.statusCode());
                throw new BadRequestException("Payment gateway rejected order creation (HTTP " + res.statusCode() + ").");
            }
            Matcher matcher = JSON_ID.matcher(res.body());
            if (!matcher.find()) {
                throw new BadRequestException("Unexpected response from payment gateway.");
            }
            String providerOrderId = matcher.group(1);

            PaymentTransaction tx = new PaymentTransaction();
            tx.setOrderNumber(order.getOrderNumber());
            tx.setProviderOrderId(providerOrderId);
            tx.setAmount(order.getTotalAmount());
            tx.setStatus("CREATED");
            txRepo.save(tx);

            return new RazorpayOrderResponse(
                true, "RAZORPAY", providerOrderId, amountPaise, "INR",
                props.getRazorpay().getKeyId(), order.getOrderNumber(), "Gateway order created."
            );
        } catch (BadRequestException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Razorpay API error", ex);
            throw new BadRequestException("Could not contact Razorpay gateway. Please try again.");
        }
    }

    @Transactional
    public MessageResponse verifyPayment(RazorpayVerifyRequest req) {
        if (!isConfigured()) {
            throw new BadRequestException("Razorpay is not configured on this server.");
        }
        String payload = req.razorpayOrderId() + "|" + req.razorpayPaymentId();
        String expected = hmacSha256Hex(payload, props.getRazorpay().getKeySecret());
        if (!constantTimeEquals(expected, req.razorpaySignature())) {
            throw new ForbiddenException("Invalid payment signature.");
        }

        Order order = orderRepo.findByOrderNumber(req.orderNumber())
            .orElseThrow(() -> new NotFoundException("Order not found."));
        PaymentTransaction tx = txRepo.findByProviderOrderId(req.razorpayOrderId())
            .orElseThrow(() -> new NotFoundException("Payment transaction not found."));
        if (!"CAPTURED".equals(tx.getStatus())) {
            tx.setProviderPaymentId(req.razorpayPaymentId());
            tx.setStatus("CAPTURED");
            txRepo.save(tx);
            order.setPaymentStatus(PaymentStatus.SIMULATED_PAID); // enum compat
            orderRepo.save(order);
            notificationService.notifyInApp(
                order.getUser().getId(),
                "Payment verified for " + order.getOrderNumber(),
                "Payment reference " + req.razorpayPaymentId() + " confirmed securely."
            );
        }
        return new MessageResponse(true, "Payment verified successfully.", "RAZORPAY");
    }

    @Transactional
    public MessageResponse handleWebhook(String rawBody, String signature) {
        String webhookSecret = props.getRazorpay().getWebhookSecret();
        if (webhookSecret == null || webhookSecret.isBlank()) {
            return new MessageResponse(false, "RAZORPAY_WEBHOOK_SECRET not configured.", "RAZORPAY");
        }
        String expected = hmacSha256Hex(rawBody == null ? "" : rawBody, webhookSecret);
        if (!constantTimeEquals(expected, signature == null ? "" : signature)) {
            throw new ForbiddenException("Invalid webhook signature.");
        }
        Matcher eventMatcher = JSON_EVENT.matcher(rawBody);
        String event = eventMatcher.find() ? eventMatcher.group(1) : "";
        Matcher orderMatcher = JSON_ORDER_ID.matcher(rawBody);
        String providerOrderId = orderMatcher.find() ? orderMatcher.group(1) : "";
        if (!providerOrderId.isBlank() && event.contains("captured")) {
            txRepo.findByProviderOrderId(providerOrderId).ifPresent(tx -> {
                if (!"CAPTURED".equals(tx.getStatus())) {
                    tx.setStatus("CAPTURED");
                    txRepo.save(tx);
                }
            });
        }
        return new MessageResponse(true, "Webhook processed: " + event, "RAZORPAY");
    }

    public static String hmacSha256Hex(String data, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(raw);
        } catch (Exception ex) {
            throw new IllegalStateException("HMAC-SHA256 unavailable", ex);
        }
    }

    private boolean constantTimeEquals(String a, String b) {
        return MessageDigest.isEqual(
            a.getBytes(StandardCharsets.UTF_8),
            b.getBytes(StandardCharsets.UTF_8)
        );
    }
}
