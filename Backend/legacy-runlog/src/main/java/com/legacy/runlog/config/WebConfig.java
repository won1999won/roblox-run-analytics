package com.legacy.runlog.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/*
 * WebConfig
 * ─────────────────────────────────────────────
 * ✔ 기능: 전역 CORS 설정
 * ✔ 이유: 컨트롤러 @CrossOrigin 제거해서 배포/환경 변경이 쉬움
 * ✔ 동작:
 *   - legacy.cors.allowed-origins 에 등록된 origin 허용
 *   - /api/** 전체에 대해 CORS 허용
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Value("${legacy.cors.allowed-origins:http://localhost:5173}")
    private String allowedOrigins;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(allowedOrigins.split(","))
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .exposedHeaders("Location")
                .allowCredentials(true)
                .maxAge(3600);
    }
}