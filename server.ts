import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Mirror of src/main/resources/application.yml
const CONFIG = {
  datasetSize: Number(process.env.ATTENDANCE_DATASET_SIZE ?? 50_000),
  defaultPageSize: Number(process.env.ATTENDANCE_DEFAULT_PAGE_SIZE ?? 25),
  maxPageSize: Number(process.env.ATTENDANCE_MAX_PAGE_SIZE ?? 200),
  maxQueryLength: Number(process.env.ATTENDANCE_MAX_QUERY_LENGTH ?? 120),
  seedRandomValue: Number(process.env.ATTENDANCE_SEED_RANDOM_VALUE ?? 22),
  cors: {
    allowedOrigins: [
      'http://localhost:3000',
      'http://localhost:5173',
      'http://127.0.0.1:3000',
      ...(process.env.APP_URL ? [process.env.APP_URL.replace(/\/$/, '')] : []),
    ],
    allowedMethods: ['GET', 'OPTIONS'],
    allowedHeaders: ['Accept', 'Content-Type', 'Origin'],
    allowCredentials: false,
    maxAgeSeconds: 3600,
  },
  budgets: {
    seedMs: Number(process.env.ATTENDANCE_BUDGET_SEED_MS ?? 2500),
    queryMs: Number(process.env.ATTENDANCE_BUDGET_QUERY_MS ?? 100),
  },
} as const;

type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
type SortField = 'id' | 'studentName' | 'department' | 'attendancePct' | 'status' | 'lastMarkedDate';
type SortDirection = 'asc' | 'desc';

interface InternalRecord {
  id: number;
  studentId: string;
  studentName: string;
  department: string;
  courseCode: string;
  status: AttendanceStatus;
  attendancePct: number;
  sessionsAttended: number;
  sessionsTotal: number;
  lastMarkedDate: string;
  advisor: string;
  searchIndex: string;
}

const DEPARTMENTS = [
  'Computer Science',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Mathematics',
  'Physics',
  'Biotechnology',
  'Economics',
  'Civil Engineering',
] as const;

const STATUSES: AttendanceStatus[] = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'];
const SORT_FIELDS: SortField[] = [
  'id',
  'studentName',
  'department',
  'attendancePct',
  'status',
  'lastMarkedDate',
];

const FIRST_NAMES = [
  'Ada', 'Liam', 'Maya', 'Noah', 'Priya', 'Ethan', 'Zara', 'Lucas',
  'Elena', 'Omar', 'Chloe', 'Arjun', 'Hannah', 'Mateo', 'Sofia', 'Daniel',
  'Leila', 'Caleb', 'Nadia', 'Julian', 'Keiko', 'Samir', 'Tessa', 'Victor',
];

const LAST_NAMES = [
  'Lovelace', 'Patel', 'Chen', 'Okafor', 'Kowalski', 'Hernandez', 'Kim', 'Rossi',
  'Nakamura', 'Alvarez', 'Bennett', 'Gupta', 'Haddad', 'Larsen', 'Moreau', 'Singh',
  'Sato', 'Novak', 'Ibrahim', 'Costa', 'Brooks', 'Nair', 'Fernandez', 'Bauer',
];

const ADVISORS = [
  'Dr. R. Menon', 'Dr. C. Vance', 'Dr. S. Takahashi', 'Dr. L. Lindqvist',
  'Dr. M. Osei', 'Dr. A. Pellegrini', 'Dr. K. Rahman', 'Dr. E. Novak',
];

const COURSE_CODES: Record<string, string[]> = {
  'Computer Science': ['CS-101', 'CS-204', 'CS-312', 'CS-420'],
  'Electrical Engineering': ['EE-102', 'EE-215', 'EE-330', 'EE-410'],
  'Mechanical Engineering': ['ME-110', 'ME-224', 'ME-305', 'ME-418'],
  Mathematics: ['MATH-140', 'MATH-220', 'MATH-310', 'MATH-405'],
  Physics: ['PHYS-105', 'PHYS-210', 'PHYS-340', 'PHYS-412'],
  Biotechnology: ['BIO-112', 'BIO-228', 'BIO-315', 'BIO-408'],
  Economics: ['ECON-101', 'ECON-230', 'ECON-302', 'ECON-415'],
  'Civil Engineering': ['CE-104', 'CE-218', 'CE-322', 'CE-409'],
};

const DEPARTMENT_LOOKUP = new Map<string, string>(
  DEPARTMENTS.map((d) => [d.toLowerCase(), d]),
);

const ALLOWED_ORIGIN_SET = new Set<string>(CONFIG.cors.allowedOrigins);

// Explicit allow-list of Spring Boot Maven project files exposed to the Source Files viewer / ZIP export
const PROJECT_FILES_MANIFEST: ReadonlyArray<{ path: string; category: string; language: string }> = [
  { path: 'pom.xml', category: 'Build & Config', language: 'xml' },
  { path: 'src/main/resources/application.yml', category: 'Build & Config', language: 'yaml' },
  { path: 'src/main/java/com/portal/attendance/AttendancePortalApplication.java', category: 'Application', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/config/AttendanceProperties.java', category: 'Configuration', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/config/CorsConfig.java', category: 'Configuration', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/config/SecurityHeadersFilter.java', category: 'Configuration', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/model/AttendanceStatus.java', category: 'Models', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/model/AttendanceRecord.java', category: 'Models', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/model/SortField.java', category: 'Models', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/model/SortDirection.java', category: 'Models', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/model/AttendancePageResponse.java', category: 'Models', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/model/AttendanceMetaResponse.java', category: 'Models', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/model/ApiErrorResponse.java', category: 'Models', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/service/InputSanitizer.java', category: 'Services', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/service/InvalidQueryException.java', category: 'Services', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/service/AttendanceStoreService.java', category: 'Services', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/controller/AttendanceController.java', category: 'Controllers', language: 'java' },
  { path: 'src/main/java/com/portal/attendance/controller/GlobalExceptionHandler.java', category: 'Controllers', language: 'java' },
  { path: 'src/test/java/com/portal/attendance/AttendanceControllerTest.java', category: 'Tests', language: 'java' },
  { path: 'src/test/java/com/portal/attendance/AttendancePropertiesTest.java', category: 'Tests', language: 'java' },
  { path: '.github/workflows/ci.yml', category: 'CI & Tooling', language: 'yaml' },
  { path: 'run.sh', category: 'CI & Tooling', language: 'bash' },
  { path: 'README.md', category: 'Documentation', language: 'markdown' },
];

// Deterministic PRNG (Mulberry32) mirroring deterministic Random(22L) seeding
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F-\u009F]/g;
const REPEATED_WS_RE = /\s{2,}/g;
const DEPT_PATTERN_RE = /^[A-Za-z0-9 &_-]*$/;

function stripControlCharsAndTrim(raw: string): string {
  return raw.replace(CONTROL_CHARS_RE, ' ').replace(REPEATED_WS_RE, ' ').trim();
}

function truncateForDisplay(raw: string): string {
  const safe = stripControlCharsAndTrim(raw);
  return safe.length > 48 ? `${safe.slice(0, 48)}...` : safe;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function elapsedMs(startNanos: bigint): number {
  return round3(Number(process.hrtime.bigint() - startNanos) / 1_000_000);
}

interface FieldViolation {
  field: string;
  rejectedValue: string | null;
  reason: string;
}

class InvalidQueryError extends Error {
  code: string;
  violations: FieldViolation[];

  constructor(code: string, message: string, violations: FieldViolation[]) {
    super(message);
    this.code = code;
    this.violations = violations;
  }
}

function seedAndIndexStore() {
  const startNanos = process.hrtime.bigint();
  const rng = createSeededRandom(CONFIG.seedRandomValue);
  const targetSize = CONFIG.datasetSize;
  const baseDateMs = Date.UTC(2026, 11, 24);

  const allRecords: InternalRecord[] = new Array(targetSize);
  const byDepartment = new Map<string, InternalRecord[]>();
  const byStatus = new Map<AttendanceStatus, InternalRecord[]>();
  const byDepartmentAndStatus = new Map<string, InternalRecord[]>();

  for (const d of DEPARTMENTS) {
    byDepartment.set(d, []);
  }
  for (const s of STATUSES) {
    byStatus.set(s, []);
  }

  for (let i = 1; i <= targetSize; i++) {
    const department = DEPARTMENTS[Math.floor(rng() * DEPARTMENTS.length)];
    const firstName = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
    const lastName = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
    const studentName = `${firstName} ${lastName}`;
    const studentId = `STU-${String(100000 + i).padStart(6, '0')}`;
    const courses = COURSE_CODES[department];
    const courseCode = courses[Math.floor(rng() * courses.length)];
    const advisor = ADVISORS[Math.floor(rng() * ADVISORS.length)];

    const roll = Math.floor(rng() * 100);
    let status: AttendanceStatus;
    if (roll < 72) {
      status = 'PRESENT';
    } else if (roll < 86) {
      status = 'LATE';
    } else if (roll < 95) {
      status = 'ABSENT';
    } else {
      status = 'EXCUSED';
    }

    const sessionsTotal = 32 + Math.floor(rng() * 17);
    let multiplier = 0.82 + rng() * 0.18;
    if (status === 'LATE') multiplier = 0.68 + rng() * 0.24;
    else if (status === 'EXCUSED') multiplier = 0.6 + rng() * 0.28;
    else if (status === 'ABSENT') multiplier = 0.35 + rng() * 0.37;

    const sessionsAttended = Math.max(0, Math.min(sessionsTotal, Math.round(sessionsTotal * multiplier)));
    const attendancePct = round1((sessionsAttended * 100) / sessionsTotal);
    const daysAgo = Math.floor(rng() * 60);
    const lastMarkedDate = new Date(baseDateMs - daysAgo * 86_400_000).toISOString().slice(0, 10);
    const searchIndex = `${studentId} ${studentName} ${courseCode} ${advisor} ${department}`.toLowerCase();

    const record: InternalRecord = {
      id: i,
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
      searchIndex,
    };

    allRecords[i - 1] = record;
    byDepartment.get(department)!.push(record);
    byStatus.get(status)!.push(record);

    const compositeKey = `${department}|${status}`;
    let compositeList = byDepartmentAndStatus.get(compositeKey);
    if (!compositeList) {
      compositeList = [];
      byDepartmentAndStatus.set(compositeKey, compositeList);
    }
    compositeList.push(record);
  }

  const seedMs = elapsedMs(startNanos);
  return { allRecords, byDepartment, byStatus, byDepartmentAndStatus, seedMs };
}

const store = seedAndIndexStore();

function compareRecords(a: InternalRecord, b: InternalRecord, sortBy: SortField): number {
  switch (sortBy) {
    case 'id':
      return a.id - b.id;
    case 'studentName': {
      const cmp = a.studentName.localeCompare(b.studentName);
      return cmp !== 0 ? cmp : a.id - b.id;
    }
    case 'department': {
      const cmp = a.department.localeCompare(b.department);
      if (cmp !== 0) return cmp;
      const nameCmp = a.studentName.localeCompare(b.studentName);
      return nameCmp !== 0 ? nameCmp : a.id - b.id;
    }
    case 'attendancePct': {
      const cmp = a.attendancePct - b.attendancePct;
      return cmp !== 0 ? cmp : a.id - b.id;
    }
    case 'status': {
      const cmp = a.status.localeCompare(b.status);
      return cmp !== 0 ? cmp : a.id - b.id;
    }
    case 'lastMarkedDate': {
      const cmp = a.lastMarkedDate.localeCompare(b.lastMarkedDate);
      return cmp !== 0 ? cmp : a.id - b.id;
    }
  }
}

function getStringParam(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return String(value);
}

function sendErrorResponse(
  res: Response,
  req: Request,
  code: string,
  message: string,
  violations: FieldViolation[],
) {
  res.status(400).json({
    timestamp: new Date().toISOString(),
    status: 400,
    error: 'Bad Request',
    code,
    message,
    path: req.path,
    violations,
  });
}

function toPublicRecord(r: InternalRecord) {
  return {
    id: r.id,
    studentId: r.studentId,
    studentName: r.studentName,
    department: r.department,
    courseCode: r.courseCode,
    status: r.status,
    attendancePct: r.attendancePct,
    sessionsAttended: r.sessionsAttended,
    sessionsTotal: r.sessionsTotal,
    lastMarkedDate: r.lastMarkedDate,
    advisor: r.advisor,
  };
}

function queryAttendance(req: Request) {
  const startNanos = process.hrtime.bigint();
  const violations: FieldViolation[] = [];

  // department
  const rawDept = getStringParam(req.query.department);
  let department: string | null = null;
  if (rawDept !== undefined) {
    if (rawDept.length > 64) {
      violations.push({
        field: 'department',
        rejectedValue: truncateForDisplay(rawDept),
        reason: 'must not exceed 64 characters',
      });
    } else if (!DEPT_PATTERN_RE.test(rawDept)) {
      violations.push({
        field: 'department',
        rejectedValue: truncateForDisplay(rawDept),
        reason: 'contains unsupported characters',
      });
    } else {
      const cleaned = stripControlCharsAndTrim(rawDept);
      if (cleaned.length > 0) {
        const canonical = DEPARTMENT_LOOKUP.get(cleaned.toLowerCase());
        if (!canonical) {
          violations.push({
            field: 'department',
            rejectedValue: truncateForDisplay(rawDept),
            reason: `must match one of the configured departments: ${DEPARTMENTS.join(', ')}`,
          });
        } else {
          department = canonical;
        }
      }
    }
  }

  // status
  const rawStatus = getStringParam(req.query.status);
  let status: AttendanceStatus | null = null;
  if (rawStatus !== undefined) {
    if (rawStatus.length > 16) {
      violations.push({
        field: 'status',
        rejectedValue: truncateForDisplay(rawStatus),
        reason: 'must not exceed 16 characters',
      });
    } else {
      const cleaned = stripControlCharsAndTrim(rawStatus).toUpperCase();
      if (cleaned.length > 0) {
        if ((STATUSES as string[]).includes(cleaned)) {
          status = cleaned as AttendanceStatus;
        } else {
          violations.push({
            field: 'status',
            rejectedValue: truncateForDisplay(rawStatus),
            reason: "Unsupported status. Allowed values: PRESENT, ABSENT, LATE, EXCUSED",
          });
        }
      }
    }
  }

  // q (control-character stripping + length enforcement)
  const rawQ = getStringParam(req.query.q);
  let sanitizedQ: string | null = null;
  if (rawQ !== undefined) {
    if (rawQ.length > CONFIG.maxQueryLength) {
      violations.push({
        field: 'q',
        rejectedValue: truncateForDisplay(rawQ),
        reason: `must not exceed ${CONFIG.maxQueryLength} characters`,
      });
    } else {
      const cleaned = stripControlCharsAndTrim(rawQ);
      if (cleaned.length > CONFIG.maxQueryLength) {
        violations.push({
          field: 'q',
          rejectedValue: truncateForDisplay(cleaned),
          reason: `must not exceed ${CONFIG.maxQueryLength} characters`,
        });
      } else if (cleaned.length > 0) {
        sanitizedQ = cleaned;
      }
    }
  }

  // minPct
  const rawMinPct = getStringParam(req.query.minPct);
  let minPct: number | null = null;
  if (rawMinPct !== undefined && rawMinPct.trim() !== '') {
    const parsed = Number(rawMinPct);
    if (!Number.isFinite(parsed)) {
      throw new InvalidQueryError('TYPE_MISMATCH', 'A query parameter has an invalid value type.', [
        { field: 'minPct', rejectedValue: truncateForDisplay(rawMinPct), reason: 'must be a valid Double' },
      ]);
    }
    if (parsed < 0.0) {
      violations.push({ field: 'minPct', rejectedValue: rawMinPct, reason: 'must be at least 0.0' });
    } else if (parsed > 100.0) {
      violations.push({ field: 'minPct', rejectedValue: rawMinPct, reason: 'must not exceed 100.0' });
    } else {
      minPct = parsed;
    }
  }

  // page
  const rawPage = getStringParam(req.query.page);
  let page = 1;
  if (rawPage !== undefined && rawPage.trim() !== '') {
    if (!/^-?\d+$/.test(rawPage.trim())) {
      throw new InvalidQueryError('TYPE_MISMATCH', 'A query parameter has an invalid value type.', [
        { field: 'page', rejectedValue: truncateForDisplay(rawPage), reason: 'must be a valid Integer' },
      ]);
    }
    page = Number.parseInt(rawPage.trim(), 10);
    if (page < 1) {
      violations.push({ field: 'page', rejectedValue: rawPage, reason: 'must be at least 1' });
    }
  }

  // pageSize
  const rawPageSize = getStringParam(req.query.pageSize);
  let pageSize = CONFIG.defaultPageSize;
  if (rawPageSize !== undefined && rawPageSize.trim() !== '') {
    if (!/^-?\d+$/.test(rawPageSize.trim())) {
      throw new InvalidQueryError('TYPE_MISMATCH', 'A query parameter has an invalid value type.', [
        { field: 'pageSize', rejectedValue: truncateForDisplay(rawPageSize), reason: 'must be a valid Integer' },
      ]);
    }
    pageSize = Number.parseInt(rawPageSize.trim(), 10);
    if (pageSize < 1 || pageSize > CONFIG.maxPageSize) {
      violations.push({
        field: 'pageSize',
        rejectedValue: rawPageSize,
        reason: `must be between 1 and ${CONFIG.maxPageSize}`,
      });
    }
  }

  // sortBy
  const rawSortBy = getStringParam(req.query.sortBy);
  let sortBy: SortField = 'id';
  if (rawSortBy !== undefined && rawSortBy.trim() !== '') {
    const cleaned = rawSortBy.trim().toLowerCase();
    const matched = SORT_FIELDS.find((f) => f.toLowerCase() === cleaned);
    if (!matched) {
      violations.push({
        field: 'sortBy',
        rejectedValue: truncateForDisplay(rawSortBy),
        reason: `Unsupported sortBy '${truncateForDisplay(rawSortBy)}'. Allowed values: ${SORT_FIELDS.join(', ')}`,
      });
    } else {
      sortBy = matched;
    }
  }

  // direction
  const rawDirection = getStringParam(req.query.direction);
  let direction: SortDirection = 'asc';
  if (rawDirection !== undefined && rawDirection.trim() !== '') {
    const cleaned = rawDirection.trim().toLowerCase();
    if (cleaned !== 'asc' && cleaned !== 'desc') {
      violations.push({
        field: 'direction',
        rejectedValue: truncateForDisplay(rawDirection),
        reason: `Unsupported direction '${truncateForDisplay(rawDirection)}'. Allowed values: asc, desc`,
      });
    } else {
      direction = cleaned;
    }
  }

  if (violations.length > 0) {
    throw new InvalidQueryError(
      violations.length === 1 ? 'INVALID_QUERY_PARAMETER' : 'VALIDATION_FAILED',
      'One or more query parameters failed validation.',
      violations,
    );
  }

  // Index lookup
  let candidates: InternalRecord[];
  if (department && status) {
    candidates = store.byDepartmentAndStatus.get(`${department}|${status}`) ?? [];
  } else if (department) {
    candidates = store.byDepartment.get(department) ?? [];
  } else if (status) {
    candidates = store.byStatus.get(status) ?? [];
  } else {
    candidates = store.allRecords;
  }

  const lowerQ = sanitizedQ ? sanitizedQ.toLowerCase() : null;
  let matched: InternalRecord[];
  if (lowerQ === null && minPct === null) {
    matched = candidates;
  } else {
    matched = [];
    for (let i = 0; i < candidates.length; i++) {
      const rec = candidates[i];
      if (minPct !== null && rec.attendancePct < minPct) continue;
      if (lowerQ !== null && !rec.searchIndex.includes(lowerQ)) continue;
      matched.push(rec);
    }
  }

  let ordered: InternalRecord[];
  if (sortBy === 'id' && direction === 'asc') {
    ordered = matched;
  } else {
    ordered = matched.slice();
    const factor = direction === 'desc' ? -1 : 1;
    ordered.sort((a, b) => factor * compareRecords(a, b, sortBy));
  }

  const totalMatches = ordered.length;
  const totalPages = totalMatches === 0 ? 0 : Math.ceil(totalMatches / pageSize);
  const fromIndex = Math.min((page - 1) * pageSize, totalMatches);
  const toIndex = Math.min(fromIndex + pageSize, totalMatches);
  const items = fromIndex < toIndex ? ordered.slice(fromIndex, toIndex).map(toPublicRecord) : [];

  const queryMs = elapsedMs(startNanos);

  return {
    items,
    pagination: {
      page,
      pageSize,
      totalMatches,
      totalPages,
      datasetSize: store.allRecords.length,
      hasNext: totalPages > 0 && page < totalPages,
      hasPrevious: page > 1 && totalPages > 0,
    },
    filters: {
      department,
      status,
      q: sanitizedQ,
      minPct,
      sortBy,
      direction,
    },
    timings: {
      seedMs: store.seedMs,
      queryMs,
      seedBudgetMs: CONFIG.budgets.seedMs,
      queryBudgetMs: CONFIG.budgets.queryMs,
      seedWithinBudget: store.seedMs <= CONFIG.budgets.seedMs,
      queryWithinBudget: queryMs <= CONFIG.budgets.queryMs,
    },
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // Security headers mirroring SecurityHeadersFilter.java
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  // Explicit CORS middleware mirroring CorsConfig.java (no wildcard origins or wildcard credentials)
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const originHeader = req.headers.origin;
    const isSimulatedOriginCheck = req.method === 'OPTIONS';

    if (originHeader) {
      const normalizedOrigin = originHeader.replace(/\/$/, '');
      if (ALLOWED_ORIGIN_SET.has(normalizedOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', CONFIG.cors.allowedMethods.join(', '));
        res.setHeader('Access-Control-Allow-Headers', CONFIG.cors.allowedHeaders.join(', '));
        res.setHeader('Access-Control-Max-Age', String(CONFIG.cors.maxAgeSeconds));
        if (isSimulatedOriginCheck) {
          res.status(200).end();
          return;
        }
      } else if (isSimulatedOriginCheck) {
        res.status(403).type('text/plain').send('Invalid CORS request');
        return;
      }
    } else if (isSimulatedOriginCheck) {
      res.setHeader('Allow', CONFIG.cors.allowedMethods.join(', '));
      res.status(200).end();
      return;
    }

    next();
  });

  app.get('/api/v1/attendance/meta', (_req: Request, res: Response) => {
    res.json({
      datasetSize: store.allRecords.length,
      defaultPageSize: CONFIG.defaultPageSize,
      maxPageSize: CONFIG.maxPageSize,
      maxQueryLength: CONFIG.maxQueryLength,
      departments: [...DEPARTMENTS],
      statuses: [...STATUSES],
      sortFields: [...SORT_FIELDS],
      corsAllowedOrigins: [...CONFIG.cors.allowedOrigins],
      seedMs: store.seedMs,
      seedBudgetMs: CONFIG.budgets.seedMs,
      queryBudgetMs: CONFIG.budgets.queryMs,
      seedWithinBudget: store.seedMs <= CONFIG.budgets.seedMs,
    });
  });

  app.get('/api/v1/attendance', (req: Request, res: Response) => {
    try {
      const response = queryAttendance(req);
      res.json(response);
    } catch (error) {
      if (error instanceof InvalidQueryError) {
        sendErrorResponse(res, req, error.code, error.message, error.violations);
        return;
      }
      sendErrorResponse(res, req, 'INVALID_ARGUMENT', 'Request could not be processed due to invalid input.', [
        { field: 'request', rejectedValue: null, reason: 'invalid query argument' },
      ]);
    }
  });

  // Safe allow-listed CORS probe helper for the in-app API Console (browsers cannot freely spoof Origin header)
  app.get('/api/v1/cors-probe', (req: Request, res: Response) => {
    const rawOrigin = getStringParam(req.query.origin) ?? '';
    const candidate = stripControlCharsAndTrim(rawOrigin).replace(/\/$/, '');
    if (!candidate) {
      sendErrorResponse(res, req, 'MISSING_PARAMETER', 'Query parameter origin is required.', [
        { field: 'origin', rejectedValue: null, reason: 'is required' },
      ]);
      return;
    }
    const allowed = ALLOWED_ORIGIN_SET.has(candidate);
    res.json({
      origin: candidate,
      allowed,
      simulatedHttpStatus: allowed ? 200 : 403,
      responseHeaders: allowed
        ? {
            'Access-Control-Allow-Origin': candidate,
            'Access-Control-Allow-Methods': CONFIG.cors.allowedMethods.join(', '),
            'Access-Control-Allow-Headers': CONFIG.cors.allowedHeaders.join(', '),
            'Access-Control-Max-Age': String(CONFIG.cors.maxAgeSeconds),
            Vary: 'Origin',
          }
        : {
            'X-CORS-Rejection': 'Origin is not present in attendance.cors.allowed-origins',
          },
      configuredAllowedOrigins: [...CONFIG.cors.allowedOrigins],
      allowCredentials: CONFIG.cors.allowCredentials,
    });
  });

  // Safe allow-listed project source file reader with strict path confinement
  app.get('/api/v1/project-files', (_req: Request, res: Response) => {
    const baseDir = path.resolve(__dirname);
    const files = PROJECT_FILES_MANIFEST.map((entry) => {
      const resolved = path.resolve(baseDir, entry.path);
      if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
        return null;
      }
      const content = fs.readFileSync(resolved, 'utf8');
      return {
        path: entry.path,
        category: entry.category,
        language: entry.language,
        content,
        bytes: Buffer.byteLength(content, 'utf8'),
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);

    res.json({
      projectName: 'student-attendance-portal',
      javaVersion: '21',
      springBootVersion: '3.4.2',
      fileCount: files.length,
      files,
    });
  });

  // Mount Vite middleware in development or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({
          timestamp: new Date().toISOString(),
          status: 404,
          error: 'Not Found',
          code: 'NOT_FOUND',
          message: 'Endpoint does not exist.',
          path: req.path,
          violations: [],
        });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(
      `Student Attendance Portal listening on http://localhost:${port} (${store.allRecords.length} records seeded in ${store.seedMs} ms)`,
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
