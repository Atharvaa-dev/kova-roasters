package com.kovaroasters.cafe.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class SecurityHeadersFilter extends OncePerRequestFilter {

    @Value("${spring.h2.console.enabled:false}")
    private boolean h2ConsoleEnabled;

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
        String uri = req.getRequestURI();
        boolean isDevConsole = h2ConsoleEnabled && uri.startsWith("/h2-console");
        boolean isSwagger = uri.startsWith("/swagger-ui") || uri.startsWith("/v3/api-docs");
        if (!isDevConsole) {
            res.setHeader("X-Frame-Options", "DENY");
        }
        if (!isDevConsole && !isSwagger) {
            res.setHeader(
                "Content-Security-Policy",
                "default-src 'self'; " +
                "script-src 'self' https://checkout.razorpay.com; " +
                "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
                "font-src 'self' https://fonts.gstatic.com data:; " +
                "img-src 'self' data: blob: https://images.unsplash.com; " +
                "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com; " +
                "frame-src https://api.razorpay.com https://checkout.razorpay.com; " +
                "object-src 'none'; base-uri 'self';"
            );
        }
        chain.doFilter(req, res);
    }
}
