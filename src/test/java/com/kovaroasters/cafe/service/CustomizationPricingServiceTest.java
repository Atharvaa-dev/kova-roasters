package com.kovaroasters.cafe.service;

import static org.junit.jupiter.api.Assertions.*;

import com.kovaroasters.cafe.dto.CafeDtos.SelectedOptionsDto;
import com.kovaroasters.cafe.dto.CafeDtos.TotalsDto;
import com.kovaroasters.cafe.entity.enums.CustomizationType;
import com.kovaroasters.cafe.entity.enums.OrderType;
import com.kovaroasters.cafe.exception.ApiExceptions.BadRequestException;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class CustomizationPricingServiceTest {

    private CustomizationPricingService service;

    @BeforeEach
    void setUp() {
        service = new CustomizationPricingService();
    }

    @Test
    void chargesOnceForAnExtraRegardlessOfCasingAndWhitespace() {
        var repeated = new SelectedOptionsDto(null, null, null, null,
            List.of("EXTRA_SHOT", " extra_shot ", "Extra_Shot"));
        var single = new SelectedOptionsDto(null, null, null, null, List.of("EXTRA_SHOT"));

        assertEquals(new BigDecimal("350.00"),
            service.calculateUnitPrice(new BigDecimal("290.00"), CustomizationType.COFFEE, repeated));
        assertEquals(service.computeOptionsHash(single), service.computeOptionsHash(repeated));
        assertEquals(single, service.deserializeOptions("extras=extra_shot,EXTRA_SHOT"));
        assertEquals(List.of("Extra Espresso Shot"), service.resolveAppliedExtraLabels(repeated));
    }

    @Test
    void calculatesCoffeeUnitPriceWithSizeMilkAndExtras() {
        SelectedOptionsDto opts = new SelectedOptionsDto(
            "LARGE", "OAT", null, "LIGHT", List.of("EXTRA_SHOT")
        );
        BigDecimal unit = service.calculateUnitPrice(new BigDecimal("290.00"), CustomizationType.COFFEE, opts);
        assertEquals(new BigDecimal("470.00"), unit);
    }

    @Test
    void calculatesPourOverBrewMethodDelta() {
        SelectedOptionsDto opts = new SelectedOptionsDto(
            null, null, "CHEMEX", "NO_SUGAR", List.of()
        );
        BigDecimal unit = service.calculateUnitPrice(new BigDecimal("310.00"), CustomizationType.POUR_OVER, opts);
        assertEquals(new BigDecimal("350.00"), unit);
    }

    @Test
    void rejectsUnknownOptionKeys() {
        SelectedOptionsDto bad = new SelectedOptionsDto("MEGA", "WHOLE", null, null, List.of());
        assertThrows(BadRequestException.class, () ->
            service.calculateUnitPrice(new BigDecimal("290.00"), CustomizationType.COFFEE, bad)
        );
    }

    @Test
    void producesIdenticalHashRegardlessOfExtrasOrder() {
        String h1 = service.computeOptionsHash(
            new SelectedOptionsDto("LARGE", "OAT", null, "LIGHT", List.of("VANILLA_SYRUP", "EXTRA_SHOT"))
        );
        String h2 = service.computeOptionsHash(
            new SelectedOptionsDto("LARGE", "OAT", null, "LIGHT", List.of("EXTRA_SHOT", "VANILLA_SYRUP"))
        );
        String h3 = service.computeOptionsHash(
            new SelectedOptionsDto("REGULAR", "OAT", null, "LIGHT", List.of("EXTRA_SHOT", "VANILLA_SYRUP"))
        );
        assertEquals(h1, h2);
        assertNotEquals(h1, h3);
    }

    @Test
    void calculatesGstAndDeliveryFeeThresholdOnDiscountedSubtotal() {
        TotalsDto below = service.calculateOrderTotals(new BigDecimal("400.00"), new BigDecimal("50.00"), OrderType.DELIVERY);
        assertEquals(new BigDecimal("17.50"), below.taxAmount());
        assertEquals(new BigDecimal("40.00"), below.deliveryFee());
        assertEquals(new BigDecimal("407.50"), below.totalAmount());

        TotalsDto free = service.calculateOrderTotals(new BigDecimal("600.00"), new BigDecimal("100.00"), OrderType.DELIVERY);
        assertEquals(new BigDecimal("25.00"), free.taxAmount());
        assertEquals(new BigDecimal("0.00"), free.deliveryFee());
        assertEquals(new BigDecimal("525.00"), free.totalAmount());

        TotalsDto pickup = service.calculateOrderTotals(new BigDecimal("200.00"), BigDecimal.ZERO, OrderType.PICKUP);
        assertEquals(new BigDecimal("0.00"), pickup.deliveryFee());
        assertEquals(new BigDecimal("10.00"), pickup.taxAmount());
        assertEquals(new BigDecimal("210.00"), pickup.totalAmount());
    }

    @Test
    void clampsDiscountSoTotalNeverGoesNegative() {
        TotalsDto res = service.calculateOrderTotals(new BigDecimal("100.00"), new BigDecimal("250.00"), OrderType.DINE_IN);
        assertEquals(new BigDecimal("100.00"), res.discountAmount());
        assertEquals(new BigDecimal("0.00"), res.taxAmount());
        assertEquals(new BigDecimal("0.00"), res.totalAmount());
    }
}
