package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.dto.V2Dtos.*;
import com.kovaroasters.cafe.service.AdminService;
import com.kovaroasters.cafe.service.AuditService;
import com.kovaroasters.cafe.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Administration", description = "Requires the ADMIN role. Changes affect store data and customer accounts.")
@SecurityRequirement(name = "bearerAuth")
@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AdminService adminService;
    private final OrderService orderService;
    private final AuditService auditService;

    public AdminController(AdminService adminService, OrderService orderService, AuditService auditService) {
        this.adminService = adminService;
        this.orderService = orderService;
        this.auditService = auditService;
    }

    @Operation(summary = "Get sales analytics",
        description = "The reporting window is limited to 1–30 days.")
    @GetMapping("/analytics")
    public AdminAnalyticsDto analytics(@RequestParam(defaultValue = "7") int days) {
        return adminService.getAnalytics(days);
    }

    @Operation(summary = "List orders by status")
    @GetMapping("/orders")
    public List<OrderDto> orders(@RequestParam(required = false) String status) {
        return adminService.listOrders(status);
    }

    @Operation(summary = "Change an order’s status",
        description = "Use the numeric order ID. Orders progress from PLACED to CONFIRMED, PREPARING, READY and COMPLETED. Cancellation is allowed through PREPARING.")
    @ApiErrors({404, 409})
    @PatchMapping("/orders/{id}/status")
    public OrderDto updateOrderStatus(@PathVariable Long id, @Valid @RequestBody UpdateOrderStatusRequest req) {
        OrderDto dto = orderService.updateStatusAdmin(id, req.status());
        auditService.record("UPDATE_ORDER_STATUS", dto.orderNumber(), "Status -> " + req.status());
        return dto;
    }

    @Operation(summary = "List categories for editing")
    @GetMapping("/categories")
    public List<CategoryDto> categories() {
        return adminService.listCategories();
    }

    @Operation(summary = "Create a menu category")
    @ApiErrors({409})
    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryDto createCategory(@Valid @RequestBody WriteCategoryRequest req) {
        return adminService.createCategory(req);
    }

    @Operation(summary = "Update a menu category")
    @ApiErrors({404, 409})
    @PutMapping("/categories/{id}")
    public CategoryDto updateCategory(@PathVariable Long id, @Valid @RequestBody WriteCategoryRequest req) {
        return adminService.updateCategory(id, req);
    }

    @Operation(summary = "Create a menu item")
    @ApiErrors({404, 409})
    @PostMapping("/menu")
    @ResponseStatus(HttpStatus.CREATED)
    public MenuItemDto createMenu(@Valid @RequestBody MenuItemWriteRequest req) {
        return adminService.createMenuItem(req);
    }

    @Operation(summary = "Update a menu item")
    @ApiErrors({404, 409})
    @PutMapping("/menu/{id}")
    public MenuItemDto updateMenu(@PathVariable Long id, @Valid @RequestBody MenuItemWriteRequest req) {
        return adminService.updateMenuItem(id, req);
    }

    @Operation(summary = "Update item availability or stock")
    @ApiErrors({404, 409})
    @PatchMapping("/menu/{id}/availability")
    public MenuItemDto patchAvailability(@PathVariable Long id, @Valid @RequestBody AvailabilityPatchRequest req) {
        return adminService.patchAvailability(id, req);
    }

    @Operation(summary = "Delete a menu item")
    @ApiErrors({404, 409})
    @DeleteMapping("/menu/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMenu(@PathVariable Long id) {
        adminService.deleteMenuItem(id);
    }

    @Operation(summary = "List reservations by status")
    @GetMapping("/reservations")
    public List<ReservationDto> reservations(@RequestParam(required = false) String status) {
        return adminService.listReservations(status);
    }

    @Operation(summary = "Change a reservation’s status",
        description = "Confirm or cancel pending requests. Seated guests can only be marked as completed.")
    @ApiErrors({404, 409})
    @PatchMapping("/reservations/{id}/status")
    public ReservationDto updateReservationStatus(@PathVariable Long id, @Valid @RequestBody UpdateReservationStatusRequest req) {
        return adminService.updateReservationStatus(id, req.status());
    }

    @Operation(summary = "List promotions")
    @GetMapping("/promos")
    public List<PromoDto> promos() {
        return adminService.listPromos();
    }

    @Operation(summary = "Create a promo code")
    @ApiErrors({409})
    @PostMapping("/promos")
    @ResponseStatus(HttpStatus.CREATED)
    public PromoDto createPromo(@Valid @RequestBody CreatePromoRequest req) {
        return adminService.createPromo(req);
    }

    @Operation(summary = "Enable or disable a promo code")
    @ApiErrors({404})
    @PatchMapping("/promos/{id}/toggle")
    public PromoDto togglePromo(@PathVariable Long id) {
        return adminService.togglePromo(id);
    }

    @Operation(summary = "List customer and staff accounts")
    @GetMapping("/users")
    public List<UserDto> users() {
        return adminService.listUsers();
    }

    @Operation(summary = "Enable or disable an account")
    @ApiErrors({404, 409})
    @PatchMapping("/users/{id}/enabled")
    public UserDto toggleUser(@PathVariable Long id, @Valid @RequestBody ToggleEnabledRequest req) {
        return adminService.setUserEnabled(id, req.enabled());
    }

    @Operation(summary = "Change an account role")
    @ApiErrors({404, 409})
    @PatchMapping("/users/{id}/role")
    public UserDto updateRole(@PathVariable Long id, @Valid @RequestBody UpdateUserRoleRequest req) {
        return adminService.updateUserRole(id, req.role());
    }

    @Operation(summary = "Delete an account")
    @ApiErrors({404, 409})
    @DeleteMapping("/users/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteUser(@PathVariable Long id) {
        adminService.deleteUser(id);
    }

    @Operation(summary = "List inventory levels")
    @GetMapping("/inventory")
    public List<InventoryItemDto> inventory() {
        return adminService.listInventory();
    }

    @Operation(summary = "Create an inventory item")
    @ApiErrors({409})
    @PostMapping("/inventory")
    @ResponseStatus(HttpStatus.CREATED)
    public InventoryItemDto createInventory(@Valid @RequestBody CreateInventoryRequest req) {
        return adminService.createInventoryItem(req);
    }

    @Operation(summary = "Adjust inventory")
    @ApiErrors({404, 409})
    @PatchMapping("/inventory/{id}")
    public InventoryItemDto adjustInventory(@PathVariable Long id, @Valid @RequestBody AdjustInventoryRequest req) {
        return adminService.adjustInventory(id, req);
    }

    @Operation(summary = "List reviews for moderation")
    @GetMapping("/reviews")
    public List<AdminReviewDto> reviews() {
        return adminService.listAllReviews();
    }

    @Operation(summary = "Remove a review")
    @ApiErrors({404})
    @DeleteMapping("/reviews/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteReview(@PathVariable Long id) {
        adminService.deleteReviewAdmin(id);
    }

    @Operation(summary = "List rewards")
    @GetMapping("/rewards")
    public List<RewardItemDto> rewards() {
        return adminService.listRewards();
    }

    @Operation(summary = "Create a reward")
    @ApiErrors({409})
    @PostMapping("/rewards")
    @ResponseStatus(HttpStatus.CREATED)
    public RewardItemDto createReward(@Valid @RequestBody CreateRewardRequest req) {
        return adminService.createReward(req);
    }

    @Operation(summary = "Enable or disable a reward")
    @ApiErrors({404})
    @PatchMapping("/rewards/{id}/toggle")
    public RewardItemDto toggleReward(@PathVariable Long id) {
        return adminService.toggleReward(id);
    }

    @Operation(summary = "List audit log entries")
    @GetMapping("/audit-logs")
    public List<AuditLogDto> auditLogs() {
        return adminService.listAuditLogs();
    }

    @Operation(summary = "Check external integration status")
    @GetMapping("/settings/status")
    public IntegrationStatusDto settingsStatus() {
        return adminService.getIntegrationStatus();
    }

    @Operation(summary = "Download the sales report as CSV")
    @GetMapping(value = "/reports/sales.csv", produces = "text/csv;charset=UTF-8")
    public ResponseEntity<String> exportSalesCsv() {
        auditService.record("EXPORT_SALES_CSV", "orders", "Exported sales CSV report");
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"kova-roasters-sales.csv\"")
            .contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
            .body(adminService.exportSalesCsv());
    }
}
