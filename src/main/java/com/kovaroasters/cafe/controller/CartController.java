package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.service.CartService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Cart", description = "Manage the signed-in customer’s bag before checkout.")
@SecurityRequirement(name = "bearerAuth")
@RestController
@RequestMapping("/api/v1/cart")
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @Operation(summary = "Get my cart and estimated totals")
    @GetMapping
    public CartDto getCart() {
        return cartService.getMyCart();
    }

    @Operation(summary = "Add an item to my cart",
        description = "Use the numeric menu item ID and the same options as the price quote. Identical customizations share one line, up to 20 units.")
    @ApiErrors({404, 409})
    @PostMapping("/items")
    public CartDto addItem(@Valid @RequestBody AddCartItemRequest req) {
        return cartService.addItem(req);
    }

    @Operation(summary = "Merge a guest cart",
        description = "Returns the new cart and messages for items skipped because they are unavailable or invalid.")
    @PostMapping("/merge")
    public MergeCartResponse merge(@Valid @RequestBody MergeCartRequest req) {
        return cartService.mergeGuestCart(req);
    }

    @Operation(summary = "Change the quantity of a cart line",
        description = "Use the cart line ID. A quantity of zero removes the line.")
    @ApiErrors({403, 404, 409})
    @PatchMapping("/items/{id}")
    public CartDto updateQty(@PathVariable Long id, @Valid @RequestBody UpdateCartQtyRequest req) {
        return cartService.updateQuantity(id, req.quantity());
    }

    @Operation(summary = "Remove a cart line",
        description = "Use the cart line ID returned by the cart, not the menu item ID.")
    @ApiErrors({403, 404})
    @DeleteMapping("/items/{id}")
    public CartDto remove(@PathVariable Long id) {
        return cartService.removeItem(id);
    }

    @Operation(summary = "Empty my cart")
    @DeleteMapping
    public CartDto clear() {
        return cartService.clear();
    }
}
