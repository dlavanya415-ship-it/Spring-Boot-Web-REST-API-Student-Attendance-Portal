package com.portal.attendance.model;

import java.util.List;

public record AttendanceMetaResponse(
        int datasetSize,
        int defaultPageSize,
        int maxPageSize,
        int maxQueryLength,
        List<String> departments,
        List<String> statuses,
        List<String> sortFields,
        List<String> corsAllowedOrigins,
        double seedMs,
        double seedBudgetMs,
        double queryBudgetMs,
        boolean seedWithinBudget
) {
}
