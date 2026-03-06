package com.legacy.runlog;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/*
 * CorsConfig
 * ─────────────────────────────────────────────
 * ✅ 기능
 * - 브라우저(React dev 서버)에서 백엔드 API(8080)로 호출할 때 CORS 허용
 *
 * ✅ 배경
 * - 브라우저는 기본적으로 "다른 Origin(도메인/포트)" 호출을 제한함
 * - 프론트(5173) → 백엔드(8080) 호출은 Origin이 달라 CORS 허용 설정이 필요
 *
 * ✅ 적용 범위
 * - /api/** 로 들어오는 모든 요청에 CORS 정책을 적용
 *
 * ✅ 포인트
 * - allowedHeaders를 지정해두면 커스텀 헤더(X-API-KEY 등)도 브라우저에서 전송 가능
 * - maxAge를 주면 OPTIONS(프리플라이트) 호출을 브라우저가 캐싱해서 부하가 줄어듦
 */
@Configuration
public class CorsConfig {

    /*
     * corsConfigurer()
     * ─────────────────────────────────────────
     * ✅ 기능
     * - Spring MVC 레벨에서 전역 CORS 정책을 등록한다.
     *
     * ✅ 동작 방식
     * - addCorsMappings에서 URL 패턴별 CORS 규칙을 지정
     * - 브라우저가 OPTIONS(프리플라이트)로 사전 확인하면,
     *   여기 설정에 따라 통과/차단이 결정됨
     */
    @Bean
    public WebMvcConfigurer corsConfigurer() {
        return new WebMvcConfigurer() {

            /*
             * addCorsMappings(registry)
             * ─────────────────────────────────────
             * ✅ 기능
             * - 어떤 URL 패턴에 어떤 CORS 규칙을 적용할지 정의
             */
            @Override
            public void addCorsMappings(CorsRegistry registry) {
                registry.addMapping("/api/**")
                        // ✅ React 개발 서버 Origin 허용
                        .allowedOrigins("http://localhost:5173")

                        // ✅ 허용 HTTP Method
                        .allowedMethods("GET", "POST", "OPTIONS")

                        // ✅ 허용 헤더 (브라우저가 보내는 Content-Type + 커스텀 헤더 포함)
                        // - 프론트에서 X-API-KEY를 보내는 구조로 바뀌어도 여기서 막히지 않게 함
                        .allowedHeaders("Content-Type", "X-API-KEY")

                        // ✅ 쿠키 기반 인증 안 쓰면 false 유지(깔끔)
                        .allowCredentials(false)

                        // ✅ 프리플라이트(OPTIONS) 결과를 브라우저가 캐시하는 시간(초)
                        // - 개발 중에도 요청이 많은 경우 체감상 안정적임
                        .maxAge(3600);
            }
        };
    }
}