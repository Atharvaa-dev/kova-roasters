package com.kovaroasters.cafe.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "kova")
public class AppProperties {

    private String brandName = "Kova Roasters";
    private Cors cors = new Cors();
    private Reservation reservation = new Reservation();
    private Security security = new Security();
    private Seed seed = new Seed();
    private Razorpay razorpay = new Razorpay();
    private Whatsapp whatsapp = new Whatsapp();
    private Mail mail = new Mail();

    public String getBrandName() { return brandName; }
    public void setBrandName(String brandName) { this.brandName = brandName; }
    public Cors getCors() { return cors; }
    public void setCors(Cors cors) { this.cors = cors; }
    public Reservation getReservation() { return reservation; }
    public void setReservation(Reservation reservation) { this.reservation = reservation; }
    public Security getSecurity() { return security; }
    public void setSecurity(Security security) { this.security = security; }
    public Seed getSeed() { return seed; }
    public void setSeed(Seed seed) { this.seed = seed; }
    public Razorpay getRazorpay() { return razorpay; }
    public void setRazorpay(Razorpay razorpay) { this.razorpay = razorpay; }
    public Whatsapp getWhatsapp() { return whatsapp; }
    public void setWhatsapp(Whatsapp whatsapp) { this.whatsapp = whatsapp; }
    public Mail getMail() { return mail; }
    public void setMail(Mail mail) { this.mail = mail; }

    public static class Cors {
        private List<String> allowedOrigins = List.of("http://localhost:5173");
        public List<String> getAllowedOrigins() { return allowedOrigins; }
        public void setAllowedOrigins(List<String> allowedOrigins) { this.allowedOrigins = allowedOrigins; }
    }

    public static class Reservation {
        private int maxCapacityPerSlot = 20;
        public int getMaxCapacityPerSlot() { return maxCapacityPerSlot; }
        public void setMaxCapacityPerSlot(int maxCapacityPerSlot) { this.maxCapacityPerSlot = maxCapacityPerSlot; }
    }

    public static class Security {
        private String jwtSecret = "";
        private long jwtExpirationSeconds = 86400;
        private long refreshExpirationSeconds = 604800;
        private boolean allowEphemeralJwtSecret = false;
        private boolean cookieSecure = false;
        public String getJwtSecret() { return jwtSecret; }
        public void setJwtSecret(String jwtSecret) { this.jwtSecret = jwtSecret; }
        public long getJwtExpirationSeconds() { return jwtExpirationSeconds; }
        public void setJwtExpirationSeconds(long jwtExpirationSeconds) { this.jwtExpirationSeconds = jwtExpirationSeconds; }
        public long getRefreshExpirationSeconds() { return refreshExpirationSeconds; }
        public void setRefreshExpirationSeconds(long refreshExpirationSeconds) { this.refreshExpirationSeconds = refreshExpirationSeconds; }
        public boolean isAllowEphemeralJwtSecret() { return allowEphemeralJwtSecret; }
        public void setAllowEphemeralJwtSecret(boolean allowEphemeralJwtSecret) { this.allowEphemeralJwtSecret = allowEphemeralJwtSecret; }
        public boolean isCookieSecure() { return cookieSecure; }
        public void setCookieSecure(boolean cookieSecure) { this.cookieSecure = cookieSecure; }
    }

    public static class Seed {
        private boolean enabled = false;
        private boolean catalogOnly;
        public boolean isCatalogOnly() { return catalogOnly; }
        public void setCatalogOnly(boolean catalogOnly) { this.catalogOnly = catalogOnly; }
        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
    }

    public static class Razorpay {
        private String keyId = "";
        private String keySecret = "";
        private String webhookSecret = "";
        public String getKeyId() { return keyId; }
        public void setKeyId(String keyId) { this.keyId = keyId; }
        public String getKeySecret() { return keySecret; }
        public void setKeySecret(String keySecret) { this.keySecret = keySecret; }
        public String getWebhookSecret() { return webhookSecret; }
        public void setWebhookSecret(String webhookSecret) { this.webhookSecret = webhookSecret; }
        public boolean isConfigured() {
            return keyId != null && !keyId.isBlank() && keySecret != null && !keySecret.isBlank();
        }
    }

    public static class Whatsapp {
        private boolean enabled = false;
        private String apiUrl = "";
        private String token = "";
        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
        public String getApiUrl() { return apiUrl; }
        public void setApiUrl(String apiUrl) { this.apiUrl = apiUrl; }
        public String getToken() { return token; }
        public void setToken(String token) { this.token = token; }
        public boolean isConfigured() {
            return enabled && apiUrl != null && !apiUrl.isBlank() && token != null && !token.isBlank();
        }
    }

    public static class Mail {
        private String from = "no-reply@kovaroasters.in";
        public String getFrom() { return from; }
        public void setFrom(String from) { this.from = from; }
    }
}
