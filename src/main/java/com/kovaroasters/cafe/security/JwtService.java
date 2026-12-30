package com.kovaroasters.cafe.security;

import com.kovaroasters.cafe.config.AppProperties;
import com.kovaroasters.cafe.entity.User;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);

    private final JwtEncoder encoder;
    private final JwtDecoder decoder;
    private final long expirationSeconds;

    public JwtService(AppProperties props) {
        AppProperties.Security sec = props.getSecurity();
        String configured = sec.getJwtSecret() == null ? "" : sec.getJwtSecret().trim();
        byte[] keyBytes;
        if (configured.isEmpty()) {
            if (!sec.isAllowEphemeralJwtSecret()) {
                throw new IllegalStateException(
                    "JWT_SECRET environment variable must be set (min 32 characters) when allow-ephemeral-jwt-secret=false."
                );
            }
            log.warn("JWT_SECRET not configured — generating ephemeral HMAC key for demo profile. Tokens reset on restart.");
            keyBytes = new byte[32];
            new SecureRandom().nextBytes(keyBytes);
        } else {
            keyBytes = configured.getBytes(StandardCharsets.UTF_8);
            if (keyBytes.length < 32) {
                throw new IllegalStateException("JWT_SECRET must be at least 32 bytes for HS256.");
            }
        }
        SecretKey key = new SecretKeySpec(keyBytes, "HmacSHA256");
        this.encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        this.decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        this.expirationSeconds = sec.getJwtExpirationSeconds();
    }

    public String generateToken(User user) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("kova-roasters")
                .issuedAt(now)
                .expiresAt(now.plusSeconds(expirationSeconds))
                .subject(user.getEmail())
                .claim("uid", user.getId())
                .claim("role", user.getRole().name())
                .claim("name", user.getName())
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    public JwtDecoder getDecoder() {
        return decoder;
    }

    public long getExpirationSeconds() {
        return expirationSeconds;
    }
}
