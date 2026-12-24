import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { ProjectFile } from '../types/attendance';
import { downloadSingleFile } from '../utils/exportZip';

interface SourceFilesViewProps {
  files: ProjectFile[];
  loading: boolean;
}

export function SourceFilesView({ files, loading }: SourceFilesViewProps) {
  const [selectedPath, setSelectedPath] = useState<string>('src/main/java/com/portal/attendance/service/AttendanceStoreService.java');
  const [copied, setCopied] = useState(false);

  const grouped = useMemo(() => {
    const map = new Map<string, ProjectFile[]>();
    for (const file of files) {
      const bucket = map.get(file.category) ?? [];
      bucket.push(file);
      map.set(file.category, bucket);
    }
    return Array.from(map.entries());
  }, [files]);

  const activeFile = useMemo(() => {
    if (files.length === 0) return null;
    return files.find((f) => f.path === selectedPath) ?? files[0];
  }, [files, selectedPath]);

  const lines = useMemo(() => {
    return activeFile ? activeFile.content.split('\n') : [];
  }, [activeFile]);

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-sm text-slate-600">
        Loading Spring Boot project files...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Source Files</h1>
          <p className="text-sm text-slate-600 mt-1">
            Inspect the complete Java 21, Spring Boot 3.4.2, Maven, JUnit 5/MockMvc, GitHub Actions, and shell script files directly from the workspace.
          </p>
        </div>
        <div className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
          {files.length} files · Java 21 · Spring Boot 3.4.2
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden max-h-[680px] overflow-y-auto">
          {grouped.map(([category, categoryFiles]) => (
            <div key={category} className="border-b border-slate-100 last:border-b-0">
              <div className="px-4 py-2 text-xs font-semibold text-slate-500 bg-slate-50 border-b border-slate-100">
                {category}
              </div>
              <div>
                {categoryFiles.map((file) => {
                  const shortName = file.path.split('/').pop() ?? file.path;
                  const active = activeFile?.path === file.path;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setSelectedPath(file.path)}
                      className={`w-full text-left px-4 py-2 flex items-baseline justify-between gap-2 transition-colors ${
                        active ? 'bg-slate-100 text-slate-900' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="font-mono text-xs truncate">{shortName}</span>
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        {(file.bytes / 1024).toFixed(1)} KB
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
          {activeFile && (
            <>
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono text-xs font-medium text-slate-900 truncate">
                    {activeFile.path}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                    {lines.length} lines · {(activeFile.bytes / 1024).toFixed(1)} KB · {activeFile.language}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 transition-colors whitespace-nowrap"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSingleFile(activeFile)}
                    className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              </div>

              <div className="overflow-auto max-h-[620px] bg-white">
                <table className="w-full border-collapse font-mono text-xs leading-5">
                  <tbody>
                    {lines.map((line, index) => (
                      <tr key={index} className="hover:bg-slate-50">
                        <td className="select-none text-right pr-4 pl-3 text-slate-400 tabular-nums align-top w-12 border-r border-slate-100">
                          {index + 1}
                        </td>
                        <td className="pl-4 pr-4 whitespace-pre text-slate-800">{line || ' '}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
