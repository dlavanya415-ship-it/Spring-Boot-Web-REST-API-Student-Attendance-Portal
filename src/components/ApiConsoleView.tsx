import { useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import type { AttendanceMetaResponse } from '../types/attendance';

interface ApiConsoleViewProps {
  meta: AttendanceMetaResponse | null;
}

interface PresetScenario {
  id: string;
  label: string;
  description: string;
  kind: 'attendance' | 'meta' | 'cors';
  query?: Record<string, string>;
  origin?: string;
}

const PRESETS: PresetScenario[] = [
  {
    id: 'default-50k',
    label: 'Default 50k page',
    description: 'Verifies 50,000 records, default page size 25, seedMs and queryMs timings.',
    kind: 'attendance',
    query: {},
  },
  {
    id: 'indexed-filter',
    label: 'Indexed filter & sort',
    description: 'Uses composite department|status bucket with minPct=90 descending.',
    kind: 'attendance',
    query: {
      department: 'Computer Science',
      status: 'PRESENT',
      minPct: '90',
      sortBy: 'attendancePct',
      direction: 'desc',
      pageSize: '5',
    },
  },
  {
    id: 'control-chars',
    label: 'Control-char hygiene',
    description: 'Sends NUL, CR, LF, and TAB characters inside q to verify safe stripping.',
    kind: 'attendance',
    query: {
      q: '\u0000\r\nAda\tLovelace\u0007',
      pageSize: '5',
    },
  },
  {
    id: 'max-page-bound',
    label: 'pageSize=201 (400)',
    description: 'Exceeds configured maxPageSize=200 and triggers structured 400 error.',
    kind: 'attendance',
    query: { pageSize: '201' },
  },
  {
    id: 'min-pct-range',
    label: 'minPct=105 (400)',
    description: 'Violates @DecimalMax(100.0) constraint with structured violation details.',
    kind: 'attendance',
    query: { minPct: '105' },
  },
  {
    id: 'overlong-q',
    label: 'q > 120 chars (400)',
    description: 'Tests configured maxQueryLength=120 rejection.',
    kind: 'attendance',
    query: { q: 'a'.repeat(121) },
  },
  {
    id: 'bad-status-sort',
    label: 'Invalid status & sortBy (400)',
    description: 'Tests allow-list rejection for status and sortBy parameters.',
    kind: 'attendance',
    query: { status: 'UNKNOWN', sortBy: 'dropTable' },
  },
  {
    id: 'cors-allowed',
    label: 'CORS allowed origin',
    description: 'Checks preflight headers for http://localhost:3000 (no wildcards).',
    kind: 'cors',
    origin: 'http://localhost:3000',
  },
  {
    id: 'cors-blocked',
    label: 'CORS blocked origin',
    description: 'Confirms untrusted origin https://untrusted.example receives 403.',
    kind: 'cors',
    origin: 'https://untrusted.example',
  },
  {
    id: 'meta',
    label: 'GET /meta',
    description: 'Inspects dataset bounds, departments, allowed CORS origins, and budgets.',
    kind: 'meta',
  },
];

export function ApiConsoleView({ meta }: ApiConsoleViewProps) {
  const [selectedPresetId, setSelectedPresetId] = useState('default-50k');
  const [mode, setMode] = useState<'attendance' | 'meta' | 'cors'>('attendance');
  const [queryString, setQueryString] = useState('');
  const [corsOrigin, setCorsOrigin] = useState('http://localhost:3000');

  const [httpStatus, setHttpStatus] = useState<number | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [responseHeaders, setResponseHeaders] = useState<Record<string, string>>({});
  const [responseBody, setResponseBody] = useState('');
  const [running, setRunning] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const buildRequestPath = (
    targetMode: 'attendance' | 'meta' | 'cors',
    rawQuery: string,
    rawOrigin: string,
  ) => {
    if (targetMode === 'meta') return '/api/v1/attendance/meta';
    if (targetMode === 'cors') {
      return `/api/v1/cors-probe?origin=${encodeURIComponent(rawOrigin)}`;
    }
    const trimmed = rawQuery.trim().replace(/^\?/, '');
    return trimmed ? `/api/v1/attendance?${trimmed}` : '/api/v1/attendance';
  };

  const execute = async (
    targetMode: 'attendance' | 'meta' | 'cors',
    rawQuery: string,
    rawOrigin: string,
  ) => {
    const endpoint = buildRequestPath(targetMode, rawQuery, rawOrigin);
    setRunning(true);
    const start = performance.now();
    try {
      const res = await fetch(endpoint);
      const elapsed = performance.now() - start;
      const body = await res.json();
      const headers: Record<string, string> = {};
      res.headers.forEach((value, key) => {
        if (
          [
            'content-type',
            'cache-control',
            'x-content-type-options',
            'referrer-policy',
            'vary',
            'access-control-allow-origin',
          ].includes(key.toLowerCase())
        ) {
          headers[key] = value;
        }
      });

      setDurationMs(Number(elapsed.toFixed(2)));
      if (targetMode === 'cors' && body && typeof body.simulatedHttpStatus === 'number') {
        setHttpStatus(body.simulatedHttpStatus);
      } else {
        setHttpStatus(res.status);
      }
      setResponseHeaders(headers);
      setResponseBody(JSON.stringify(body, null, 2));
    } catch {
      setHttpStatus(500);
      setResponseBody(JSON.stringify({ error: 'Network request failed' }, null, 2));
    } finally {
      setRunning(false);
    }
  };

  const applyPreset = (preset: PresetScenario) => {
    setSelectedPresetId(preset.id);
    setMode(preset.kind);
    if (preset.kind === 'cors') {
      const nextOrigin = preset.origin ?? 'http://localhost:3000';
      setCorsOrigin(nextOrigin);
      void execute('cors', '', nextOrigin);
    } else if (preset.kind === 'meta') {
      setQueryString('');
      void execute('meta', '', '');
    } else {
      const params = new URLSearchParams(preset.query ?? {});
      const qs = params.toString();
      setQueryString(qs);
      void execute('attendance', qs, '');
    }
  };

  const requestPath = buildRequestPath(mode, queryString, corsOrigin);
  const curlCommand =
    mode === 'cors'
      ? `curl -i -X OPTIONS "http://localhost:8080/api/v1/attendance" -H "Origin: ${corsOrigin}" -H "Access-Control-Request-Method: GET"`
      : `curl -i "http://localhost:8080${requestPath}"`;

  const copyCurl = async () => {
    try {
      await navigator.clipboard.writeText(curlCommand);
      setCopiedCurl(true);
      window.setTimeout(() => setCopiedCurl(false), 1500);
    } catch {
      setCopiedCurl(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">API Console</h1>
        <p className="text-sm text-slate-600 mt-1">
          Exercise validation constraints, control-character sanitization, pagination bounds, timing fields, and CORS allow-list checks mirroring <span className="font-mono text-[13px] text-slate-800">AttendanceControllerTest.java</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Preset List */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
          <div className="px-4 py-3 text-xs font-semibold text-slate-600 bg-slate-50 rounded-t-lg">
            Verification Scenarios
          </div>
          {PRESETS.map((preset) => {
            const active = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`w-full text-left px-4 py-3 transition-colors ${
                  active ? 'bg-slate-100' : 'hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-medium text-slate-900">{preset.label}</div>
                <div className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  {preset.description}
                </div>
              </button>
            );
          })}
        </aside>

        {/* Request Builder & Response */}
        <section className="lg:col-span-8 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                {(['attendance', 'meta', 'cors'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setMode(tab)}
                    className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      mode === tab
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab === 'attendance' ? '/attendance' : tab === 'meta' ? '/meta' : 'CORS preflight'}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                Allowed origins: {meta ? meta.corsAllowedOrigins.length : 3} configured
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1 flex items-center h-10 border border-slate-200 rounded-md bg-slate-50 overflow-hidden">
                <span className="px-3 text-xs font-mono font-semibold text-blue-700 border-r border-slate-200 h-full inline-flex items-center whitespace-nowrap">
                  {mode === 'cors' ? 'OPTIONS' : 'GET'}
                </span>
                {mode === 'attendance' ? (
                  <input
                    type="text"
                    value={queryString}
                    onChange={(e) => setQueryString(e.target.value)}
                    placeholder="department=Computer+Science&status=PRESENT&pageSize=10"
                    aria-label="Query string parameters"
                    className="flex-1 h-full px-3 bg-white font-mono text-xs text-slate-900 focus:outline-none"
                  />
                ) : mode === 'cors' ? (
                  <input
                    type="text"
                    value={corsOrigin}
                    onChange={(e) => setCorsOrigin(e.target.value)}
                    placeholder="http://localhost:3000"
                    aria-label="Origin header value"
                    className="flex-1 h-full px-3 bg-white font-mono text-xs text-slate-900 focus:outline-none"
                  />
                ) : (
                  <span className="px-3 font-mono text-xs text-slate-700">/api/v1/attendance/meta</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void execute(mode, queryString, corsOrigin)}
                disabled={running}
                className="h-10 px-4 inline-flex items-center justify-center gap-1.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                {running ? 'Sending...' : 'Send request'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <code className="text-[12px] font-mono text-slate-600 truncate">
                {curlCommand}
              </code>
              <button
                type="button"
                onClick={() => void copyCurl()}
                className="px-2.5 py-1 inline-flex items-center gap-1 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {copiedCurl ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCurl ? 'Copied' : 'Copy curl'}
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3 text-xs">
                <span className="font-semibold text-slate-700">Response</span>
                {httpStatus !== null && (
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      httpStatus >= 200 && httpStatus < 300 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    HTTP {httpStatus} {httpStatus === 200 ? 'OK' : httpStatus === 400 ? 'Bad Request' : httpStatus === 403 ? 'Forbidden' : ''}
                  </span>
                )}
              </div>
              {durationMs !== null && (
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  Round-trip {durationMs.toFixed(2)} ms
                </span>
              )}
            </div>

            {Object.keys(responseHeaders).length > 0 && (
              <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/40 font-mono text-[11px] text-slate-600 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                {Object.entries(responseHeaders).map(([key, value]) => (
                  <div key={key} className="truncate">
                    <span className="text-slate-900">{key}:</span> {value}
                  </div>
                ))}
              </div>
            )}

            <pre className="p-4 text-xs font-mono text-slate-800 overflow-x-auto max-h-[520px] leading-relaxed bg-white m-0">
              {responseBody || 'Select a scenario or click "Send request" to inspect the live response payload.'}
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
