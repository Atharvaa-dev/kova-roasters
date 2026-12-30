package com.kovaroasters.cafe.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "audit_logs")
public class AuditLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "actor_email", nullable = false, length = 180)
    private String actorEmail;

    @Column(nullable = false, length = 80)
    private String action;

    @Column(name = "target_ref", length = 120)
    private String targetRef = "";

    @Column(length = 400)
    private String details = "";

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    public AuditLog() {}
    public AuditLog(String actorEmail, String action, String targetRef, String details) {
        this.actorEmail = actorEmail; this.action = action; this.targetRef = targetRef; this.details = details;
    }

    public Long getId() { return id; }
    public String getActorEmail() { return actorEmail; }
    public String getAction() { return action; }
    public String getTargetRef() { return targetRef; }
    public String getDetails() { return details; }
    public Instant getCreatedAt() { return createdAt; }
}
