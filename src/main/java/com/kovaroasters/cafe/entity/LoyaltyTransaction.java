package com.kovaroasters.cafe.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "loyalty_transactions")
public class LoyaltyTransaction {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private int points;

    @Column(name = "tx_type", nullable = false, length = 20)
    private String txType; // EARN or REDEEM

    @Column(name = "reference_key", unique = true, length = 80)
    private String referenceKey;

    @Column(nullable = false, length = 240)
    private String description;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    public LoyaltyTransaction() {}
    public LoyaltyTransaction(User user, int points, String txType, String referenceKey, String description) {
        this.user = user; this.points = points; this.txType = txType;
        this.referenceKey = referenceKey; this.description = description;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public int getPoints() { return points; }
    public String getTxType() { return txType; }
    public String getReferenceKey() { return referenceKey; }
    public String getDescription() { return description; }
    public Instant getCreatedAt() { return createdAt; }
}
