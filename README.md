# Student Attendance Portal — Level 22 Spring Boot REST API

A production-ready Java 21 and Spring Boot 3.4.2 REST API for querying, filtering, sorting, and paginating 50,000 deterministic student attendance records with externalized `@ConfigurationProperties`, explicit CORS allow-listing, Jakarta Bean Validation, control-character sanitization, structured `400 Bad Request` error payloads, `System.nanoTime()` timing measurements, JUnit 5/MockMvc tests, GitHub Actions CI, and a one-command launcher (`run.sh`).

This repository also includes a live Node.js 22 / Express / React preview workbench (`server.ts` and `src/`) that mirrors the exact Spring Boot API contract, 50,000-record indexing behavior, validation rules, CORS allow-list, and timing measurements so you can explore the API interactively right away.

---

## Project Layout

```text
.
├── pom.xml                                                        # Java 21, Spring Boot 3.4.2, Maven build
├── run.sh                                                         # One-command test, package, and run script
├── .github/workflows/ci.yml                                       # GitHub Actions (on: push, Temurin 21, Maven cache)
├── src/main/resources/application.yml                             # Externalized dataset, page, query, CORS, and timing config
├── src/main/java/com/portal/attendance/
│   ├── AttendancePortalApplication.java                           # Entry point enabling @ConfigurationProperties
│   ├── config/
│   │   ├── AttendanceProperties.java                              # Immutable @Validated configuration records
│   │   ├── CorsConfig.java                                        # Explicit /api/** CORS mappings (no wildcards)
│   │   └── SecurityHeadersFilter.java                             # nosniff, no-referrer, DENY, no-store headers
│   ├── model/
│   │   ├── AttendanceRecord.java                                  # Immutable record (@JsonIgnore searchIndex)
│   │   ├── AttendanceStatus.java                                  # PRESENT, ABSENT, LATE, EXCUSED
│   │   ├── SortField.java                                         # Allow-listed sort keys
│   │   ├── SortDirection.java                                     # asc, desc
│   │   ├── AttendancePageResponse.java                            # Items, pagination, filters, timings
│   │   ├── AttendanceMetaResponse.java                            # Configured bounds & metadata
│   │   └── ApiErrorResponse.java                                  # Structured 400 error envelope
│   ├── service/
│   │   ├── AttendanceStoreService.java                            # 50,000-record seed, composite indexes, query engine
│   │   ├── InputSanitizer.java                                    # Control-character stripping & length checks
│   │   └── InvalidQueryException.java                             # Typed field-level validation exception
│   └── controller/
│       ├── AttendanceController.java                              # GET /api/v1/attendance & /meta
│       └── GlobalExceptionHandler.java                            # @RestControllerAdvice structured 400 responses
└── src/test/java/com/portal/attendance/
    ├── AttendanceControllerTest.java                              # JUnit 5 + MockMvc integration test suite
    └── AttendancePropertiesTest.java                              # Unit tests for wildcard CORS & bounds guards
```

---

## Quick Start

### Run with `./run.sh` (Java 21 + Maven)

```bash
# Run tests, package executable JAR, and start on port 8080 (override with PORT=9090)
./run.sh

# Run JUnit 5 and MockMvc tests only
./run.sh --test-only

# Run tests and build target/student-attendance-portal-1.0.0.jar without starting
./run.sh --package-only
```

### Run CI

GitHub Actions (`.github/workflows/ci.yml`) runs on every `push` to any branch with Temurin JDK 21 and built-in Maven dependency caching (`cache: maven`), executing `mvn -B -ntp clean verify`.

---

## Externalized Configuration (`src/main/resources/application.yml`)

All runtime limits, CORS origins/methods/headers, and timing budgets are externalized in `application.yml` and bound to the immutable, `@Validated` Java 21 record `AttendanceProperties`. Startup fails fast if `defaultPageSize > maxPageSize` or if any wildcard (`*`) appears in `cors.allowed-origins` or `cors.allowed-methods`.

| Property Key | Env Override | Default | Description |
| :--- | :--- | :--- | :--- |
| `attendance.dataset-size` | `ATTENDANCE_DATASET_SIZE` | `50000` | Number of deterministic records seeded at startup |
| `attendance.default-page-size` | `ATTENDANCE_DEFAULT_PAGE_SIZE` | `25` | Default rows returned when `pageSize` is omitted |
| `attendance.max-page-size` | `ATTENDANCE_MAX_PAGE_SIZE` | `200` | Maximum allowed `pageSize` (larger requests return 400) |
| `attendance.max-query-length` | `ATTENDANCE_MAX_QUERY_LENGTH` | `120` | Maximum allowed character length of `q` |
| `attendance.seed-random-value` | `ATTENDANCE_SEED_RANDOM_VALUE` | `22` | Deterministic PRNG seed for reproducible datasets |
| `attendance.cors.allowed-origins` | — | `localhost:3000`, `localhost:5173`, `127.0.0.1:3000` | Explicit origin allow-list on `/api/**` |
| `attendance.cors.allowed-methods` | — | `GET`, `OPTIONS` | Explicit HTTP methods allow-list |
| `attendance.cors.allowed-headers` | — | `Accept`, `Content-Type`, `Origin` | Explicit request header allow-list |
| `attendance.cors.allow-credentials` | — | `false` | Credentials disabled alongside explicit origins |
| `attendance.cors.max-age-seconds` | — | `3600` | Preflight cache TTL in seconds |
| `attendance.budgets.seed-ms` | `ATTENDANCE_BUDGET_SEED_MS` | `2500` | Startup seed and index build budget (ms) |
| `attendance.budgets.query-ms` | `ATTENDANCE_BUDGET_QUERY_MS` | `100` | Per-request filter/sort/page budget (ms) |

---

## REST API Contract

### `GET /api/v1/attendance`

| Parameter | Default | Validation & Hygiene |
| :--- | :--- | :--- |
| `department` | optional | Max 64 chars, pattern `^[A-Za-z0-9 &_-]*$`, matched against configured department allow-list |
| `status` | optional | Max 16 chars, case-insensitive allow-list: `PRESENT`, `ABSENT`, `LATE`, `EXCUSED` |
| `q` | optional | Control chars (`\u0000-\u001F`, `\u007F-\u009F`) stripped, whitespace collapsed, max 120 chars |
| `minPct` | optional | Numeric decimal in `[0.0, 100.0]` |
| `page` | `1` | Integer `>= 1` (pages past `totalPages` safely return empty `items`) |
| `pageSize` | `25` | Integer in `[1, 200]` |
| `sortBy` | `id` | Allow-list: `id`, `studentName`, `department`, `attendancePct`, `status`, `lastMarkedDate` |
| `direction` | `asc` | Allow-list: `asc`, `desc` |

### `GET /api/v1/attendance/meta`

Returns dataset size, page/query limits, available departments, statuses, sort fields, explicit CORS allowed origins, `seedMs`, and configured timing budgets.

### Sample Requests

```bash
# Default page (first 25 of 50,000 records)
curl -s "http://localhost:8080/api/v1/attendance"

# Indexed composite filter + threshold + descending sort
curl -s "http://localhost:8080/api/v1/attendance?department=Computer%20Science&status=PRESENT&minPct=90&sortBy=attendancePct&direction=desc&pageSize=10"

# Control-character sanitization check
curl -s "http://localhost:8080/api/v1/attendance?q=%00%0D%0AAda%09Lovelace"

# Structured 400 validation error
curl -i "http://localhost:8080/api/v1/attendance?pageSize=201"

# CORS preflight (allowed origin -> 200 OK; untrusted origin -> 403 Forbidden)
curl -i -X OPTIONS "http://localhost:8080/api/v1/attendance" \
  -H "Origin: http://localhost:3000" \
  -H "Access-Control-Request-Method: GET"
```

---

## Design Notes & Measured Timings

### Indexing Strategy (`AttendanceStoreService`)

1. **Deterministic Seed**: `Random(22L)` populates 50,000 immutable `AttendanceRecord` instances with realistic weighted attendance distributions (`72% PRESENT`, `14% LATE`, `9% ABSENT`, `5% EXCUSED`).
2. **Pre-Built Immutable Indexes**:
   - `byDepartment`: `Map<String, List<AttendanceRecord>>` (8 buckets, ~6,250 rows each)
   - `byStatus`: `EnumMap<AttendanceStatus, List<AttendanceRecord>>` (4 buckets)
   - `byDepartmentAndStatus`: `Map<String, List<AttendanceRecord>>` (32 composite buckets, ~300–4,500 rows each)
3. **Zero-Allocation Search Key**: Each record stores a pre-lowercased `@JsonIgnore String searchIndex` (`studentId studentName courseCode advisor department`), avoiding per-row string allocations during free-text filtering.
4. **Fast-Path Ordering**: Requests with `sortBy=id&direction=asc` skip copying and sorting because index buckets preserve insertion/ID order.
5. **High-Resolution Timing**: Both `seedMs` and `queryMs` are measured with `System.nanoTime()` in Java (`process.hrtime.bigint()` in the Node.js preview mirror).

### Measured Timings vs. Budgets

> **Environment Note**: OpenJDK 21 and Maven are not installed in the preview container, so the measured figures below come directly from executing the identical 50,000-record indexing/filter/sort algorithm in the Node.js 22 mirror runtime (`npx tsx`). Run `./run.sh --test-only` or inspect `timings` from the live Spring Boot server to collect exact JVM `System.nanoTime()` numbers on your target host.

| Operation | Matches | Measured (Preview Mirror, 50k rows) | Configured Budget | Status |
| :--- | ---: | ---: | ---: | :--- |
| Startup seed + 3 indexes | 50,000 | `125.689 ms` | `2500.0 ms` | Within budget |
| Default page (`id ASC`, `pageSize=25`) | 25 | `0.027 ms` | `100.0 ms` | Within budget |
| Indexed `department` + `status` + `minPct=90` + `attendancePct DESC` | 2,521 | `3.271 ms` | `100.0 ms` | Within budget |
| Free-text search (`q=ada lovelace`) | 86 | `4.506 ms` | `100.0 ms` | Within budget |
| Unfiltered full sort (`attendancePct DESC`, 50,000 rows) | 50,000 | `33.687 ms` | `100.0 ms` | Within budget |

---

## Security Check

- **CORS Allow-Listing (No Wildcard Credentials)**: `CorsConfig.java` binds explicit origins, methods, and headers from `application.yml` strictly to `/api/**` with `allow-credentials: false`. `AttendanceProperties.Cors` throws `IllegalArgumentException` at startup if `*` appears in origins or methods.
- **Input Hygiene & Control-Character Stripping**: `InputSanitizer` strips C0/C1 control characters (`\u0000-\u001F`, `\u007F-\u009F`), collapses repeated whitespace, trims, and enforces `max-query-length` (`120`) before and after normalization.
- **Strict Allow-List Validation**: `department`, `status`, `sortBy`, and `direction` are resolved strictly against canonical allow-lists/enums rather than reflected dynamically into queries or execution paths.
- **Jakarta Bean Validation & Structured 400 Responses**: `AttendanceController` uses `@Validated` with `@Min`, `@DecimalMin`, `@DecimalMax`, `@Size`, and `@Pattern`. `GlobalExceptionHandler` converts `InvalidQueryException`, `ConstraintViolationException`, `HandlerMethodValidationException`, `MethodArgumentTypeMismatchException`, and `MissingServletRequestParameterException` into uniform JSON `400 Bad Request` bodies containing only safe field violations — `server.error.include-stacktrace: never` prevents stack-trace or internal detail leakage.
- **Hardening Response Headers**: `SecurityHeadersFilter` applies `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, and `Cache-Control: no-store` on `/api/**`.
- **No Hardcoded Secrets**: The service requires no API keys, passwords, or private tokens, and exposes all runtime knobs via environment-variable placeholders with safe local defaults in `application.yml`.

---

## Trade-Offs Report

| Decision | Benefit | Trade-Off & When to Revisit |
| :--- | :--- | :--- |
| **In-memory immutable store vs. relational DB** | Zero external infra dependencies, sub-5 ms indexed queries, deterministic CI tests. | Memory grows linearly with dataset size (~50k rows fits easily in ~25–45 MB heap; revisit with PostgreSQL/indexes above ~1M rows or when writes/persistence are required). |
| **Eager composite indexes (`department\|status`)** | Turns filtered lookups from O(50,000) into ~O(300–4,500) with zero lock contention on reads. | Extra startup time and reference arrays per index dimension. Adding high-cardinality index fields increases memory overhead. |
| **Offset pagination (`page` / `pageSize`)** | Matches familiar REST page numbers, `totalPages`, and direct jumps in UI tables. | Deep offset pages still compute the ordered match list before slicing. Cursor/keyset pagination is preferable for infinite-scroll feeds over multi-million-row tables. |
| **Full-array copy on non-default sorts** | Thread-safe, zero mutation of shared immutable index lists. | Unfiltered sort of all 50,000 rows (`~33.7 ms` in mirror) is the most expensive path. Pre-sorted arrays per `SortField` would cut sort time to `O(pageSize)` at the cost of `6x` reference storage. |
| **Startup `System.nanoTime()` timing vs. APM** | Zero overhead, works identically in MockMvc and production responses. | First JVM requests may be slower before C2 JIT warm-up; pair with Micrometer/Prometheus histograms in distributed deployments. |
