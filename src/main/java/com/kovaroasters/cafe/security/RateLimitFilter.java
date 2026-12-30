package com.kovaroasters.cafe.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Lightweight in-memory sliding-window limiter for authentication endpoints.
 * Keeps single-node deployments protected against brute-force bursts.
 * Replace with Redis/Bucket4j when scaling across multiple instances.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final int MAX_REQUESTS_PER_MINUTE = 60;
    private static final long WINDOW_MS = 60_000L;

    private final Map<String, Deque<Long>> buckets = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String uri = req.getRequestURI();
        boolean isAuthPost = "POST".equalsIgnoreCase(req.getMethod()) && (
            uri.equals("/api/v1/auth/login") ||
            uri.equals("/api/v1/auth/register") ||
            uri.equals("/api/v1/auth/forgot-password") ||
            uri.equals("/api/v1/newsletter")
        );
        if (!isAuthPost) {
            chain.doFilter(req, res);
            return;
        }

        String clientKey = resolveClientIp(req) + ":" + uri;
        long now = System.currentTimeMillis();
        Deque<Long> hits = buckets.computeIfAbsent(clientKey, k -> new ArrayDeque<>());
        boolean limited;
        synchronized (hits) {
            while (!hits.isEmpty() && now - hits.peekFirst() > WINDOW_MS) {
                hits.pollFirst();
            }
            if (hits.size() >= MAX_REQUESTS_PER_MINUTE) {
                limited = true;
            } else {
                hits.addLast(now);
                limited = false;
            }
        }
        if (limited) {
            res.setStatus(429);
            res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            res.setHeader("Retry-After", "60");
            res.getWriter().write("{\"type\":\"https://kovaroasters.in/errors/429\",\"title\":\"Too Many Requests\",\"status\":429,\"detail\":\"Too many attempts. Please wait a minute and try again.\"}");
            return;
        }
        chain.doFilter(req, res);
    }

    private String resolveClientIp(HttpServletRequest req) {
        String fwd = req.getHeader("X-Forwarded-For");
        if (fwd != null && !fwd.isBlank()) {
            return fwd.split(",")[0].trim();
        }
        return req.getRemoteAddr() == null ? "unknown" : req.getRemoteAddr();
    }
}
