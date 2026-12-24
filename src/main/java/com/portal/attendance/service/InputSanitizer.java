package com.portal.attendance.service;

import java.util.regex.Pattern;

public final class InputSanitizer {

    private static final Pattern CONTROL_CHARS = Pattern.compile("[\\u0000-\\u001F\\u007F-\\u009F]");
    private static final Pattern REPEATED_WHITESPACE = Pattern.compile("\\s{2,}");

    private InputSanitizer() {
    }

    public static String stripControlCharsAndTrim(String raw) {
        if (raw == null) {
            return null;
        }
        String withoutControl = CONTROL_CHARS.matcher(raw).replaceAll(" ");
        return REPEATED_WHITESPACE.matcher(withoutControl).replaceAll(" ").trim();
    }

    public static String sanitizeSearchQuery(String raw, int maxQueryLength) {
        if (raw == null) {
            return null;
        }
        if (raw.length() > maxQueryLength) {
            throw new InvalidQueryException(
                    "q",
                    truncateForDisplay(raw),
                    "must not exceed " + maxQueryLength + " characters"
            );
        }
        String cleaned = stripControlCharsAndTrim(raw);
        if (cleaned.isEmpty()) {
            return null;
        }
        if (cleaned.length() > maxQueryLength) {
            throw new InvalidQueryException(
                    "q",
                    truncateForDisplay(cleaned),
                    "must not exceed " + maxQueryLength + " characters"
            );
        }
        return cleaned;
    }

    public static String truncateForDisplay(String value) {
        if (value == null) {
            return null;
        }
        String safe = stripControlCharsAndTrim(value);
        if (safe.length() > 48) {
            return safe.substring(0, 48) + "...";
        }
        return safe;
    }
}
