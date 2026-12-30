package com.kovaroasters.cafe.controller;

import com.kovaroasters.cafe.dto.V2Dtos.MessageResponse;
import com.kovaroasters.cafe.dto.V2Dtos.NewsletterRequest;
import com.kovaroasters.cafe.entity.NewsletterSubscriber;
import com.kovaroasters.cafe.repository.NewsletterSubscriberRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Newsletter", description = "Public newsletter signup.")
@RestController
@RequestMapping("/api/v1/newsletter")
public class NewsletterController {

    private final NewsletterSubscriberRepository repo;

    public NewsletterController(NewsletterSubscriberRepository repo) {
        this.repo = repo;
    }

    @Operation(summary = "Subscribe an email address")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public MessageResponse subscribe(@Valid @RequestBody NewsletterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (repo.existsByEmailIgnoreCase(email)) {
            return new MessageResponse(true, "You're already on the Worli Roastery Dispatch list.", "DATABASE");
        }
        repo.save(new NewsletterSubscriber(email));
        return new MessageResponse(true, "Welcome to the Kova Roastery Dispatch. Seasonal drops coming soon.", "DATABASE");
    }
}
