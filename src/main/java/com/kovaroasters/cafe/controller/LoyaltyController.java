package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.V2Dtos.LoyaltySummaryDto;
import com.kovaroasters.cafe.dto.V2Dtos.RedeemRewardResponse;
import com.kovaroasters.cafe.service.LoyaltyService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Rewards", description = "Kova Beans balance and reward redemptions.")
@SecurityRequirement(name = "bearerAuth")
@RestController
@RequestMapping("/api/v1/loyalty")
public class LoyaltyController {

    private final LoyaltyService loyaltyService;

    public LoyaltyController(LoyaltyService loyaltyService) {
        this.loyaltyService = loyaltyService;
    }

    @Operation(summary = "Get my points and rewards")
    @GetMapping("/me")
    public LoyaltySummaryDto myLoyalty() {
        return loyaltyService.mySummary();
    }

    @Operation(summary = "Redeem points for a reward")
    @ApiErrors({404, 409})
    @PostMapping("/redeem/{rewardId}")
    public RedeemRewardResponse redeem(@PathVariable Long rewardId) {
        return loyaltyService.redeem(rewardId);
    }
}
