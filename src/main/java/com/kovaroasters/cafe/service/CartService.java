package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.entity.CartItem;
import com.kovaroasters.cafe.entity.MenuItem;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.entity.enums.OrderType;
import com.kovaroasters.cafe.exception.ApiExceptions.*;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.CartItemRepository;
import com.kovaroasters.cafe.repository.MenuItemRepository;
import com.kovaroasters.cafe.security.CurrentUserService;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CartService {

    private final CartItemRepository cartRepo;
    private final MenuItemRepository menuRepo;
    private final CustomizationPricingService pricing;
    private final CurrentUserService currentUserService;
    private final DtoMapper mapper;

    public CartService(CartItemRepository cartRepo, MenuItemRepository menuRepo,
                       CustomizationPricingService pricing, CurrentUserService currentUserService,
                       DtoMapper mapper) {
        this.cartRepo = cartRepo;
        this.menuRepo = menuRepo;
        this.pricing = pricing;
        this.currentUserService = currentUserService;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public CartDto getMyCart() {
        User u = currentUserService.requireCurrentUser();
        return buildCartDto(u.getId());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CartDto addItem(AddCartItemRequest req) {
        User u = currentUserService.requireCurrentUser();
        cartRepo.lockOwner(u.getId());
        addItemInternal(u, req);
        return buildCartDto(u.getId());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public MergeCartResponse mergeGuestCart(MergeCartRequest req) {
        User u = currentUserService.requireCurrentUser();
        cartRepo.lockOwner(u.getId());
        List<String> skipped = new ArrayList<>();
        for (AddCartItemRequest itemReq : req.items()) {
            try {
                addItemInternal(u, itemReq);
            } catch (BadRequestException | NotFoundException | ConflictException ex) {
                skipped.add(ex.getMessage());
            }
        }
        return new MergeCartResponse(buildCartDto(u.getId()), skipped);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CartDto updateQuantity(Long cartItemId, int quantity) {
        User u = currentUserService.requireCurrentUser();
        cartRepo.lockOwner(u.getId());
        CartItem line = cartRepo.findById(cartItemId)
            .orElseThrow(() -> new NotFoundException("Cart item not found."));
        if (!line.getUser().getId().equals(u.getId())) {
            throw new ForbiddenException("You cannot modify another user's cart.");
        }
        if (quantity <= 0) {
            cartRepo.delete(line);
        } else {
            MenuItem m = line.getMenuItem();
            if (!m.isAvailable()) {
                throw new ConflictException(m.getName() + " is no longer available.");
            }
            int othersQty = cartRepo.findByUserIdOrderByIdAsc(u.getId()).stream()
                .filter(c -> c.getMenuItem().getId().equals(m.getId()) && !c.getId().equals(line.getId()))
                .mapToInt(CartItem::getQuantity).sum();
            if (othersQty + quantity > m.getStockQuantity()) {
                throw new ConflictException("Only " + m.getStockQuantity() + " left for " + m.getName() + ".");
            }
            line.setQuantity(quantity);
            cartRepo.save(line);
        }
        return buildCartDto(u.getId());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CartDto removeItem(Long cartItemId) {
        User u = currentUserService.requireCurrentUser();
        cartRepo.lockOwner(u.getId());
        CartItem line = cartRepo.findById(cartItemId)
            .orElseThrow(() -> new NotFoundException("Cart item not found."));
        if (!line.getUser().getId().equals(u.getId())) {
            throw new ForbiddenException("You cannot remove another user's cart item.");
        }
        cartRepo.delete(line);
        return buildCartDto(u.getId());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CartDto clear() {
        User u = currentUserService.requireCurrentUser();
        cartRepo.lockOwner(u.getId());
        cartRepo.deleteByUserId(u.getId());
        return buildCartDto(u.getId());
    }

    private void addItemInternal(User u, AddCartItemRequest req) {
        if (req.quantity() < 1 || req.quantity() > 20) {
            throw new BadRequestException("Quantity must be between 1 and 20.");
        }
        MenuItem m = menuRepo.findById(req.menuItemId())
            .orElseThrow(() -> new NotFoundException("Menu item not found."));
        if (!m.isAvailable() || m.getStockQuantity() <= 0) {
            throw new ConflictException(m.getName() + " is currently sold out.");
        }
        SelectedOptionsDto normOpts = pricing.normalize(req.selectedOptions());
        String hash = pricing.computeOptionsHash(normOpts);
        BigDecimal unitPrice = pricing.calculateUnitPrice(m.getPrice(), m.getCustomizationType(), normOpts);

        int existingTotalForItem = cartRepo.findByUserIdOrderByIdAsc(u.getId()).stream()
            .filter(c -> c.getMenuItem().getId().equals(m.getId()))
            .mapToInt(CartItem::getQuantity).sum();
        if (existingTotalForItem + req.quantity() > m.getStockQuantity()) {
            throw new ConflictException("Only " + m.getStockQuantity() + " left for " + m.getName() + ".");
        }

        CartItem line = cartRepo.findByUserIdAndMenuItemIdAndOptionsHash(u.getId(), m.getId(), hash)
            .orElse(null);
        if (line != null && line.getQuantity() + req.quantity() > 20) {
            throw new BadRequestException("Maximum 20 units per customized line.");
        }
        if (line != null) {
            line.setQuantity(line.getQuantity() + req.quantity());
            line.setUnitPrice(unitPrice);
            if (req.notes() != null && !req.notes().isBlank()) line.setNotes(req.notes().trim());
        } else {
            line = new CartItem();
            line.setUser(u);
            line.setMenuItem(m);
            line.setQuantity(req.quantity());
            line.setSelectedOptionsJson(pricing.serializeOptions(normOpts));
            line.setOptionsHash(hash);
            line.setUnitPrice(unitPrice);
            line.setNotes(req.notes() == null ? "" : req.notes().trim());
        }
        cartRepo.save(line);
    }

    private CartDto buildCartDto(Long userId) {
        List<CartItemDto> items = cartRepo.findByUserIdOrderByIdAsc(userId).stream()
            .map(mapper::toCartItemDto).toList();
        BigDecimal subtotal = items.stream()
            .map(CartItemDto::lineTotal)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        int count = items.stream().mapToInt(CartItemDto::quantity).sum();
        TotalsDto totals = pricing.calculateOrderTotals(subtotal, BigDecimal.ZERO, OrderType.DELIVERY);
        return new CartDto(
            items, count, totals.subtotal(), totals.taxAmount(),
            CustomizationPricingService.FREE_DELIVERY_THRESHOLD, totals.deliveryFee()
        );
    }
}
