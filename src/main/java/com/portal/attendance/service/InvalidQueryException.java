package com.portal.attendance.service;

public class InvalidQueryException extends RuntimeException {

    private final String field;
    private final String rejectedValue;
    private final String reason;

    public InvalidQueryException(String field, String rejectedValue, String reason) {
        super(field + ": " + reason);
        this.field = field;
        this.rejectedValue = rejectedValue;
        this.reason = reason;
    }

    public String getField() {
        return field;
    }

    public String getRejectedValue() {
        return rejectedValue;
    }

    public String getReason() {
        return reason;
    }
}
