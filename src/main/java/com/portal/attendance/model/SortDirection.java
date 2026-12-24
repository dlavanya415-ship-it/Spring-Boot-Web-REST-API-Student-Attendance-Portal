package com.portal.attendance.model;

import java.util.Locale;

public enum SortDirection {
    ASC("asc"),
    DESC("desc");

    private final String key;

    SortDirection(String key) {
        this.key = key;
    }

    public String key() {
        return key;
    }

    public static SortDirection fromParameter(String raw) {
        if (raw == null || raw.isBlank()) {
            return ASC;
        }
        String normalized = raw.trim().toLowerCase(Locale.ROOT);
        for (SortDirection direction : values()) {
            if (direction.key.equals(normalized)) {
                return direction;
            }
        }
        throw new IllegalArgumentException(
                "Unsupported direction '" + raw + "'. Allowed values: asc, desc"
        );
    }
}
