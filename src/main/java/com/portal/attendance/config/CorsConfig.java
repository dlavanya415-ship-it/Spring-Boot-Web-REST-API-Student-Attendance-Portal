package com.portal.attendance.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class CorsConfig implements WebMvcConfigurer {

    private final AttendanceProperties.Cors corsProperties;

    public CorsConfig(AttendanceProperties properties) {
        this.corsProperties = properties.cors();
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String[] origins = corsProperties.allowedOrigins().toArray(String[]::new);
        String[] methods = corsProperties.allowedMethods().toArray(String[]::new);
        String[] headers = corsProperties.allowedHeaders().toArray(String[]::new);

        registry.addMapping("/api/**")
                .allowedOrigins(origins)
                .allowedMethods(methods)
                .allowedHeaders(headers)
                .allowCredentials(corsProperties.allowCredentials())
                .maxAge(corsProperties.maxAgeSeconds());
    }
}
