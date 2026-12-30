package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.config.AppProperties;
import com.kovaroasters.cafe.entity.Notification;
import com.kovaroasters.cafe.repository.NotificationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepo;
    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final AppProperties props;

    @Value("${spring.mail.host:}")
    private String mailHost;

    public NotificationService(
        NotificationRepository notificationRepo,
        ObjectProvider<JavaMailSender> mailSenderProvider,
        AppProperties props
    ) {
        this.notificationRepo = notificationRepo;
        this.mailSenderProvider = mailSenderProvider;
        this.props = props;
    }

    public boolean isEmailConfigured() {
        return mailHost != null && !mailHost.isBlank() && mailSenderProvider.getIfAvailable() != null;
    }

    public boolean isWhatsappConfigured() {
        return props.getWhatsapp().isConfigured();
    }

    public void notifyInApp(Long userId, String title, String message) {
        notificationRepo.save(new Notification(userId, trim(title, 155), trim(message, 395), "IN_APP"));
    }

    /**
     * Attempts email delivery only when SMTP_HOST and JavaMailSender are genuinely configured.
     * Returns true ONLY if the SMTP server accepted the message.
     */
    public boolean sendEmailIfConfigured(String to, String subject, String body) {
        if (!isEmailConfigured()) {
            log.info("SMTP not configured — skipping outbound email to {} (subject: {})", to, subject);
            return false;
        }
        try {
            JavaMailSender sender = mailSenderProvider.getIfAvailable();
            if (sender == null) return false;
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(props.getMail().getFrom());
            msg.setTo(to);
            msg.setSubject(subject);
            msg.setText(body);
            sender.send(msg);
            return true;
        } catch (Exception ex) {
            log.warn("SMTP delivery failed for {}: {}", to, ex.getMessage());
            return false;
        }
    }

    private String trim(String s, int max) {
        if (s == null) return "";
        return s.length() > max ? s.substring(0, max) : s;
    }
}
