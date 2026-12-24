export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export type SortField =
  | 'id'
  | 'studentName'
  | 'department'
  | 'attendancePct'
  | 'status'
  | 'lastMarkedDate';

export type SortDirection = 'asc' | 'desc';

export interface AttendanceRecord {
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
}

export interface AttendancePageResponse {
  items: AttendanceRecord[];
  pagination: {
    page: number;
    pageSize: number;
    totalMatches: number;
    totalPages: number;
    datasetSize: number;
    hasNext: boolean;
    hasPrevious: boolean;
  };
  filters: {
    department: string | null;
    status: AttendanceStatus | null;
    q: string | null;
    minPct: number | null;
    sortBy: SortField;
    direction: SortDirection;
  };
  timings: {
    seedMs: number;
    queryMs: number;
    seedBudgetMs: number;
    queryBudgetMs: number;
    seedWithinBudget: boolean;
    queryWithinBudget: boolean;
  };
}

export interface AttendanceMetaResponse {
  datasetSize: number;
  defaultPageSize: number;
  maxPageSize: number;
  maxQueryLength: number;
  departments: string[];
  statuses: AttendanceStatus[];
  sortFields: SortField[];
  corsAllowedOrigins: string[];
  seedMs: number;
  seedBudgetMs: number;
  queryBudgetMs: number;
  seedWithinBudget: boolean;
}

export interface FieldViolation {
  field: string;
  rejectedValue: string | null;
  reason: string;
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  code: string;
  message: string;
  path: string;
  violations: FieldViolation[];
}

export interface ProjectFile {
  path: string;
  category: string;
  language: string;
  content: string;
  bytes: number;
}
