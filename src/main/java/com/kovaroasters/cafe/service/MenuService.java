package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.entity.MenuItem;
import com.kovaroasters.cafe.exception.ApiExceptions.BadRequestException;
import com.kovaroasters.cafe.exception.ApiExceptions.NotFoundException;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.CategoryRepository;
import com.kovaroasters.cafe.repository.MenuItemRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MenuService {

    private final CategoryRepository categoryRepo;
    private final MenuItemRepository menuRepo;
    private final CustomizationPricingService pricing;
    private final DtoMapper mapper;
    private final MenuItemCache items;

    public MenuService(CategoryRepository categoryRepo, MenuItemRepository menuRepo,
                       CustomizationPricingService pricing, DtoMapper mapper, MenuItemCache items) {
        this.items = items;
        this.categoryRepo = categoryRepo;
        this.menuRepo = menuRepo;
        this.pricing = pricing;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public List<CategoryDto> getCategories() {
        return categoryRepo.withItemCounts();
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public PageResponse<MenuItemDto> getMenu(
        String category, String q, String dietary, Boolean iced, Boolean bestseller,
        Boolean caffeineFree, String sort, int page, int size
    ) {
        int safeSize = Math.max(1, Math.min(size, 100));
        int safePage = Math.max(0, page);
        if ((long) safePage * safeSize > Integer.MAX_VALUE) {
            throw new BadRequestException("Page offset is too large.");
        }
        String slug = normalized(category);
        var request = PageRequest.of(safePage, safeSize, menuSort(sort));
        var results = menuRepo.search("all".equals(slug) ? "" : slug, normalized(q), normalized(dietary),
            Boolean.TRUE.equals(iced), Boolean.TRUE.equals(bestseller), Boolean.TRUE.equals(caffeineFree), request);
        return new PageResponse<>(items.resolve(results.getContent()), safePage, safeSize,
            results.getTotalElements(), Math.max(1, results.getTotalPages()));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public List<MenuItemDto> getFeatured() {
        return items.resolve(menuRepo.featured());
    }

    public OptionsCatalogDto getOptions() {
        return pricing.getCatalog();
    }

    @Transactional(readOnly = true)
    public PriceQuoteResponse quote(Long menuItemId, PriceQuoteRequest req) {
        int qty = req == null ? 1 : req.quantity();
        if (qty < 1 || qty > 20) {
            throw new BadRequestException("Quantity must be between 1 and 20.");
        }
        MenuItem item = menuRepo.findById(menuItemId)
            .orElseThrow(() -> new NotFoundException("Menu item not found."));
        SelectedOptionsDto norm = pricing.normalize(req == null ? null : req.selectedOptions());
        BigDecimal basePrice = CustomizationPricingService.money(item.getPrice());
        BigDecimal unitPrice = pricing.calculateUnitPrice(basePrice, item.getCustomizationType(), norm);
        BigDecimal extrasDelta = CustomizationPricingService.money(unitPrice.subtract(basePrice));
        BigDecimal lineTotal = CustomizationPricingService.money(unitPrice.multiply(BigDecimal.valueOf(qty)));
        boolean available = item.isAvailable() && item.getStockQuantity() >= qty;
        return new PriceQuoteResponse(
            item.getId(),
            item.getSlug(),
            item.getName(),
            basePrice,
            extrasDelta,
            unitPrice,
            qty,
            lineTotal,
            available,
            item.getStockQuantity(),
            pricing.summarizeOptions(norm),
            pricing.resolveAppliedExtraLabels(norm)
        );
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public MenuItemDto getBySlug(String slug) {
        MenuItem item = menuRepo.findBySlug(slug)
            .orElseThrow(() -> new NotFoundException("Menu item not found."));
        var suggestions = menuRepo.pairings(item.getCategory().getId(), PageRequest.of(0, 3));
        return mapper.toMenuItemDto(item, items.resolve(suggestions));
    }

    private static String normalized(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }

    private static Sort menuSort(String sort) {
        Sort.Order primary = switch (normalized(sort)) {
            case "price_asc" -> Sort.Order.asc("price");
            case "price_desc" -> Sort.Order.desc("price");
            case "rating" -> Sort.Order.desc("averageRating");
            default -> Sort.Order.desc("bestseller");
        };
        return Sort.by(primary, Sort.Order.asc("id"));
    }
}
