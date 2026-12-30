package com.kovaroasters.cafe.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "saved_addresses")
public class SavedAddress {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 60)
    private String label;

    @Column(name = "address_line", nullable = false, length = 400)
    private String addressLine;

    @Column(length = 160)
    private String landmark = "";

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    public SavedAddress() {}
    public SavedAddress(User user, String label, String addressLine, String landmark) {
        this.user = user; this.label = label; this.addressLine = addressLine; this.landmark = landmark == null ? "" : landmark;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public String getLabel() { return label; }
    public String getAddressLine() { return addressLine; }
    public String getLandmark() { return landmark; }
    public Instant getCreatedAt() { return createdAt; }
}
