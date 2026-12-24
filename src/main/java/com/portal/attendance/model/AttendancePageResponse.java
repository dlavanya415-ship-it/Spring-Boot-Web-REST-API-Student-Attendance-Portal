package com.portal.attendance.model;

import java.util.List;

public record AttendancePageResponse(
        List<AttendanceRecord> items,
        Pagination pagination,
        Filters filters,
        Timings timings
) {
    public record Pagination(
            int page,
            int pageSize,
            int totalMatches,
            int totalPages,
            int datasetSize,
            boolean hasNext,
            boolean hasPrevious
    ) {
    }

    public record Filters(
            String department,
            String status,
            String q,
            Double minPct,
            String sortBy,
            String direction
    ) {
    }

    public record Timings(
            double seedMs,
            double queryMs,
            double seedBudgetMs,
            double queryBudgetMs,
            boolean seedWithinBudget,
            boolean queryWithinBudget
    ) {
    }
}
