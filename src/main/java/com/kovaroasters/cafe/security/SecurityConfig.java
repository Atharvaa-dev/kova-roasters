package com.kovaroasters.cafe.security;

import com.kovaroasters.cafe.config.AppProperties;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Value("${spring.h2.console.enabled:false}")
    private boolean h2ConsoleEnabled;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtService jwtService, AppProperties props,
                                                   Environment environment) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource(props)))
            .csrf(csrf -> csrf.disable())
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> {
                // Use the actual connector port, never Host or forwarded request headers.
                auth.requestMatchers(HttpMethod.GET, "/actuator/health", "/actuator/health/liveness",
                    "/actuator/health/readiness", "/actuator/prometheus").access((authentication, context) -> {
                        int port = context.getRequest().getLocalPort();
                        return new AuthorizationDecision(port == environment.getProperty("local.management.port", Integer.class, -1)
                            && port != environment.getProperty("local.server.port", Integer.class, -1));
                    });
                auth.requestMatchers("/actuator", "/actuator/**").denyAll();
                auth.requestMatchers(
                    "/api/v1/health",
                    "/api/v1/auth/register",
                    "/api/v1/auth/login",
                    "/api/v1/auth/refresh",
                    "/api/v1/auth/logout",
                    "/api/v1/auth/forgot-password",
                    "/api/v1/auth/reset-password",
                    "/api/v1/payments/status",
                    "/api/v1/payments/razorpay/webhook",
                    "/swagger-ui/**",
                    "/swagger-ui.html",
                    "/v3/api-docs/**"
                ).permitAll();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/newsletter", "/api/v1/menu/*/quote").permitAll();
                auth.requestMatchers(HttpMethod.GET,
                    "/api/v1/categories",
                    "/api/v1/menu/**",
                    "/api/v1/tables",
                    "/api/v1/reservations/availability"
                ).permitAll();
                if (h2ConsoleEnabled) {
                    auth.requestMatchers("/h2-console/**").permitAll();
                }
                auth.requestMatchers("/api/v1/kitchen/**").hasAnyRole("ADMIN", "MANAGER", "BARISTA", "STAFF");
                auth.requestMatchers("/api/v1/admin/**").hasRole("ADMIN");
                auth.requestMatchers("/api/v1/**").authenticated();
                // Allow SPA static assets & client routes through (REST API is strictly secured above)
                auth.anyRequest().permitAll();
            })
            .oauth2ResourceServer(oauth2 -> oauth2
                .jwt(jwt -> jwt
                    .decoder(jwtService.getDecoder())
                    .jwtAuthenticationConverter(jwtAuthenticationConverter())
                )
                .authenticationEntryPoint((req, res, ex) ->
                    writeProblem(res, 401, "Unauthorized", "Please sign in to continue.", req.getRequestURI())
                )
            )
            .exceptionHandling(eh -> eh
                .authenticationEntryPoint((req, res, ex) ->
                    writeProblem(res, 401, "Unauthorized", "Please sign in to continue.", req.getRequestURI())
                )
                .accessDeniedHandler((req, res, ex) ->
                    writeProblem(res, 403, "Forbidden", "You do not have permission to perform this action.", req.getRequestURI())
                )
            );

        if (h2ConsoleEnabled) {
            http.headers(h -> h.frameOptions(f -> f.sameOrigin()));
        }

        return http.build();
    }

    @Bean
    public JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            String role = jwt.getClaimAsString("role");
            if (role == null || role.isBlank()) {
                return List.of();
            }
            return List.of(new SimpleGrantedAuthority("ROLE_" + role));
        });
        return converter;
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(AppProperties props) {
        CorsConfiguration cfg = new CorsConfiguration();
        cfg.setAllowedOrigins(props.getCors().getAllowedOrigins());
        cfg.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cfg.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept", "X-Razorpay-Signature"));
        cfg.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cfg);
        return source;
    }

    private void writeProblem(HttpServletResponse res, int status, String title, String detail, String instance)
            throws IOException {
        res.setStatus(status);
        res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        String body = """
            {"type":"https://kovaroasters.in/errors/%d","title":"%s","status":%d,"detail":"%s","instance":"%s"}
            """.formatted(status, jsonEsc(title), status, jsonEsc(detail), jsonEsc(instance)).trim();
        res.getWriter().write(body);
    }

    private String jsonEsc(String s) {
        if (s == null) return "";
        StringBuilder out = new StringBuilder(s.length() + 8);
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\b' -> out.append("\\b");
                case '\f' -> out.append("\\f");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                default -> {
                    if (c < 0x20) out.append(String.format("\\u%04x", (int) c));
                    else out.append(c);
                }
            }
        }
        return out.toString();
    }
}
