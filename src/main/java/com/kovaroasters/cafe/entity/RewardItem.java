package com.kovaroasters.cafe.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "reward_items")
public class RewardItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String code;

    @Column(nullable = false, length = 140)
    private String title;

    @Column(length = 300)
    private String description = "";

    @Column(name = "points_cost", nullable = false)
    private int pointsCost;

    @Column(nullable = false)
    private boolean active = true;

    public RewardItem() {}
    public RewardItem(String code, String title, String description, int pointsCost) {
        this.code = code; this.title = title; this.description = description; this.pointsCost = pointsCost;
    }

    public Long getId() { return id; }
    public String getCode() { return code; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public int getPointsCost() { return pointsCost; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
