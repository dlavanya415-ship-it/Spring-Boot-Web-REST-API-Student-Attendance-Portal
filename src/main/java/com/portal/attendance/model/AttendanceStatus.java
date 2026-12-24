package com.portal.attendance.model;

import java.util.Locale;

public enum AttendanceStatus {
    PRESENT,
    ABSENT,
    LATE,
    EXCUSED;

    public static AttendanceStatus fromParameter(String raw) {
        String normalized = raw.trim().toUpperCase(Locale.ROOT);
        for (AttendanceStatus value : values()) {
            if (value.name().equals(normalized)) {
                return value;
            }
        }
        throw new IllegalArgumentException(
                "Unsupported status '" + raw + "'. Allowed values: PRESENT, ABSENT, LATE, EXCUSED"
        );
    }
}
