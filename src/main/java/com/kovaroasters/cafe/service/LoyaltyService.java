package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.dto.V2Dtos.*;
import com.kovaroasters.cafe.entity.LoyaltyTransaction;
import com.kovaroasters.cafe.entity.Order;
import com.kovaroasters.cafe.entity.RewardItem;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.exception.ApiExceptions.ConflictException;
import com.kovaroasters.cafe.exception.ApiExceptions.NotFoundException;
import com.kovaroasters.cafe.repository.LoyaltyTransactionRepository;
import com.kovaroasters.cafe.repository.RewardItemRepository;
import com.kovaroasters.cafe.security.CurrentUserService;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LoyaltyService {

    private final LoyaltyTransactionRepository txRepo;
    private final RewardItemRepository rewardRepo;
    private final CurrentUserService currentUserService;
    private final NotificationService notificationService;

    public LoyaltyService(
        LoyaltyTransactionRepository txRepo,
        RewardItemRepository rewardRepo,
        CurrentUserService currentUserService,
        NotificationService notificationService
    ) {
        this.txRepo = txRepo;
        this.rewardRepo = rewardRepo;
        this.currentUserService = currentUserService;
        this.notificationService = notificationService;
    }

    @Transactional
    public void awardForCompletedOrder(Order order) {
        if (order == null || order.getUser() == null || order.getOrderNumber() == null) return;
        String refKey = "ORDER-" + order.getOrderNumber();
        if (txRepo.existsByReferenceKey(refKey)) {
            return; // Idempotent: never double-award points
        }
        int pts = order.getTotalAmount().divide(java.math.BigDecimal.TEN, 0, RoundingMode.DOWN).intValue();
        if (pts <= 0) return;
        txRepo.save(new LoyaltyTransaction(
            order.getUser(),
            pts,
            "EARN",
            refKey,
            "Earned from order " + order.getOrderNumber()
        ));
        notificationService.notifyInApp(
            order.getUser().getId(),
            "+" + pts + " Kova Beans earned",
            "Thank you for completing order " + order.getOrderNumber() + "."
        );
    }

    @Transactional(readOnly = true)
    public LoyaltySummaryDto mySummary() {
        User u = currentUserService.requireCurrentUser();
        int balance = txRepo.sumPointsByUserId(u.getId());
        int earned = txRepo.sumEarnedPointsByUserId(u.getId());
        String tier;
        String nextTier;
        int toNext;
        if (earned >= 1500) {
            tier = "Platinum Barista";
            nextTier = "Max Tier";
            toNext = 0;
        } else if (earned >= 800) {
            tier = "Gold Espresso";
            nextTier = "Platinum Barista";
            toNext = 1500 - earned;
        } else if (earned >= 300) {
            tier = "Silver Roast";
            nextTier = "Gold Espresso";
            toNext = 800 - earned;
        } else {
            tier = "Bronze Bean";
            nextTier = "Silver Roast";
            toNext = 300 - earned;
        }

        List<RewardItemDto> rewards = rewardRepo.findByActiveTrueOrderByPointsCostAsc().stream()
            .map(r -> new RewardItemDto(r.getId(), r.getCode(), r.getTitle(), r.getDescription(), r.getPointsCost(), r.isActive()))
            .toList();
        List<LoyaltyTxDto> txs = txRepo.findByUserIdOrderByCreatedAtDesc(u.getId()).stream()
            .map(t -> new LoyaltyTxDto(t.getId(), t.getPoints(), t.getTxType(), t.getReferenceKey(), t.getDescription(), t.getCreatedAt()))
            .toList();
        return new LoyaltySummaryDto(balance, earned, tier, nextTier, toNext, rewards, txs);
    }

    @Transactional
    public RedeemRewardResponse redeem(Long rewardId) {
        User u = currentUserService.requireCurrentUser();
        RewardItem reward = rewardRepo.findById(rewardId)
            .orElseThrow(() -> new NotFoundException("Reward not found."));
        if (!reward.isActive()) {
            throw new ConflictException("This reward is no longer active.");
        }
        int balance = txRepo.sumPointsByUserId(u.getId());
        if (balance < reward.getPointsCost()) {
            throw new ConflictException("You need " + (reward.getPointsCost() - balance) + " more Kova Beans for this reward.");
        }
        String voucher = "KOVA-" + reward.getCode().substring(0, Math.min(4, reward.getCode().length()))
            + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        txRepo.save(new LoyaltyTransaction(
            u,
            -reward.getPointsCost(),
            "REDEEM",
            voucher,
            "Redeemed: " + reward.getTitle() + " (Voucher " + voucher + ")"
        ));
        int newBalance = balance - reward.getPointsCost();
        notificationService.notifyInApp(
            u.getId(),
            "Reward unlocked: " + reward.getTitle(),
            "Show voucher code " + voucher + " at the Worli bar or apply on your next pickup."
        );
        return new RedeemRewardResponse(newBalance, reward.getTitle(), voucher, "Voucher generated! Show this code at the counter.");
    }
}
