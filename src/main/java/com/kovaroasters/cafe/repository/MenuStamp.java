package com.kovaroasters.cafe.repository;

import java.time.Instant;

/** The current menu row plus the category fields that can change independently. */
public record MenuStamp(Long id, Long version, Instant updatedAt, Long categoryId,
                        String categorySlug, String categoryName) {}
