package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.CafeDtos.ReviewDto;
import com.kovaroasters.cafe.dto.CafeDtos.UpsertReviewRequest;
import com.kovaroasters.cafe.service.ReviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Reviews", description = "Read public reviews or manage your own feedback.")
@RestController
@RequestMapping("/api/v1")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @Operation(summary = "List reviews for a menu item")
    @GetMapping("/menu/{menuItemId}/reviews")
    public List<ReviewDto> listByItem(@PathVariable Long menuItemId) {
        return reviewService.listByItem(menuItemId);
    }

    @Operation(summary = "Create or update my review",
        description = "A completed purchase of the item earns a verified purchase label.")
    @SecurityRequirement(name = "bearerAuth")
    @ApiErrors({404})
    @PostMapping("/menu/{menuItemId}/reviews")
    public ReviewDto upsert(@PathVariable Long menuItemId, @Valid @RequestBody UpsertReviewRequest req) {
        return reviewService.upsert(menuItemId, req);
    }

    @Operation(summary = "Delete a review")
    @SecurityRequirement(name = "bearerAuth")
    @ApiErrors({403, 404})
    @DeleteMapping("/reviews/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        reviewService.delete(id);
    }
}
