package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.entity.AuditLog;
import com.kovaroasters.cafe.repository.AuditLogRepository;
import com.kovaroasters.cafe.security.CurrentUserService;
import org.springframework.stereotype.Service;

@Service
public class AuditService {

    private final AuditLogRepository auditRepo;
    private final CurrentUserService currentUserService;

    public AuditService(AuditLogRepository auditRepo, CurrentUserService currentUserService) {
        this.auditRepo = auditRepo;
        this.currentUserService = currentUserService;
    }

    public void record(String action, String targetRef, String details) {
        String actor = "system";
        try {
            actor = currentUserService.requireCurrentUser().getEmail();
        } catch (Exception ignored) {
            // system/webhook action
        }
        recordAs(actor, action, targetRef, details);
    }

    public void recordAs(String actorEmail, String action, String targetRef, String details) {
        String safeDetails = details == null ? "" : (details.length() > 395 ? details.substring(0, 395) : details);
        String safeTarget = targetRef == null ? "" : (targetRef.length() > 118 ? targetRef.substring(0, 118) : targetRef);
        auditRepo.save(new AuditLog(actorEmail, action, safeTarget, safeDetails));
    }
}
