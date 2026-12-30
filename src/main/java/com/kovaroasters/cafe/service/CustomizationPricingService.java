package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.CafeDtos.*;
import com.kovaroasters.cafe.entity.enums.CustomizationType;
import com.kovaroasters.cafe.entity.enums.OrderType;
import com.kovaroasters.cafe.exception.ApiExceptions.BadRequestException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import org.springframework.stereotype.Service;

@Service
public class CustomizationPricingService {

    public static final BigDecimal GST_RATE = new BigDecimal("0.05");
    public static final BigDecimal DELIVERY_FEE = new BigDecimal("40.00");
    public static final BigDecimal FREE_DELIVERY_THRESHOLD = new BigDecimal("500.00");

    private static final List<OptionDto> SIZES = List.of(
        new OptionDto("REGULAR", "Regular", money("0"), List.of("COFFEE")),
        new OptionDto("LARGE", "Large", money("60"), List.of("COFFEE"))
    );

    private static final List<OptionDto> MILKS = List.of(
        new OptionDto("WHOLE", "Whole Milk", money("0"), List.of("COFFEE")),
        new OptionDto("TONED", "Toned Milk", money("0"), List.of("COFFEE")),
        new OptionDto("OAT", "Oat Milk", money("60"), List.of("COFFEE")),
        new OptionDto("ALMOND", "Almond Milk", money("60"), List.of("COFFEE")),
        new OptionDto("SOY", "Soy Milk", money("40"), List.of("COFFEE"))
    );

    private static final List<OptionDto> BREW_METHODS = List.of(
        new OptionDto("ORIGAMI", "Origami", money("0"), List.of("POUR_OVER")),
        new OptionDto("V60", "V60", money("0"), List.of("POUR_OVER")),
        new OptionDto("CHEMEX", "Chemex", money("40"), List.of("POUR_OVER")),
        new OptionDto("AEROPRESS", "AeroPress", money("20"), List.of("POUR_OVER")),
        new OptionDto("FRENCH_PRESS", "French Press", money("0"), List.of("POUR_OVER"))
    );

    private static final List<OptionDto> SWEETNESS = List.of(
        new OptionDto("NO_SUGAR", "No Sugar", money("0"), List.of("COFFEE", "POUR_OVER")),
        new OptionDto("LIGHT", "Light", money("0"), List.of("COFFEE", "POUR_OVER")),
        new OptionDto("REGULAR", "Regular", money("0"), List.of("COFFEE", "POUR_OVER")),
        new OptionDto("EXTRA_SWEET", "Extra Sweet", money("0"), List.of("COFFEE", "POUR_OVER"))
    );

    private static final List<OptionDto> ICE_LEVELS = List.of(
        new OptionDto("NO_ICE", "No Ice", money("0"), List.of("COFFEE")),
        new OptionDto("LESS_ICE", "Less Ice", money("0"), List.of("COFFEE")),
        new OptionDto("REGULAR_ICE", "Regular Ice", money("0"), List.of("COFFEE")),
        new OptionDto("EXTRA_ICE", "Extra Ice", money("0"), List.of("COFFEE"))
    );

    private static final List<OptionDto> EXTRAS = List.of(
        new OptionDto("EXTRA_SHOT", "Extra Espresso Shot", money("60"), List.of("COFFEE", "POUR_OVER")),
        new OptionDto("VANILLA_SYRUP", "Vanilla Syrup", money("40"), List.of("COFFEE")),
        new OptionDto("CARAMEL_SYRUP", "Caramel Syrup", money("40"), List.of("COFFEE")),
        new OptionDto("CHOCOLATE_DRIZZLE", "Chocolate Drizzle", money("35"), List.of("COFFEE")),
        new OptionDto("WHIPPED_CREAM", "Whipped Cream", money("45"), List.of("COFFEE")),
        new OptionDto("SEA_SALT_CREAM", "Sea Salt Cream", money("50"), List.of("COFFEE")),
        new OptionDto("SOURDOUGH_SIDE", "Sourdough Side", money("70"), List.of("FOOD")),
        new OptionDto("AVOCADO_ADDON", "Avocado Add-on", money("90"), List.of("FOOD")),
        new OptionDto("WITH_ICE_CREAM", "Warm With Ice Cream", money("90"), List.of("DESSERT"))
    );

    public OptionsCatalogDto getCatalog() {
        return new OptionsCatalogDto(SIZES, MILKS, BREW_METHODS, EXTRAS, SWEETNESS, ICE_LEVELS);
    }

    public SelectedOptionsDto normalize(SelectedOptionsDto raw) {
        if (raw == null) return SelectedOptionsDto.empty();
        List<String> extras = raw.extras() == null
            ? List.of()
            : raw.extras().stream()
                .map(this::clean)
                .filter(Objects::nonNull)
                .distinct()
                .sorted()
                .toList();
        return new SelectedOptionsDto(
            clean(raw.size()),
            clean(raw.milk()),
            clean(raw.brewMethod()),
            clean(raw.sweetness()),
            extras,
            clean(raw.iceLevel())
        );
    }

    public BigDecimal calculateUnitPrice(BigDecimal basePrice, CustomizationType type, SelectedOptionsDto raw) {
        SelectedOptionsDto norm = normalize(raw);
        BigDecimal total = money(basePrice);
        if (norm.size() != null) total = total.add(requireApplicable(SIZES, norm.size(), "size", type).priceDelta());
        if (norm.milk() != null) total = total.add(requireApplicable(MILKS, norm.milk(), "milk", type).priceDelta());
        if (norm.brewMethod() != null) total = total.add(requireApplicable(BREW_METHODS, norm.brewMethod(), "brew method", type).priceDelta());
        if (norm.sweetness() != null) total = total.add(requireApplicable(SWEETNESS, norm.sweetness(), "sweetness", type).priceDelta());
        if (norm.iceLevel() != null) total = total.add(requireApplicable(ICE_LEVELS, norm.iceLevel(), "ice level", type).priceDelta());
        for (String extra : norm.extras()) {
            total = total.add(requireApplicable(EXTRAS, extra, "extra", type).priceDelta());
        }
        return money(total);
    }

    public List<String> resolveAppliedExtraLabels(SelectedOptionsDto raw) {
        SelectedOptionsDto norm = normalize(raw);
        List<String> labels = new ArrayList<>();
        for (String extra : norm.extras()) {
            find(EXTRAS, extra).ifPresent(o -> labels.add(o.label()));
        }
        return labels;
    }

    private OptionDto requireApplicable(List<OptionDto> list, String key, String group, CustomizationType type) {
        OptionDto opt = find(list, key)
            .orElseThrow(() -> new BadRequestException("Unknown " + group + " option key: " + key));
        if (type != null && !opt.applicableTypes().contains(type.name())) {
            throw new BadRequestException(opt.label() + " is not available for " + type.name() + " items.");
        }
        return opt;
    }

    public String computeOptionsHash(SelectedOptionsDto raw) {
        SelectedOptionsDto n = normalize(raw);
        return String.join("|",
            nullToEmpty(n.size()),
            nullToEmpty(n.milk()),
            nullToEmpty(n.brewMethod()),
            nullToEmpty(n.sweetness()),
            String.join(",", n.extras()),
            nullToEmpty(n.iceLevel())
        );
    }

    public String summarizeOptions(SelectedOptionsDto raw) {
        SelectedOptionsDto n = normalize(raw);
        List<String> parts = new ArrayList<>();
        find(SIZES, n.size()).ifPresent(o -> parts.add(o.label()));
        find(BREW_METHODS, n.brewMethod()).ifPresent(o -> parts.add(o.label()));
        find(MILKS, n.milk()).ifPresent(o -> parts.add(o.label()));
        find(ICE_LEVELS, n.iceLevel()).ifPresent(o -> parts.add(o.label()));
        find(SWEETNESS, n.sweetness()).ifPresent(o -> parts.add(o.label() + " sweetness"));
        for (String ex : n.extras()) {
            find(EXTRAS, ex).ifPresent(o -> parts.add(o.label()));
        }
        return String.join(" · ", parts);
    }

    public TotalsDto calculateOrderTotals(BigDecimal subtotal, BigDecimal discountAmount, OrderType orderType) {
        BigDecimal safeSub = money(subtotal).max(money("0"));
        BigDecimal safeDisc = money(discountAmount).max(money("0")).min(safeSub);
        BigDecimal taxable = safeSub.subtract(safeDisc).max(money("0"));
        BigDecimal tax = money(taxable.multiply(GST_RATE));
        BigDecimal delivery = (orderType == OrderType.DELIVERY
                && taxable.compareTo(BigDecimal.ZERO) > 0
                && taxable.compareTo(FREE_DELIVERY_THRESHOLD) < 0)
            ? DELIVERY_FEE
            : money("0");
        BigDecimal total = money(taxable.add(tax).add(delivery));
        return new TotalsDto(safeSub, safeDisc, tax, delivery, total);
    }

    public String serializeOptions(SelectedOptionsDto raw) {
        SelectedOptionsDto n = normalize(raw);
        return String.join(";",
            "size=" + nullToEmpty(n.size()),
            "milk=" + nullToEmpty(n.milk()),
            "brewMethod=" + nullToEmpty(n.brewMethod()),
            "sweetness=" + nullToEmpty(n.sweetness()),
            "extras=" + String.join(",", n.extras()),
            "iceLevel=" + nullToEmpty(n.iceLevel())
        );
    }

    public SelectedOptionsDto deserializeOptions(String encoded) {
        if (encoded == null || encoded.isBlank()) return SelectedOptionsDto.empty();
        Map<String, String> map = new HashMap<>();
        for (String part : encoded.split(";")) {
            int eq = part.indexOf('=');
            if (eq > 0) {
                map.put(part.substring(0, eq), part.substring(eq + 1));
            }
        }
        String extrasRaw = map.getOrDefault("extras", "");
        return normalize(new SelectedOptionsDto(
            map.get("size"), map.get("milk"), map.get("brewMethod"), map.get("sweetness"),
            Arrays.asList(extrasRaw.split(",")), map.get("iceLevel")
        ));
    }

    public static BigDecimal money(String val) {
        return new BigDecimal(val).setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal money(BigDecimal val) {
        return (val == null ? BigDecimal.ZERO : val).setScale(2, RoundingMode.HALF_UP);
    }

    private Optional<OptionDto> find(List<OptionDto> list, String key) {
        if (key == null || key.isBlank()) return Optional.empty();
        return list.stream().filter(o -> o.key().equalsIgnoreCase(key)).findFirst();
    }

    private String clean(String v) {
        return (v == null || v.isBlank()) ? null : v.trim().toUpperCase(Locale.ROOT);
    }

    private String nullToEmpty(String v) {
        return v == null ? "" : v;
    }
}
