import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RotateCcw,
  Search,
} from 'lucide-react';
import type {
  ApiErrorResponse,
  AttendanceMetaResponse,
  AttendancePageResponse,
  AttendanceStatus,
  SortDirection,
  SortField,
} from '../types/attendance';

interface ExplorerViewProps {
  meta: AttendanceMetaResponse | null;
}

const STATUS_TABS: ReadonlyArray<{ value: '' | AttendanceStatus; label: string }> = [
  { value: '', label: 'All' },
  { value: 'PRESENT', label: 'Present' },
  { value: 'LATE', label: 'Late' },
  { value: 'ABSENT', label: 'Absent' },
  { value: 'EXCUSED', label: 'Excused' },
];

const STATUS_STYLE: Record<AttendanceStatus, string> = {
  PRESENT: 'text-emerald-700',
  LATE: 'text-amber-700',
  ABSENT: 'text-rose-700',
  EXCUSED: 'text-slate-600',
};

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  PRESENT: 'Present',
  LATE: 'Late',
  ABSENT: 'Absent',
  EXCUSED: 'Excused',
};

export function ExplorerView({ meta }: ExplorerViewProps) {
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState<'' | AttendanceStatus>('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [minPct, setMinPct] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sortBy, setSortBy] = useState<SortField>('id');
  const [direction, setDirection] = useState<SortDirection>('asc');

  const [data, setData] = useState<AttendancePageResponse | null>(null);
  const [apiError, setApiError] = useState<ApiErrorResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput);
      setPage(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (department) params.set('department', department);
    if (status) params.set('status', status);
    if (debouncedQuery.length > 0) params.set('q', debouncedQuery);
    if (minPct.trim() !== '') params.set('minPct', minPct.trim());
    params.set('page', String(page));
    params.set('pageSize', String(pageSize));
    params.set('sortBy', sortBy);
    params.set('direction', direction);

    setLoading(true);
    fetch(`/api/v1/attendance?${params.toString()}`)
      .then(async (res) => {
        const body = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setApiError(body as ApiErrorResponse);
          setData(null);
        } else {
          setApiError(null);
          setData(body as AttendancePageResponse);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setApiError({
            timestamp: new Date().toISOString(),
            status: 500,
            error: 'Network Error',
            code: 'NETWORK_ERROR',
            message: 'Unable to reach /api/v1/attendance.',
            path: '/api/v1/attendance',
            violations: [],
          });
          setData(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [department, status, debouncedQuery, minPct, page, pageSize, sortBy, direction]);

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setDirection(field === 'attendancePct' || field === 'lastMarkedDate' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setDepartment('');
    setStatus('');
    setSearchInput('');
    setDebouncedQuery('');
    setMinPct('');
    setPage(1);
    setPageSize(meta?.defaultPageSize ?? 25);
    setSortBy('id');
    setDirection('asc');
  };

  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />;
    return direction === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-blue-700" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-blue-700" />
    );
  };

  const hasFilters = Boolean(department || status || searchInput || minPct || sortBy !== 'id' || direction !== 'asc');

  return (
    <div className="space-y-6">
      {/* Summary Header & 4-Column Metric Strip */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Attendance Records
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Querying the indexed 50,000-record dataset via <span className="font-mono text-[13px] text-slate-800">GET /api/v1/attendance</span> with live validation and timing budgets.
            </p>
          </div>
          <div className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
            Default page {meta?.defaultPageSize ?? 25} · Max page {meta?.maxPageSize ?? 200} · Max query {meta?.maxQueryLength ?? 120} chars
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="px-5 py-4">
            <div className="text-xs text-slate-500">Seeded dataset</div>
            <div className="text-xl font-semibold text-slate-900 tabular-nums mt-1">
              {(data?.pagination.datasetSize ?? meta?.datasetSize ?? 50000).toLocaleString()}
            </div>
            <div className="text-xs text-slate-500 mt-1">records indexed</div>
          </div>

          <div className="px-5 py-4 border-l border-slate-200 lg:border-l-0">
            <div className="text-xs text-slate-500">Matching rows</div>
            <div className="text-xl font-semibold text-slate-900 tabular-nums mt-1">
              {data ? data.pagination.totalMatches.toLocaleString() : '—'}
            </div>
            <div className="text-xs text-slate-500 tabular-nums mt-1">
              {data ? `${data.pagination.totalPages.toLocaleString()} total pages` : 'awaiting response'}
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs text-slate-500">Startup seed time</div>
            <div className="text-xl font-semibold text-slate-900 tabular-nums mt-1">
              {(data?.timings.seedMs ?? meta?.seedMs ?? 0).toFixed(2)} ms
            </div>
            <div className="text-xs text-slate-500 tabular-nums mt-1">
              budget {(data?.timings.seedBudgetMs ?? meta?.seedBudgetMs ?? 2500).toFixed(0)} ms
            </div>
          </div>

          <div className="px-5 py-4 border-l border-slate-200 lg:border-l-0">
            <div className="text-xs text-slate-500">Last query time</div>
            <div className="text-xl font-semibold text-slate-900 tabular-nums mt-1">
              {data ? `${data.timings.queryMs.toFixed(3)} ms` : '—'}
            </div>
            <div className="text-xs text-slate-500 tabular-nums mt-1">
              budget {(data?.timings.queryBudgetMs ?? meta?.queryBudgetMs ?? 100).toFixed(0)} ms
              {data ? (data.timings.queryWithinBudget ? ' · within budget' : ' · over budget') : ''}
            </div>
          </div>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-4">
            <label htmlFor="attendance-search" className="block text-xs font-medium text-slate-600 mb-1.5">
              Search student, ID, course, or advisor
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="attendance-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="e.g. Ada Lovelace or CS-312"
                className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="department-select" className="block text-xs font-medium text-slate-600 mb-1.5">
              Department
            </label>
            <select
              id="department-select"
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            >
              <option value="">All departments</option>
              {(meta?.departments ?? []).map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="min-pct-input" className="block text-xs font-medium text-slate-600 mb-1.5">
              Min attendance %
            </label>
            <input
              id="min-pct-input"
              type="number"
              min={0}
              max={100}
              step="1"
              value={minPct}
              onChange={(e) => {
                setMinPct(e.target.value);
                setPage(1);
              }}
              placeholder="0 – 100"
              className="w-full h-10 px-3 text-sm tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="page-size-select" className="block text-xs font-medium text-slate-600 mb-1.5">
              Rows per page
            </label>
            <select
              id="page-size-select"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="w-full h-10 px-3 text-sm tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            >
              <option value={15}>15 rows</option>
              <option value={25}>25 rows</option>
              <option value={50}>50 rows</option>
              <option value={100}>100 rows</option>
              <option value={200}>200 rows</option>
            </select>
          </div>

          <div className="lg:col-span-1 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasFilters && page === 1 && pageSize === 25}
              className="h-10 px-3 inline-flex items-center justify-center gap-1.5 text-sm font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto max-w-full">
            {STATUS_TABS.map((tab) => {
              const active = status === tab.value;
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => {
                    setStatus(tab.value);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {data?.filters.q && (
            <div className="text-xs text-slate-500">
              Sanitized query: <span className="font-mono text-slate-800">{data.filters.q}</span>
            </div>
          )}
        </div>
      </section>

      {/* Structured 400 Error Display */}
      {apiError && (
        <section className="bg-rose-50 border border-rose-200 rounded-lg p-4 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold text-rose-900">
              HTTP {apiError.status} {apiError.error} · {apiError.code}
            </h2>
            <span className="font-mono text-xs text-rose-700">{apiError.path}</span>
          </div>
          <p className="text-rose-800 mt-1">{apiError.message}</p>
          {apiError.violations.length > 0 && (
            <ul className="mt-3 space-y-1 font-mono text-xs text-rose-900">
              {apiError.violations.map((v, i) => (
                <li key={`${v.field}-${i}`}>
                  {v.field}: {v.reason}
                  {v.rejectedValue !== null ? ` (received: "${v.rejectedValue}")` : ''}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* High-Density Attendance Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('id')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Student ID {renderSortIcon('id')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('studentName')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Student {renderSortIcon('studentName')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('department')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Department {renderSortIcon('department')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">Course</th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                  >
                    Status {renderSortIcon('status')}
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('attendancePct')}
                    className="inline-flex items-center justify-end gap-1 hover:text-slate-900 whitespace-nowrap ml-auto"
                  >
                    Attendance {renderSortIcon('attendancePct')}
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Sessions</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('lastMarkedDate')}
                    className="inline-flex items-center justify-end gap-1 hover:text-slate-900 whitespace-nowrap ml-auto"
                  >
                    Last marked {renderSortIcon('lastMarkedDate')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {loading &&
                Array.from({ length: Math.min(pageSize, 10) }).map((_, idx) => (
                  <tr key={idx} className="h-10">
                    <td colSpan={8} className="px-4 py-2">
                      <div className="h-4 bg-slate-100 rounded animate-pulse w-full" />
                    </td>
                  </tr>
                ))}

              {!loading && data && data.items.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-900">
                      No attendance records match the current filters.
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Adjust the search query, department, status, or attendance threshold to view records.
                    </p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
                    >
                      Clear filters
                    </button>
                  </td>
                </tr>
              )}

              {!loading &&
                data &&
                data.items.map((row) => (
                  <tr key={row.id} className="h-10 hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-2 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {row.studentId}
                    </td>
                    <td className="px-4 py-2 text-slate-900 font-medium whitespace-nowrap">
                      {row.studentName}
                    </td>
                    <td className="px-4 py-2 text-slate-700 whitespace-nowrap">
                      {row.department}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {row.courseCode}
                    </td>
                    <td className={`px-4 py-2 font-medium whitespace-nowrap ${STATUS_STYLE[row.status]}`}>
                      {STATUS_LABEL[row.status]}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {row.attendancePct.toFixed(1)}%
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {row.sessionsAttended}/{row.sessionsTotal}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {row.lastMarkedDate}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50/70">
          <div className="text-xs text-slate-600 tabular-nums">
            {data && data.pagination.totalMatches > 0 ? (
              <>
                Showing{' '}
                <span className="font-medium text-slate-900">
                  {((data.pagination.page - 1) * data.pagination.pageSize + 1).toLocaleString()}
                </span>
                –
                <span className="font-medium text-slate-900">
                  {Math.min(
                    data.pagination.page * data.pagination.pageSize,
                    data.pagination.totalMatches,
                  ).toLocaleString()}
                </span>{' '}
                of{' '}
                <span className="font-medium text-slate-900">
                  {data.pagination.totalMatches.toLocaleString()}
                </span>{' '}
                matching records
              </>
            ) : (
              '0 matching records'
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage(1)}
              disabled={!data?.pagination.hasPrevious}
              aria-label="First page"
              className="h-8 w-8 inline-flex items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={!data?.pagination.hasPrevious}
              aria-label="Previous page"
              className="h-8 px-2.5 inline-flex items-center gap-1 rounded border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <span className="px-3 text-xs text-slate-700 tabular-nums whitespace-nowrap">
              Page {data?.pagination.page ?? page} of {data?.pagination.totalPages ? data.pagination.totalPages.toLocaleString() : '—'}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              disabled={!data?.pagination.hasNext}
              aria-label="Next page"
              className="h-8 px-2.5 inline-flex items-center gap-1 rounded border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => data && setPage(Math.max(1, data.pagination.totalPages))}
              disabled={!data?.pagination.hasNext}
              aria-label="Last page"
              className="h-8 w-8 inline-flex items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
