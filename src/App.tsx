import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { ApiConsoleView } from './components/ApiConsoleView';
import { DocsView } from './components/DocsView';
import { ExplorerView } from './components/ExplorerView';
import { SourceFilesView } from './components/SourceFilesView';
import type { AttendanceMetaResponse, ProjectFile } from './types/attendance';
import { downloadProjectArchive } from './utils/exportZip';

type ActiveTab = 'explorer' | 'console' | 'source' | 'docs';

const NAV_ITEMS: ReadonlyArray<{ id: ActiveTab; label: string }> = [
  { id: 'explorer', label: 'Explorer' },
  { id: 'console', label: 'API Console' },
  { id: 'source', label: 'Source Files' },
  { id: 'docs', label: 'Documentation' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('explorer');
  const [meta, setMeta] = useState<AttendanceMetaResponse | null>(null);
  const [projectFiles, setProjectFiles] = useState<ProjectFile[]>([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    fetch('/api/v1/attendance/meta')
      .then((res) => res.json())
      .then((data: AttendanceMetaResponse) => setMeta(data))
      .catch(() => setMeta(null));

    fetch('/api/v1/project-files')
      .then((res) => res.json())
      .then((data: { files?: ProjectFile[] }) => {
        setProjectFiles(Array.isArray(data.files) ? data.files : []);
      })
      .catch(() => setProjectFiles([]))
      .finally(() => setFilesLoading(false));
  }, []);

  const handleDownloadZip = async () => {
    if (projectFiles.length === 0) return;
    setDownloading(true);
    try {
      await downloadProjectArchive(projectFiles, 'student-attendance-portal');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-zone top navigation bar */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#explorer"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('explorer');
            }}
            className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Attendance Portal
          </a>

          <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-slate-900 border-slate-900'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => void handleDownloadZip()}
              disabled={downloading || projectFiles.length === 0}
              className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading ? 'Preparing...' : 'Download Project'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-8">
        {activeTab === 'explorer' && <ExplorerView meta={meta} />}
        {activeTab === 'console' && <ApiConsoleView meta={meta} />}
        {activeTab === 'source' && <SourceFilesView files={projectFiles} loading={filesLoading} />}
        {activeTab === 'docs' && <DocsView meta={meta} />}
      </main>
    </div>
  );
}
