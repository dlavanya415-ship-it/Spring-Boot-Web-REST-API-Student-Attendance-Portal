package com.portal.attendance.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.util.List;

@Validated
@ConfigurationProperties(prefix = "attendance")
public record AttendanceProperties(
        @Min(1) @Max(500_000) int datasetSize,
        @Min(1) @Max(1_000) int defaultPageSize,
        @Min(1) @Max(1_000) int maxPageSize,
        @Min(1) @Max(512) int maxQueryLength,
        long seedRandomValue,
        @NotNull @Valid Cors cors,
        @NotNull @Valid Budgets budgets
) {
    public AttendanceProperties {
        if (defaultPageSize > maxPageSize) {
            throw new IllegalArgumentException(
                    "attendance.default-page-size (" + defaultPageSize
                            + ") must not exceed attendance.max-page-size (" + maxPageSize + ")"
            );
        }
    }

    public record Cors(
            @NotEmpty List<@NotBlank String> allowedOrigins,
            @NotEmpty List<@NotBlank String> allowedMethods,
            @NotEmpty List<@NotBlank String> allowedHeaders,
            boolean allowCredentials,
            @Positive long maxAgeSeconds
    ) {
        public Cors {
            allowedOrigins = List.copyOf(allowedOrigins);
            allowedMethods = List.copyOf(allowedMethods);
            allowedHeaders = List.copyOf(allowedHeaders);

            boolean containsWildcard = allowedOrigins.stream()
                    .anyMatch(origin -> origin.trim().equals("*") || origin.contains("*"));
            if (containsWildcard) {
                throw new IllegalArgumentException(
                        "attendance.cors.allowed-origins must contain explicit origins without wildcards"
                );
            }
            if (allowedMethods.stream().anyMatch(method -> method.trim().equals("*"))) {
                throw new IllegalArgumentException(
                        "attendance.cors.allowed-methods must contain explicit HTTP methods without wildcards"
                );
            }
        }
    }

    public record Budgets(
            @Positive double seedMs,
            @Positive double queryMs
    ) {
    }
}
