package com.portal.attendance.service;

import com.portal.attendance.config.AttendanceProperties;
import com.portal.attendance.model.AttendanceMetaResponse;
import com.portal.attendance.model.AttendancePageResponse;
import com.portal.attendance.model.AttendanceRecord;
import com.portal.attendance.model.AttendanceStatus;
import com.portal.attendance.model.SortDirection;
import com.portal.attendance.model.SortField;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;

@Service
public class AttendanceStoreService {

    private static final Logger log = LoggerFactory.getLogger(AttendanceStoreService.class);

    private static final String[] DEPARTMENTS = {
            "Computer Science",
            "Electrical Engineering",
            "Mechanical Engineering",
            "Mathematics",
            "Physics",
            "Biotechnology",
            "Economics",
            "Civil Engineering"
    };

    private static final String[] FIRST_NAMES = {
            "Ada", "Liam", "Maya", "Noah", "Priya", "Ethan", "Zara", "Lucas",
            "Elena", "Omar", "Chloe", "Arjun", "Hannah", "Mateo", "Sofia", "Daniel",
            "Leila", "Caleb", "Nadia", "Julian", "Keiko", "Samir", "Tessa", "Victor"
    };

    private static final String[] LAST_NAMES = {
            "Lovelace", "Patel", "Chen", "Okafor", "Kowalski", "Hernandez", "Kim", "Rossi",
            "Nakamura", "Alvarez", "Bennett", "Gupta", "Haddad", "Larsen", "Moreau", "Singh",
            "Sato", "Novak", "Ibrahim", "Costa", "Brooks", "Nair", "Fernandez", "Bauer"
    };

    private static final String[] ADVISORS = {
            "Dr. R. Menon", "Dr. C. Vance", "Dr. S. Takahashi", "Dr. L. Lindqvist",
            "Dr. M. Osei", "Dr. A. Pellegrini", "Dr. K. Rahman", "Dr. E. Novak"
    };

    private static final Map<String, String[]> COURSE_CODES = Map.of(
            "Computer Science", new String[]{"CS-101", "CS-204", "CS-312", "CS-420"},
            "Electrical Engineering", new String[]{"EE-102", "EE-215", "EE-330", "EE-410"},
            "Mechanical Engineering", new String[]{"ME-110", "ME-224", "ME-305", "ME-418"},
            "Mathematics", new String[]{"MATH-140", "MATH-220", "MATH-310", "MATH-405"},
            "Physics", new String[]{"PHYS-105", "PHYS-210", "PHYS-340", "PHYS-412"},
            "Biotechnology", new String[]{"BIO-112", "BIO-228", "BIO-315", "BIO-408"},
            "Economics", new String[]{"ECON-101", "ECON-230", "ECON-302", "ECON-415"},
            "Civil Engineering", new String[]{"CE-104", "CE-218", "CE-322", "CE-409"}
    );

    private static final Map<SortField, Comparator<AttendanceRecord>> COMPARATORS = buildComparators();

    private final AttendanceProperties properties;
    private final Map<String, String> departmentLookup;

    private List<AttendanceRecord> allRecords = List.of();
    private Map<String, List<AttendanceRecord>> byDepartment = Map.of();
    private Map<AttendanceStatus, List<AttendanceRecord>> byStatus = Map.of();
    private Map<String, List<AttendanceRecord>> byDepartmentAndStatus = Map.of();
    private double seedMs;

    public AttendanceStoreService(AttendanceProperties properties) {
        this.properties = properties;
        Map<String, String> lookup = new HashMap<>();
        for (String dept : DEPARTMENTS) {
            lookup.put(dept.toLowerCase(Locale.ROOT), dept);
        }
        this.departmentLookup = Map.copyOf(lookup);
    }

    @PostConstruct
    public void seedAndIndex() {
        long startNanos = System.nanoTime();
        int targetSize = properties.datasetSize();
        Random random = new Random(properties.seedRandomValue());
        LocalDate baseDate = LocalDate.of(2026, 12, 24);
        AttendanceStatus[] statuses = AttendanceStatus.values();

        List<AttendanceRecord> records = new ArrayList<>(targetSize);
        Map<String, List<AttendanceRecord>> deptBuckets = new HashMap<>();
        Map<AttendanceStatus, List<AttendanceRecord>> statusBuckets = new EnumMap<>(AttendanceStatus.class);
        Map<String, List<AttendanceRecord>> compositeBuckets = new HashMap<>();

        for (String dept : DEPARTMENTS) {
            deptBuckets.put(dept, new ArrayList<>(targetSize / DEPARTMENTS.length + 16));
        }
        for (AttendanceStatus status : statuses) {
            statusBuckets.put(status, new ArrayList<>(targetSize / statuses.length + 16));
        }

        for (int i = 1; i <= targetSize; i++) {
            String department = DEPARTMENTS[random.nextInt(DEPARTMENTS.length)];
            String firstName = FIRST_NAMES[random.nextInt(FIRST_NAMES.length)];
            String lastName = LAST_NAMES[random.nextInt(LAST_NAMES.length)];
            String studentName = firstName + " " + lastName;
            String studentId = String.format("STU-%06d", 100000 + i);
            String[] courses = COURSE_CODES.get(department);
            String courseCode = courses[random.nextInt(courses.length)];
            String advisor = ADVISORS[random.nextInt(ADVISORS.length)];

            // Weighted distribution reflecting realistic university attendance records
            int statusRoll = random.nextInt(100);
            AttendanceStatus status;
            if (statusRoll < 72) {
                status = AttendanceStatus.PRESENT;
            } else if (statusRoll < 86) {
                status = AttendanceStatus.LATE;
            } else if (statusRoll < 95) {
                status = AttendanceStatus.ABSENT;
            } else {
                status = AttendanceStatus.EXCUSED;
            }

            int sessionsTotal = 32 + random.nextInt(17); // 32..48
            int baseAttended = switch (status) {
                case PRESENT -> (int) Math.round(sessionsTotal * (0.82 + random.nextDouble() * 0.18));
                case LATE -> (int) Math.round(sessionsTotal * (0.68 + random.nextDouble() * 0.24));
                case EXCUSED -> (int) Math.round(sessionsTotal * (0.60 + random.nextDouble() * 0.28));
                case ABSENT -> (int) Math.round(sessionsTotal * (0.35 + random.nextDouble() * 0.37));
            };
            int sessionsAttended = Math.max(0, Math.min(sessionsTotal, baseAttended));
            double attendancePct = roundOneDecimal((sessionsAttended * 100.0) / sessionsTotal);
            LocalDate lastMarkedDate = baseDate.minusDays(random.nextInt(60));

            String searchIndex = (studentId + " " + studentName + " " + courseCode + " " + advisor + " " + department)
                    .toLowerCase(Locale.ROOT);

            AttendanceRecord record = new AttendanceRecord(
                    i,
                    studentId,
                    studentName,
                    department,
                    courseCode,
                    status,
                    attendancePct,
                    sessionsAttended,
                    sessionsTotal,
                    lastMarkedDate,
                    advisor,
                    searchIndex
            );

            records.add(record);
            deptBuckets.get(department).add(record);
            statusBuckets.get(status).add(record);
            String compositeKey = department + "|" + status.name();
            compositeBuckets.computeIfAbsent(compositeKey, ignored -> new ArrayList<>()).add(record);
        }

        this.allRecords = List.copyOf(records);

        Map<String, List<AttendanceRecord>> frozenByDept = new HashMap<>();
        deptBuckets.forEach((k, v) -> frozenByDept.put(k, List.copyOf(v)));
        this.byDepartment = Map.copyOf(frozenByDept);

        Map<AttendanceStatus, List<AttendanceRecord>> frozenByStatus = new EnumMap<>(AttendanceStatus.class);
        statusBuckets.forEach((k, v) -> frozenByStatus.put(k, List.copyOf(v)));
        this.byStatus = Map.copyOf(frozenByStatus);

        Map<String, List<AttendanceRecord>> frozenComposite = new HashMap<>();
        compositeBuckets.forEach((k, v) -> frozenComposite.put(k, List.copyOf(v)));
        this.byDepartmentAndStatus = Map.copyOf(frozenComposite);

        this.seedMs = roundThreeDecimals((System.nanoTime() - startNanos) / 1_000_000.0);
        log.info(
                "Seeded and indexed {} attendance records in {} ms (budget: {} ms)",
                this.allRecords.size(),
                this.seedMs,
                properties.budgets().seedMs()
        );
    }

    public AttendancePageResponse query(
            String rawDepartment,
            String rawStatus,
            String rawQuery,
            Double minPct,
            int page,
            int pageSize,
            String rawSortBy,
            String rawDirection
    ) {
        long startNanos = System.nanoTime();

        String normalizedDepartment = resolveDepartment(rawDepartment);
        AttendanceStatus status = resolveStatus(rawStatus);
        String sanitizedQuery = InputSanitizer.sanitizeSearchQuery(rawQuery, properties.maxQueryLength());
        SortField sortField = parseSortField(rawSortBy);
        SortDirection sortDirection = parseSortDirection(rawDirection);

        if (pageSize < 1 || pageSize > properties.maxPageSize()) {
            throw new InvalidQueryException(
                    "pageSize",
                    String.valueOf(pageSize),
                    "must be between 1 and " + properties.maxPageSize()
            );
        }

        // Select smallest pre-indexed bucket to avoid full 50,000-row scans when possible
        List<AttendanceRecord> candidates;
        if (normalizedDepartment != null && status != null) {
            candidates = byDepartmentAndStatus.getOrDefault(normalizedDepartment + "|" + status.name(), List.of());
        } else if (normalizedDepartment != null) {
            candidates = byDepartment.getOrDefault(normalizedDepartment, List.of());
        } else if (status != null) {
            candidates = byStatus.getOrDefault(status, List.of());
        } else {
            candidates = allRecords;
        }

        String lowerQuery = sanitizedQuery != null ? sanitizedQuery.toLowerCase(Locale.ROOT) : null;
        boolean requiresFilter = lowerQuery != null || minPct != null;

        List<AttendanceRecord> matched;
        if (!requiresFilter) {
            matched = candidates;
        } else {
            matched = new ArrayList<>(Math.min(candidates.size(), 1024));
            for (AttendanceRecord record : candidates) {
                if (minPct != null && record.attendancePct() < minPct) {
                    continue;
                }
                if (lowerQuery != null && !record.searchIndex().contains(lowerQuery)) {
                    continue;
                }
                matched.add(record);
            }
        }

        // Avoid copying when caller requests the natural pre-sorted ID ASC order
        List<AttendanceRecord> ordered;
        if (sortField == SortField.ID && sortDirection == SortDirection.ASC) {
            ordered = matched;
        } else {
            ordered = new ArrayList<>(matched);
            Comparator<AttendanceRecord> comparator = COMPARATORS.get(sortField);
            if (sortDirection == SortDirection.DESC) {
                comparator = comparator.reversed();
            }
            ordered.sort(comparator);
        }

        int totalMatches = ordered.size();
        int totalPages = totalMatches == 0 ? 0 : (int) Math.ceil((double) totalMatches / pageSize);
        int fromIndex = Math.min((page - 1) * pageSize, totalMatches);
        int toIndex = Math.min(fromIndex + pageSize, totalMatches);
        List<AttendanceRecord> pageItems = fromIndex < toIndex
                ? List.copyOf(ordered.subList(fromIndex, toIndex))
                : List.of();

        double queryMs = roundThreeDecimals((System.nanoTime() - startNanos) / 1_000_000.0);
        double seedBudgetMs = properties.budgets().seedMs();
        double queryBudgetMs = properties.budgets().queryMs();

        return new AttendancePageResponse(
                pageItems,
                new AttendancePageResponse.Pagination(
                        page,
                        pageSize,
                        totalMatches,
                        totalPages,
                        allRecords.size(),
                        totalPages > 0 && page < totalPages,
                        page > 1 && totalPages > 0
                ),
                new AttendancePageResponse.Filters(
                        normalizedDepartment,
                        status != null ? status.name() : null,
                        sanitizedQuery,
                        minPct,
                        sortField.key(),
                        sortDirection.key()
                ),
                new AttendancePageResponse.Timings(
                        seedMs,
                        queryMs,
                        seedBudgetMs,
                        queryBudgetMs,
                        seedMs <= seedBudgetMs,
                        queryMs <= queryBudgetMs
                )
        );
    }

    public AttendanceMetaResponse metadata() {
        return new AttendanceMetaResponse(
                allRecords.size(),
                properties.defaultPageSize(),
                properties.maxPageSize(),
                properties.maxQueryLength(),
                Arrays.asList(DEPARTMENTS),
                Arrays.stream(AttendanceStatus.values()).map(Enum::name).toList(),
                Arrays.stream(SortField.values()).map(SortField::key).toList(),
                properties.cors().allowedOrigins(),
                seedMs,
                properties.budgets().seedMs(),
                properties.budgets().queryMs(),
                seedMs <= properties.budgets().seedMs()
        );
    }

    public double getSeedMs() {
        return seedMs;
    }

    private String resolveDepartment(String rawDepartment) {
        if (rawDepartment == null) {
            return null;
        }
        String cleaned = InputSanitizer.stripControlCharsAndTrim(rawDepartment);
        if (cleaned.isEmpty()) {
            return null;
        }
        String canonical = departmentLookup.get(cleaned.toLowerCase(Locale.ROOT));
        if (canonical == null) {
            throw new InvalidQueryException(
                    "department",
                    InputSanitizer.truncateForDisplay(rawDepartment),
                    "must match one of the configured departments: " + String.join(", ", DEPARTMENTS)
            );
        }
        return canonical;
    }

    private AttendanceStatus resolveStatus(String rawStatus) {
        if (rawStatus == null) {
            return null;
        }
        String cleaned = InputSanitizer.stripControlCharsAndTrim(rawStatus);
        if (cleaned.isEmpty()) {
            return null;
        }
        try {
            return AttendanceStatus.fromParameter(cleaned);
        } catch (IllegalArgumentException ex) {
            throw new InvalidQueryException("status", InputSanitizer.truncateForDisplay(rawStatus), ex.getMessage());
        }
    }

    private SortField parseSortField(String rawSortBy) {
        try {
            return SortField.fromParameter(rawSortBy);
        } catch (IllegalArgumentException ex) {
            throw new InvalidQueryException("sortBy", InputSanitizer.truncateForDisplay(rawSortBy), ex.getMessage());
        }
    }

    private SortDirection parseSortDirection(String rawDirection) {
        try {
            return SortDirection.fromParameter(rawDirection);
        } catch (IllegalArgumentException ex) {
            throw new InvalidQueryException("direction", InputSanitizer.truncateForDisplay(rawDirection), ex.getMessage());
        }
    }

    private static Map<SortField, Comparator<AttendanceRecord>> buildComparators() {
        Map<SortField, Comparator<AttendanceRecord>> map = new EnumMap<>(SortField.class);
        map.put(SortField.ID, Comparator.comparingLong(AttendanceRecord::id));
        map.put(SortField.STUDENT_NAME, Comparator.comparing(AttendanceRecord::studentName)
                .thenComparingLong(AttendanceRecord::id));
        map.put(SortField.DEPARTMENT, Comparator.comparing(AttendanceRecord::department)
                .thenComparing(AttendanceRecord::studentName)
                .thenComparingLong(AttendanceRecord::id));
        map.put(SortField.ATTENDANCE_PCT, Comparator.comparingDouble(AttendanceRecord::attendancePct)
                .thenComparingLong(AttendanceRecord::id));
        map.put(SortField.STATUS, Comparator.comparing((AttendanceRecord record) -> record.status().name())
                .thenComparingLong(AttendanceRecord::id));
        map.put(SortField.LAST_MARKED_DATE, Comparator.comparing(AttendanceRecord::lastMarkedDate)
                .thenComparingLong(AttendanceRecord::id));
        return Map.copyOf(map);
    }

    private static double roundOneDecimal(double value) {
        return BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP).doubleValue();
    }

    private static double roundThreeDecimals(double value) {
        return BigDecimal.valueOf(value).setScale(3, RoundingMode.HALF_UP).doubleValue();
    }
}
