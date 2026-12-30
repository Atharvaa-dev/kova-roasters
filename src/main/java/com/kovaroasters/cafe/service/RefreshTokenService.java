package com.kovaroasters.cafe.service;

import com.kovaroasters.cafe.config.AppProperties;
import com.kovaroasters.cafe.entity.RefreshToken;
import com.kovaroasters.cafe.entity.User;
import com.kovaroasters.cafe.exception.ApiExceptions.UnauthorizedException;
import com.kovaroasters.cafe.repository.RefreshTokenRepository;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RefreshTokenService {

    public static final String COOKIE_NAME = "kova_refresh_token";
    private static final SecureRandom RNG = new SecureRandom();

    private final RefreshTokenRepository repo;
    private final AppProperties props;

    public RefreshTokenService(RefreshTokenRepository repo, AppProperties props) {
        this.repo = repo;
        this.props = props;
    }

    @Transactional
    public void issueCookie(User user, HttpServletResponse res) {
        byte[] raw = new byte[32];
        RNG.nextBytes(raw);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        String hash = sha256Hex(rawToken);
        Instant expires = Instant.now().plusSeconds(props.getSecurity().getRefreshExpirationSeconds());
        repo.save(new RefreshToken(user, hash, expires));
        setCookie(res, rawToken, (int) props.getSecurity().getRefreshExpirationSeconds());
    }

    @Transactional
    public User rotateCookie(HttpServletRequest req, HttpServletResponse res) {
        String rawToken = extractCookie(req);
        if (rawToken == null || rawToken.isBlank()) {
            throw new UnauthorizedException("Refresh token missing. Please sign in again.");
        }
        String hash = sha256Hex(rawToken);
        RefreshToken existing = repo.findByTokenHash(hash)
            .orElseThrow(() -> new UnauthorizedException("Refresh token not recognized."));
        if (existing.isRevoked() || existing.getExpiresAt().isBefore(Instant.now())) {
            throw new UnauthorizedException("Refresh session expired. Please sign in again.");
        }
        existing.setRevoked(true);
        repo.save(existing);
        User user = existing.getUser();
        issueCookie(user, res);
        return user;
    }

    @Transactional
    public void revokeCookie(HttpServletRequest req, HttpServletResponse res) {
        String rawToken = extractCookie(req);
        if (rawToken != null && !rawToken.isBlank()) {
            repo.findByTokenHash(sha256Hex(rawToken)).ifPresent(rt -> {
                rt.setRevoked(true);
                repo.save(rt);
            });
        }
        setCookie(res, "", 0);
    }

    @Transactional
    public void revokeAllForUser(Long userId) {
        repo.findByUserIdAndRevokedFalse(userId).forEach(rt -> {
            rt.setRevoked(true);
            repo.save(rt);
        });
    }

    private String extractCookie(HttpServletRequest req) {
        Cookie[] cookies = req.getCookies();
        if (cookies == null) return null;
        for (Cookie c : cookies) {
            if (COOKIE_NAME.equals(c.getName())) return c.getValue();
        }
        return null;
    }

    private void setCookie(HttpServletResponse res, String value, int maxAgeSeconds) {
        StringBuilder sb = new StringBuilder();
        sb.append(COOKIE_NAME).append("=").append(value)
          .append("; Path=/api/v1/auth; HttpOnly; SameSite=Lax; Max-Age=").append(maxAgeSeconds);
        if (props.getSecurity().isCookieSecure()) {
            sb.append("; Secure");
        }
        res.addHeader("Set-Cookie", sb.toString());
    }

    public static String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
