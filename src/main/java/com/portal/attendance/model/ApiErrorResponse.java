package com.portal.attendance.model;

import java.time.Instant;
import java.util.List;

public record ApiErrorResponse(
        Instant timestamp,
        int status,
        String error,
        String code,
        String message,
        String path,
        List<FieldViolation> violations
) {
    public record FieldViolation(
            String field,
            String rejectedValue,
            String reason
    ) {
    }
}
