package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.config.ApiErrors;
import com.kovaroasters.cafe.dto.V2Dtos.NotificationDto;
import com.kovaroasters.cafe.dto.V2Dtos.NotificationFeedDto;
import com.kovaroasters.cafe.entity.Notification;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.exception.ApiExceptions.NotFoundException;
import com.kovaroasters.cafe.repository.NotificationRepository;
import com.kovaroasters.cafe.security.CurrentUserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Notifications", description = "In-app messages for the signed-in customer.")
@SecurityRequirement(name = "bearerAuth")
@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {

    private final NotificationRepository repo;
    private final CurrentUserService currentUserService;

    public NotificationController(NotificationRepository repo, CurrentUserService currentUserService) {
        this.repo = repo;
        this.currentUserService = currentUserService;
    }

    @Operation(summary = "Get my notification feed")
    @GetMapping
    @Transactional(readOnly = true)
    public NotificationFeedDto list() {
        User u = currentUserService.requireCurrentUser();
        long unread = repo.countByUserIdAndReadFalse(u.getId());
        List<NotificationDto> items = repo.findTop40ByUserIdOrderByCreatedAtDesc(u.getId()).stream()
            .map(n -> new NotificationDto(n.getId(), n.getTitle(), n.getMessage(), n.getChannel(), n.isRead(), n.getCreatedAt()))
            .toList();
        return new NotificationFeedDto(unread, items);
    }

    @Operation(summary = "Mark a notification as read")
    @ApiErrors({404})
    @PostMapping("/{id}/read")
    @Transactional
    public NotificationDto markRead(@PathVariable Long id) {
        User u = currentUserService.requireCurrentUser();
        Notification n = repo.findByIdAndUserId(id, u.getId())
            .orElseThrow(() -> new NotFoundException("Notification not found."));
        n.setRead(true);
        Notification saved = repo.save(n);
        return new NotificationDto(saved.getId(), saved.getTitle(), saved.getMessage(), saved.getChannel(), saved.isRead(), saved.getCreatedAt());
    }

    @Operation(summary = "Mark all my notifications as read")
    @PostMapping("/read-all")
    @Transactional
    public void markAllRead() {
        User u = currentUserService.requireCurrentUser();
        List<Notification> unread = repo.findByUserIdAndReadFalse(u.getId());
        unread.forEach(n -> n.setRead(true));
        repo.saveAll(unread);
    }
}
