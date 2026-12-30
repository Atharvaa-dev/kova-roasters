package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.dto.V2Dtos.*;
import com.kovaroasters.cafe.entity.*;
import com.kovaroasters.cafe.entity.enums.DiscountType;
import com.kovaroasters.cafe.entity.enums.OrderStatus;
import com.kovaroasters.cafe.entity.enums.ReservationStatus;
import com.kovaroasters.cafe.entity.enums.Role;
import com.kovaroasters.cafe.exception.ApiExceptions.*;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.*;
import com.kovaroasters.cafe.security.CurrentUserService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminService {

    private static final DateTimeFormatter DAY_LABEL = DateTimeFormatter.ofPattern("EEE d");

    private final OrderRepository orderRepo;
    private final OrderItemRepository orderItemRepo;
    private final MenuItemRepository menuRepo;
    private final CategoryRepository categoryRepo;
    private final CartItemRepository cartRepo;
    private final FavoriteRepository favoriteRepo;
    private final ReviewRepository reviewRepo;
    private final ReviewService reviewService;
    private final ReservationRepository reservationRepo;
    private final PromoCodeRepository promoRepo;
    private final UserRepository userRepo;
    private final InventoryItemRepository inventoryRepo;
    private final RewardItemRepository rewardRepo;
    private final AuditLogRepository auditRepo;
    private final LoyaltyTransactionRepository loyaltyTxRepo;
    private final SavedAddressRepository addressRepo;
    private final NotificationRepository notificationRepo;
    private final RefreshTokenRepository refreshTokenRepo;
    private final NewsletterSubscriberRepository newsletterRepo;
    private final AuditService auditService;
    private final RazorpayService razorpayService;
    private final NotificationService notificationService;
    private final CurrentUserService currentUserService;
    private final DtoMapper mapper;

    @Value("${spring.flyway.enabled:false}")
    private boolean flywayEnabled;

    public AdminService(
        OrderRepository orderRepo, OrderItemRepository orderItemRepo, MenuItemRepository menuRepo,
        CategoryRepository categoryRepo, CartItemRepository cartRepo, FavoriteRepository favoriteRepo,
        ReviewRepository reviewRepo, ReviewService reviewService, ReservationRepository reservationRepo,
        PromoCodeRepository promoRepo, UserRepository userRepo, InventoryItemRepository inventoryRepo,
        RewardItemRepository rewardRepo, AuditLogRepository auditRepo, LoyaltyTransactionRepository loyaltyTxRepo,
        SavedAddressRepository addressRepo, NotificationRepository notificationRepo,
        RefreshTokenRepository refreshTokenRepo, NewsletterSubscriberRepository newsletterRepo,
        AuditService auditService, RazorpayService razorpayService, NotificationService notificationService,
        CurrentUserService currentUserService, DtoMapper mapper
    ) {
        this.orderRepo = orderRepo;
        this.orderItemRepo = orderItemRepo;
        this.menuRepo = menuRepo;
        this.categoryRepo = categoryRepo;
        this.cartRepo = cartRepo;
        this.favoriteRepo = favoriteRepo;
        this.reviewRepo = reviewRepo;
        this.reviewService = reviewService;
        this.reservationRepo = reservationRepo;
        this.promoRepo = promoRepo;
        this.userRepo = userRepo;
        this.inventoryRepo = inventoryRepo;
        this.rewardRepo = rewardRepo;
        this.auditRepo = auditRepo;
        this.loyaltyTxRepo = loyaltyTxRepo;
        this.addressRepo = addressRepo;
        this.notificationRepo = notificationRepo;
        this.refreshTokenRepo = refreshTokenRepo;
        this.newsletterRepo = newsletterRepo;
        this.auditService = auditService;
        this.razorpayService = razorpayService;
        this.notificationService = notificationService;
        this.currentUserService = currentUserService;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public AdminAnalyticsDto getAnalytics(int days) {
        int safeDays = Math.max(1, Math.min(days, 30));
        List<Order> all = orderRepo.findAll();
        List<Order> valid = all.stream().filter(o -> o.getStatus() != OrderStatus.CANCELLED).toList();

        BigDecimal totalRevenue = valid.stream().map(Order::getTotalAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        long totalOrders = valid.size();
        BigDecimal avgOrder = totalOrders > 0
            ? totalRevenue.divide(BigDecimal.valueOf(totalOrders), 2, RoundingMode.HALF_UP)
            : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        long pendingOrders = all.stream()
            .filter(o -> o.getStatus() != OrderStatus.COMPLETED && o.getStatus() != OrderStatus.CANCELLED)
            .count();
        long activeRes = reservationRepo.countByStatusIn(ReservationService.ACTIVE_STATUSES);
        long lowStock = menuRepo.countByStockQuantityLessThanEqual(10);

        ZoneId zone = ZoneId.systemDefault();
        List<DailyRevenuePoint> daily = new ArrayList<>();
        for (int i = safeDays - 1; i >= 0; i--) {
            LocalDate day = LocalDate.now().minusDays(i);
            List<Order> dayOrders = valid.stream()
                .filter(o -> o.getCreatedAt() != null && o.getCreatedAt().atZone(zone).toLocalDate().equals(day))
                .toList();
            BigDecimal dayRev = dayOrders.stream().map(Order::getTotalAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
            daily.add(new DailyRevenuePoint(day.toString(), day.format(DAY_LABEL), CustomizationPricingService.money(dayRev), dayOrders.size()));
        }

        Map<String, CategoryBreakdownPoint> catMap = new HashMap<>();
        Map<String, TopItemPoint> itemMap = new HashMap<>();
        for (Order o : valid) {
            for (OrderItem oi : o.getItems()) {
                String catName = (oi.getCategoryNameSnapshot() != null && !oi.getCategoryNameSnapshot().isBlank())
                    ? oi.getCategoryNameSnapshot()
                    : (oi.getMenuItem() != null ? oi.getMenuItem().getCategory().getName() : "Other");
                CategoryBreakdownPoint prevCat = catMap.get(catName);
                catMap.put(catName, new CategoryBreakdownPoint(
                    catName,
                    CustomizationPricingService.money((prevCat == null ? BigDecimal.ZERO : prevCat.revenue()).add(oi.getLineTotal())),
                    (prevCat == null ? 0 : prevCat.count()) + oi.getQuantity()
                ));

                String itemKey = oi.getItemNameSnapshot();
                TopItemPoint prevItem = itemMap.get(itemKey);
                itemMap.put(itemKey, new TopItemPoint(
                    oi.getMenuItem() != null ? oi.getMenuItem().getId() : null,
                    oi.getItemNameSnapshot(),
                    (prevItem == null ? 0 : prevItem.quantitySold()) + oi.getQuantity(),
                    CustomizationPricingService.money((prevItem == null ? BigDecimal.ZERO : prevItem.revenue()).add(oi.getLineTotal()))
                ));
            }
        }

        List<CategoryBreakdownPoint> categories = catMap.values().stream()
            .sorted(Comparator.comparing(CategoryBreakdownPoint::revenue).reversed()).toList();
        List<TopItemPoint> topItems = itemMap.values().stream()
            .sorted(Comparator.comparingInt(TopItemPoint::quantitySold).reversed()).limit(5).toList();

        return new AdminAnalyticsDto(CustomizationPricingService.money(totalRevenue), totalOrders, avgOrder,
            pendingOrders, activeRes, lowStock, daily, categories, topItems);
    }

    @Transactional(readOnly = true)
    public List<OrderDto> listOrders(String status) {
        List<Order> list;
        if (status == null || status.isBlank()) {
            list = orderRepo.findAllByOrderByCreatedAtDesc();
        } else {
            try {
                list = orderRepo.findByStatusOrderByCreatedAtDesc(OrderStatus.valueOf(status.trim().toUpperCase()));
            } catch (IllegalArgumentException ex) {
                throw new BadRequestException("Invalid order status filter: " + status);
            }
        }
        return list.stream().map(mapper::toOrderDto).toList();
    }

    // --- Categories ---
    @Transactional(readOnly = true)
    public List<CategoryDto> listCategories() {
        return categoryRepo.withItemCounts();
    }

    @Transactional
    public CategoryDto createCategory(WriteCategoryRequest req) {
        String slug = (req.slug() == null || req.slug().isBlank()) ? slugify(req.name()) : slugify(req.slug());
        if (categoryRepo.findBySlug(slug).isPresent()) {
            throw new ConflictException("A category with slug '" + slug + "' already exists.");
        }
        Category c = new Category(req.name().trim(), slug, req.description() == null ? "" : req.description().trim(), req.displayOrder());
        Category saved = categoryRepo.save(c);
        auditService.record("CREATE_CATEGORY", saved.getSlug(), "Created category " + saved.getName());
        return mapper.toCategoryDto(saved, 0);
    }

    @Transactional
    public CategoryDto updateCategory(Long id, WriteCategoryRequest req) {
        Category c = categoryRepo.findById(id).orElseThrow(() -> new NotFoundException("Category not found."));
        c.setName(req.name().trim());
        c.setDescription(req.description() == null ? "" : req.description().trim());
        c.setDisplayOrder(req.displayOrder());
        Category saved = categoryRepo.save(c);
        auditService.record("UPDATE_CATEGORY", saved.getSlug(), "Updated category " + saved.getName());
        return mapper.toCategoryDto(saved, menuRepo.countByCategoryId(saved.getId()));
    }

    // --- Menu ---
    @Transactional
    public MenuItemDto createMenuItem(MenuItemWriteRequest req) {
        Category cat = categoryRepo.findById(req.categoryId())
            .orElseThrow(() -> new BadRequestException("Invalid category ID."));
        MenuItem m = new MenuItem();
        applyMenuFields(m, cat, req);
        String baseSlug = slugify(req.name());
        String slug = menuRepo.existsBySlug(baseSlug) ? baseSlug + "-" + System.currentTimeMillis() % 10000 : baseSlug;
        m.setSlug(slug);
        MenuItem saved = menuRepo.save(m);
        auditService.record("CREATE_MENU_ITEM", saved.getSlug(), "Created menu item " + saved.getName());
        return mapper.toMenuItemDto(saved);
    }

    @Transactional
    public MenuItemDto updateMenuItem(Long id, MenuItemWriteRequest req) {
        MenuItem m = menuRepo.findById(id).orElseThrow(() -> new NotFoundException("Menu item not found."));
        Category cat = categoryRepo.findById(req.categoryId())
            .orElseThrow(() -> new BadRequestException("Invalid category ID."));
        applyMenuFields(m, cat, req);
        MenuItem saved = menuRepo.save(m);
        auditService.record("UPDATE_MENU_ITEM", saved.getSlug(), "Updated menu item " + saved.getName());
        return mapper.toMenuItemDto(saved);
    }

    @Transactional
    public MenuItemDto patchAvailability(Long id, AvailabilityPatchRequest req) {
        MenuItem m = menuRepo.findById(id).orElseThrow(() -> new NotFoundException("Menu item not found."));
        if (req.available() != null) m.setAvailable(req.available());
        if (req.stockQuantity() != null) m.setStockQuantity(req.stockQuantity());
        MenuItem saved = menuRepo.save(m);
        auditService.record("PATCH_AVAILABILITY", saved.getSlug(),
            "available=" + saved.isAvailable() + ", stock=" + saved.getStockQuantity());
        return mapper.toMenuItemDto(saved);
    }

    @Transactional
    public void deleteMenuItem(Long id) {
        MenuItem m = menuRepo.findById(id).orElseThrow(() -> new NotFoundException("Menu item not found."));
        String slug = m.getSlug();
        List<OrderItem> referenced = orderItemRepo.findByMenuItemId(id);
        for (OrderItem oi : referenced) {
            oi.setMenuItem(null);
            orderItemRepo.save(oi);
        }
        cartRepo.deleteByMenuItemId(id);
        favoriteRepo.deleteByMenuItemId(id);
        reviewRepo.deleteByMenuItemId(id);
        menuRepo.delete(m);
        auditService.record("DELETE_MENU_ITEM", slug, "Deleted menu item ID " + id);
    }

    // --- Reservations ---
    @Transactional(readOnly = true)
    public List<ReservationDto> listReservations(String status) {
        List<Reservation> list;
        if (status == null || status.isBlank()) {
            list = reservationRepo.findAllByOrderByReservationDateDescTimeSlotDesc();
        } else {
            try {
                list = reservationRepo.findByStatusOrderByReservationDateDescTimeSlotDesc(
                    ReservationStatus.valueOf(status.trim().toUpperCase())
                );
            } catch (IllegalArgumentException ex) {
                throw new BadRequestException("Invalid reservation status filter: " + status);
            }
        }
        return list.stream().map(mapper::toReservationDto).toList();
    }

    @Transactional
    public ReservationDto updateReservationStatus(Long id, ReservationStatus status) {
        Reservation r = reservationRepo.findById(id).orElseThrow(() -> new NotFoundException("Reservation not found."));
        if (!r.getStatus().canTransitionTo(status)) {
            throw new ConflictException("Cannot move reservation from " + r.getStatus() + " to " + status + ".");
        }
        r.setStatus(status);
        Reservation saved = reservationRepo.save(r);
        notificationService.notifyInApp(
            saved.getUser().getId(),
            "Reservation " + saved.getReservationCode() + " is " + status.name(),
            "Date: " + saved.getReservationDate() + " · Party of " + saved.getPartySize()
        );
        auditService.record("UPDATE_RESERVATION", saved.getReservationCode(), "Status -> " + status);
        return mapper.toReservationDto(saved);
    }

    // --- Promos ---
    @Transactional(readOnly = true)
    public List<PromoDto> listPromos() {
        return promoRepo.findAll().stream().map(mapper::toPromoDto).toList();
    }

    @Transactional
    public PromoDto createPromo(CreatePromoRequest req) {
        String code = req.code().trim().toUpperCase();
        if (promoRepo.existsByCodeIgnoreCase(code)) {
            throw new ConflictException("A promo code with that name already exists.");
        }
        if (req.discountType() == DiscountType.PERCENTAGE
                && req.discountValue().compareTo(new BigDecimal("100")) > 0) {
            throw new BadRequestException("Percentage discount cannot exceed 100%.");
        }
        PromoCode p = new PromoCode();
        p.setCode(code);
        p.setDescription(req.description() == null ? "" : req.description().trim());
        p.setDiscountType(req.discountType());
        p.setDiscountValue(CustomizationPricingService.money(req.discountValue()));
        p.setMinOrderAmount(CustomizationPricingService.money(req.minOrderAmount()));
        p.setMaxDiscountAmount(req.maxDiscountAmount() != null ? CustomizationPricingService.money(req.maxDiscountAmount()) : null);
        p.setFirstOrderOnly(req.firstOrderOnly());
        p.setActive(true);
        p.setExpiresAt(req.expiresAt());
        p.setUsageLimit(req.usageLimit());
        PromoCode saved = promoRepo.save(p);
        auditService.record("CREATE_PROMO", saved.getCode(), saved.getDescription());
        return mapper.toPromoDto(saved);
    }

    @Transactional
    public PromoDto togglePromo(Long id) {
        PromoCode p = promoRepo.findById(id).orElseThrow(() -> new NotFoundException("Promo code not found."));
        p.setActive(!p.isActive());
        PromoCode saved = promoRepo.save(p);
        auditService.record("TOGGLE_PROMO", saved.getCode(), "active=" + saved.isActive());
        return mapper.toPromoDto(saved);
    }

    // --- Users & Roles ---
    @Transactional(readOnly = true)
    public List<UserDto> listUsers() {
        return userRepo.findAll().stream().map(mapper::toUserDto).toList();
    }

    @Transactional
    public UserDto setUserEnabled(Long id, boolean enabled) {
        User admin = currentUserService.requireCurrentUser();
        if (admin.getId().equals(id)) {
            throw new ConflictException("You cannot disable your own admin account.");
        }
        User u = userRepo.findById(id).orElseThrow(() -> new NotFoundException("User not found."));
        u.setEnabled(enabled);
        User saved = userRepo.save(u);
        auditService.record("SET_USER_ENABLED", saved.getEmail(), "enabled=" + enabled);
        return mapper.toUserDto(saved);
    }

    @Transactional
    public UserDto updateUserRole(Long id, Role role) {
        User admin = currentUserService.requireCurrentUser();
        if (admin.getId().equals(id) && role != Role.ADMIN) {
            throw new ConflictException("You cannot remove your own admin role.");
        }
        User u = userRepo.findById(id).orElseThrow(() -> new NotFoundException("User not found."));
        Role prev = u.getRole();
        u.setRole(role);
        User saved = userRepo.save(u);
        auditService.record("UPDATE_USER_ROLE", saved.getEmail(), prev + " -> " + role);
        return mapper.toUserDto(saved);
    }

    @Transactional
    public void deleteUser(Long id) {
        User admin = currentUserService.requireCurrentUser();
        if (admin.getId().equals(id)) {
            throw new ConflictException("You cannot delete your own admin account.");
        }
        User u = userRepo.findById(id).orElseThrow(() -> new NotFoundException("User not found."));
        if (orderRepo.existsByUserId(id) || reservationRepo.existsByUserId(id)) {
            throw new ConflictException("This customer has order or reservation history. Disable the account instead.");
        }
        String email = u.getEmail();
        cartRepo.deleteByUserId(id);
        favoriteRepo.deleteByUserId(id);
        loyaltyTxRepo.deleteByUserId(id);
        addressRepo.deleteByUserId(id);
        notificationRepo.deleteByUserId(id);
        refreshTokenRepo.deleteByUserId(id);
        List<MenuItem> affectedItems = reviewRepo.deleteByUserId(id).stream()
            .map(Review::getMenuItem)
            .distinct()
            .toList();
        reviewRepo.flush();
        for (MenuItem mi : affectedItems) {
            reviewService.recomputeRating(mi);
        }
        userRepo.delete(u);
        auditService.record("DELETE_USER", email, "Deleted customer account ID " + id);
    }

    // --- Inventory ---
    @Transactional(readOnly = true)
    public List<InventoryItemDto> listInventory() {
        return inventoryRepo.findAllByOrderByNameAsc().stream().map(this::toInventoryDto).toList();
    }

    @Transactional
    public InventoryItemDto createInventoryItem(CreateInventoryRequest req) {
        String sku = req.sku().trim().toUpperCase();
        if (inventoryRepo.existsBySkuIgnoreCase(sku)) {
            throw new ConflictException("SKU '" + sku + "' already exists.");
        }
        InventoryItem item = inventoryRepo.save(new InventoryItem(
            sku, req.name().trim(), req.unit().trim(),
            req.currentStock().setScale(2, RoundingMode.HALF_UP),
            req.minThreshold().setScale(2, RoundingMode.HALF_UP)
        ));
        auditService.record("CREATE_INVENTORY", item.getSku(), "Stock=" + item.getCurrentStock() + " " + item.getUnit());
        return toInventoryDto(item);
    }

    @Transactional
    public InventoryItemDto adjustInventory(Long id, AdjustInventoryRequest req) {
        InventoryItem item = inventoryRepo.findById(id)
            .orElseThrow(() -> new NotFoundException("Inventory item not found."));
        BigDecimal next = item.getCurrentStock().add(req.delta()).setScale(2, RoundingMode.HALF_UP);
        if (next.compareTo(BigDecimal.ZERO) < 0) {
            throw new ConflictException("Stock adjustment cannot reduce " + item.getName() + " below zero.");
        }
        item.setCurrentStock(next);
        InventoryItem saved = inventoryRepo.save(item);
        auditService.record("ADJUST_INVENTORY", saved.getSku(),
            "delta=" + req.delta() + ", next=" + next + (req.reason() != null ? " (" + req.reason() + ")" : ""));
        return toInventoryDto(saved);
    }

    // --- Reviews ---
    @Transactional(readOnly = true)
    public List<AdminReviewDto> listAllReviews() {
        return reviewRepo.findAll().stream()
            .sorted(Comparator.comparing(Review::getCreatedAt).reversed())
            .map(r -> new AdminReviewDto(
                r.getId(), r.getMenuItem().getId(), r.getMenuItem().getName(),
                r.getUser().getName(), r.getUser().getEmail(), r.getRating(), r.getComment(), r.getCreatedAt()
            ))
            .toList();
    }

    @Transactional
    public void deleteReviewAdmin(Long id) {
        Review r = reviewRepo.findById(id).orElseThrow(() -> new NotFoundException("Review not found."));
        MenuItem mi = r.getMenuItem();
        reviewRepo.delete(r);
        reviewRepo.flush();
        reviewService.recomputeRating(mi);
        auditService.record("DELETE_REVIEW", "REVIEW-" + id, "Removed review on " + mi.getName());
    }

    // --- Loyalty Rewards Admin ---
    @Transactional(readOnly = true)
    public List<RewardItemDto> listRewards() {
        return rewardRepo.findAllByOrderByPointsCostAsc().stream()
            .map(r -> new RewardItemDto(r.getId(), r.getCode(), r.getTitle(), r.getDescription(), r.getPointsCost(), r.isActive()))
            .toList();
    }

    @Transactional
    public RewardItemDto createReward(CreateRewardRequest req) {
        String code = req.code().trim().toUpperCase();
        if (rewardRepo.existsByCodeIgnoreCase(code)) {
            throw new ConflictException("Reward code already exists.");
        }
        RewardItem r = rewardRepo.save(new RewardItem(code, req.title().trim(),
            req.description() == null ? "" : req.description().trim(), req.pointsCost()));
        auditService.record("CREATE_REWARD", r.getCode(), r.getTitle() + " (" + r.getPointsCost() + " pts)");
        return new RewardItemDto(r.getId(), r.getCode(), r.getTitle(), r.getDescription(), r.getPointsCost(), r.isActive());
    }

    @Transactional
    public RewardItemDto toggleReward(Long id) {
        RewardItem r = rewardRepo.findById(id).orElseThrow(() -> new NotFoundException("Reward not found."));
        r.setActive(!r.isActive());
        RewardItem saved = rewardRepo.save(r);
        auditService.record("TOGGLE_REWARD", saved.getCode(), "active=" + saved.isActive());
        return new RewardItemDto(saved.getId(), saved.getCode(), saved.getTitle(), saved.getDescription(), saved.getPointsCost(), saved.isActive());
    }

    // --- Audit Logs, Settings & CSV Reports ---
    @Transactional(readOnly = true)
    public List<AuditLogDto> listAuditLogs() {
        return auditRepo.findTop100ByOrderByCreatedAtDesc().stream()
            .map(a -> new AuditLogDto(a.getId(), a.getActorEmail(), a.getAction(), a.getTargetRef(), a.getDetails(), a.getCreatedAt()))
            .toList();
    }

    @Transactional(readOnly = true)
    public IntegrationStatusDto getIntegrationStatus() {
        return new IntegrationStatusDto(
            razorpayService.isConfigured(),
            notificationService.isEmailConfigured(),
            notificationService.isWhatsappConfigured(),
            flywayEnabled,
            inventoryRepo.countLowStock(),
            newsletterRepo.count()
        );
    }

    @Transactional(readOnly = true)
    public String exportSalesCsv() {
        StringBuilder sb = new StringBuilder();
        sb.append("OrderNumber,Date,Customer,Email,OrderType,Status,PaymentMethod,PaymentStatus,Subtotal,Discount,Tax,DeliveryFee,Total\n");
        for (Order o : orderRepo.findAllByOrderByCreatedAtDesc()) {
            sb.append(csv(o.getOrderNumber())).append(',')
              .append(csv(String.valueOf(o.getCreatedAt()))).append(',')
              .append(csv(o.getUser().getName())).append(',')
              .append(csv(o.getUser().getEmail())).append(',')
              .append(csv(o.getOrderType().name())).append(',')
              .append(csv(o.getStatus().name())).append(',')
              .append(csv(o.getPaymentMethod().name())).append(',')
              .append(csv(o.getPaymentStatus().name())).append(',')
              .append(o.getSubtotal()).append(',')
              .append(o.getDiscountAmount()).append(',')
              .append(o.getTaxAmount()).append(',')
              .append(o.getDeliveryFee()).append(',')
              .append(o.getTotalAmount()).append('\n');
        }
        return sb.toString();
    }

    private InventoryItemDto toInventoryDto(InventoryItem i) {
        return new InventoryItemDto(
            i.getId(), i.getSku(), i.getName(), i.getUnit(),
            i.getCurrentStock(), i.getMinThreshold(),
            i.getCurrentStock().compareTo(i.getMinThreshold()) <= 0,
            i.getUpdatedAt()
        );
    }

    private String csv(String val) {
        if (val == null) return "\"\"";
        String safe = val;
        if (!safe.isEmpty() && "=+-@".indexOf(safe.charAt(0)) >= 0) {
            safe = "'" + safe; // Guard against CSV formula injection
        }
        return "\"" + safe.replace("\"", "\"\"") + "\"";
    }

    private void applyMenuFields(MenuItem m, Category cat, MenuItemWriteRequest req) {
        m.setCategory(cat);
        m.setName(req.name().trim());
        m.setDescription(req.description() == null ? "" : req.description().trim());
        m.setTastingNotes(req.tastingNotes() == null ? "" : req.tastingNotes().trim());
        m.setOrigin(req.origin() == null ? "" : req.origin().trim());
        m.setPrice(CustomizationPricingService.money(req.price()));
        m.setImageUrl(req.imageUrl() == null ? "" : req.imageUrl().trim());
        m.setDietaryTags(req.dietaryTags() == null ? new ArrayList<>() : new ArrayList<>(req.dietaryTags()));
        m.setIced(req.iced());
        m.setCaffeineFree(req.caffeineFree());
        m.setBestseller(req.bestseller());
        m.setAvailable(req.available());
        m.setStockQuantity(req.stockQuantity());
        m.setCustomizable(req.customizable());
        m.setCustomizationType(req.customizationType());
    }

    private String slugify(String text) {
        return text.toLowerCase().replaceAll("[^a-z0-9\\s-]", "").trim().replaceAll("\\s+", "-");
    }
}
