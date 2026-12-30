package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.dto.CafeDtos.PromoValidationResponse;
import com.kovaroasters.cafe.dto.CafeDtos.ValidatePromoRequest;
import com.kovaroasters.cafe.service.PromoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Promotions", description = "Check a promotion against the current cart.")
@SecurityRequirement(name = "bearerAuth")
@RestController
@RequestMapping("/api/v1/promos")
public class PromoController {

    private final PromoService promoService;

    public PromoController(PromoService promoService) {
        this.promoService = promoService;
    }

    @Operation(summary = "Validate a promo code",
        description = "Returns eligibility, a message and recalculated totals. The code is applied at checkout.")
    @PostMapping("/validate")
    public PromoValidationResponse validate(@Valid @RequestBody ValidatePromoRequest req) {
        return promoService.validateForCurrentCart(req);
    }
}
