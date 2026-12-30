package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.CafeDtos.ReviewDto;
import com.kovaroasters.cafe.dto.CafeDtos.UpsertReviewRequest;
import com.kovaroasters.cafe.entity.MenuItem;
import com.kovaroasters.cafe.entity.Review;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.exception.ApiExceptions.ForbiddenException;
import com.kovaroasters.cafe.exception.ApiExceptions.NotFoundException;
import com.kovaroasters.cafe.mapper.DtoMapper;
import com.kovaroasters.cafe.repository.MenuItemRepository;
import com.kovaroasters.cafe.repository.ReviewRepository;
import com.kovaroasters.cafe.security.CurrentUserService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReviewService {

    private final ReviewRepository reviewRepo;
    private final MenuItemRepository menuRepo;
    private final CurrentUserService currentUserService;
    private final DtoMapper mapper;

    public ReviewService(ReviewRepository reviewRepo, MenuItemRepository menuRepo,
                         CurrentUserService currentUserService, DtoMapper mapper) {
        this.reviewRepo = reviewRepo;
        this.menuRepo = menuRepo;
        this.currentUserService = currentUserService;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public List<ReviewDto> listByItem(Long menuItemId) {
        return reviewRepo.findByMenuItemIdOrderByCreatedAtDesc(menuItemId).stream()
            .map(mapper::toReviewDto).toList();
    }

    @Transactional
    public ReviewDto upsert(Long menuItemId, UpsertReviewRequest req) {
        User u = currentUserService.requireCurrentUser();
        MenuItem m = menuRepo.findById(menuItemId)
            .orElseThrow(() -> new NotFoundException("Menu item not found."));
        Review review = reviewRepo.findByMenuItemIdAndUserId(menuItemId, u.getId()).orElseGet(() -> {
            Review r = new Review();
            r.setMenuItem(m);
            r.setUser(u);
            return r;
        });
        review.setRating(req.rating());
        review.setComment(req.comment().trim());
        Review saved = reviewRepo.save(review);
        recomputeRating(m);
        return mapper.toReviewDto(saved);
    }

    @Transactional
    public void delete(Long reviewId) {
        User u = currentUserService.requireCurrentUser();
        Review r = reviewRepo.findById(reviewId)
            .orElseThrow(() -> new NotFoundException("Review not found."));
        if (!r.getUser().getId().equals(u.getId()) && !currentUserService.isAdmin(u)) {
            throw new ForbiddenException("You cannot delete this review.");
        }
        MenuItem m = r.getMenuItem();
        reviewRepo.delete(r);
        recomputeRating(m);
    }

    public void recomputeRating(MenuItem m) {
        List<Review> all = reviewRepo.findByMenuItemIdOrderByCreatedAtDesc(m.getId());
        m.setReviewCount(all.size());
        if (all.isEmpty()) {
            m.setAverageRating(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        } else {
            double avg = all.stream().mapToInt(Review::getRating).average().orElse(0);
            m.setAverageRating(BigDecimal.valueOf(avg).setScale(2, RoundingMode.HALF_UP));
        }
        menuRepo.save(m);
    }
}
