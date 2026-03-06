package com.legacy.runlog.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
public class ApiKeyFilter extends OncePerRequestFilter {

    // application.properties: legacy.api-key=...
    @Value("${legacy.api-key:}")
    private String expectedApiKey;

    private static final String HEADER_NAME = "X-API-KEY";

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        /*
         * shouldNotFilter
         * ─────────────────────────────────────────────
         * ✔ 목적: "어떤 요청을 필터에서 검사하지 않을지" 결정
         * ✔ 정책:
         *   - OPTIONS: CORS 프리플라이트는 무조건 통과(프론트 POST 안정화)
         *   - GET: 대시보드 조회 편하게 열어둠
         *   - 나머지(POST/PUT/DELETE): /api/runs 하위만 보호
         */
        String method = request.getMethod();
        if ("OPTIONS".equalsIgnoreCase(method)) return true;
        if ("GET".equalsIgnoreCase(method)) return true;

        String path = request.getRequestURI();
        return !(path != null && path.startsWith("/api/runs"));
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        // 키가 설정 자체가 안 돼있으면(실수 방지)
        if (expectedApiKey == null || expectedApiKey.isBlank()) {
            response.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            response.setContentType("application/json; charset=utf-8");
            response.getWriter().write("{\"error\":\"Server api-key is not configured\"}");
            return;
        }

        String provided = request.getHeader(HEADER_NAME);
        if (provided == null || !provided.equals(expectedApiKey)) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType("application/json; charset=utf-8");
            response.getWriter().write("{\"error\":\"Invalid API key\"}");
            return;
        }

        filterChain.doFilter(request, response);
    }
}