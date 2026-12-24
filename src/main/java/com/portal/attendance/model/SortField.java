package com.portal.attendance.model;

import java.util.Arrays;
import java.util.Locale;
import java.util.stream.Collectors;

public enum SortField {
    ID("id"),
    STUDENT_NAME("studentName"),
    DEPARTMENT("department"),
    ATTENDANCE_PCT("attendancePct"),
    STATUS("status"),
    LAST_MARKED_DATE("lastMarkedDate");

    private final String key;

    SortField(String key) {
        this.key = key;
    }

    public String key() {
        return key;
    }

    public static SortField fromParameter(String raw) {
        if (raw == null || raw.isBlank()) {
            return ID;
        }
        String normalized = raw.trim().toLowerCase(Locale.ROOT);
        for (SortField field : values()) {
            if (field.key.toLowerCase(Locale.ROOT).equals(normalized)) {
                return field;
            }
        }
        String allowed = Arrays.stream(values())
                .map(SortField::key)
                .collect(Collectors.joining(", "));
        throw new IllegalArgumentException(
                "Unsupported sortBy '" + raw + "'. Allowed values: " + allowed
        );
    }
}
