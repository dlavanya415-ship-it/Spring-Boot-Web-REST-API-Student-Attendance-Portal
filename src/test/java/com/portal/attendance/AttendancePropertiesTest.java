package com.portal.attendance;

import com.portal.attendance.config.AttendanceProperties;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class AttendancePropertiesTest {

    @Test
    @DisplayName("Rejects wildcard CORS origins at configuration binding time")
    void rejectsWildcardOrigins() {
        assertThrows(IllegalArgumentException.class, () -> new AttendanceProperties.Cors(
                List.of("*"),
                List.of("GET", "OPTIONS"),
                List.of("Accept", "Content-Type"),
                false,
                3600
        ));

        assertThrows(IllegalArgumentException.class, () -> new AttendanceProperties.Cors(
                List.of("https://*.example.com"),
                List.of("GET"),
                List.of("Accept"),
                true,
                3600
        ));
    }

    @Test
    @DisplayName("Rejects defaultPageSize greater than maxPageSize")
    void rejectsInvalidPageSizeBounds() {
        AttendanceProperties.Cors cors = new AttendanceProperties.Cors(
                List.of("http://localhost:3000"),
                List.of("GET", "OPTIONS"),
                List.of("Accept", "Content-Type"),
                false,
                3600
        );
        AttendanceProperties.Budgets budgets = new AttendanceProperties.Budgets(2500.0, 100.0);

        assertThrows(IllegalArgumentException.class, () -> new AttendanceProperties(
                50000,
                250,
                200,
                120,
                22L,
                cors,
                budgets
        ));
    }

    @Test
    @DisplayName("Accepts valid explicit configuration")
    void acceptsValidProperties() {
        AttendanceProperties.Cors cors = new AttendanceProperties.Cors(
                List.of("http://localhost:3000", "http://localhost:5173"),
                List.of("GET", "OPTIONS"),
                List.of("Accept", "Content-Type", "Origin"),
                false,
                3600
        );
        AttendanceProperties.Budgets budgets = new AttendanceProperties.Budgets(2500.0, 100.0);
        AttendanceProperties props = new AttendanceProperties(50000, 25, 200, 120, 22L, cors, budgets);

        assertEquals(50000, props.datasetSize());
        assertEquals(200, props.maxPageSize());
        assertEquals(2, props.cors().allowedOrigins().size());
    }
}
