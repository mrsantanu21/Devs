import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { ReporterHeader } from '../components/ReporterHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useReportDraft } from '../context/ReportContext';
import { listIncidentsApi } from '../lib/api';
import { formatShortDate } from '../lib/voiceAndGeo';
import type { IncidentRecord } from '../../shared/schemas';

const FILTER_OPTIONS = ['all', 'Submitted', 'Under Review', 'In Progress', 'Resolved', 'Closed'] as const;

export function MyReports() {
  const { myReportCodes } = useReportDraft();
  const [reports, setReports] = useState<IncidentRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = () => {
    if (myReportCodes.length === 0) {
      setReports([]);
      setLoading(false);
      return;
    }
    setError(null);
    setLoading(true);
    listIncidentsApi({ codes: myReportCodes })
      .then((list) => setReports(list))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myReportCodes]);

  const filtered = reports.filter((r) => {
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesText =
      !q ||
      r.title.toLowerCase().includes(q) ||
      r.trackingCode.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q);
    return matchesStatus && matchesText;
  });

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <ReporterHeader activeTab="my-reports" showCoordinatorLink={false} />

      <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 sm:px-6 py-8 md:py-10 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg text-deep-navy">My Reports</h1>
            <p className="text-body-md text-secondary-text">
              View your recent submissions and check their current progress.
            </p>
          </div>
          <Link
            to="/report"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-primary text-on-primary text-label-lg hover:bg-deep-navy transition-colors self-start"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span>New Report</span>
          </Link>
        </div>

        {/* Compact Search & Filter Bar */}
        <section className="bg-surface border border-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[18px] text-muted-text absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            >
              search
            </span>
            <input
              id="search-reports"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or tracking ID..."
              aria-label="Search reports"
              className="w-full pl-9 pr-3 py-2 rounded-md bg-background border border-border-strong text-body-md text-primary-text focus:border-primary focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {FILTER_OPTIONS.map((opt) => {
              const isSelected = statusFilter === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setStatusFilter(opt)}
                  className={
                    isSelected
                      ? 'filter-chip px-3 py-1.5 rounded-full bg-light-blue border border-primary text-on-light-blue text-label-md font-semibold'
                      : 'filter-chip px-3 py-1.5 rounded-full bg-surface border border-border text-secondary-text text-label-md hover:border-primary'
                  }
                >
                  {opt === 'all' ? 'All' : opt}
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-danger-bg border border-danger/30 text-on-danger-bg text-body-md flex flex-wrap items-center justify-between gap-3"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={loadReports}
              className="px-3.5 py-1.5 rounded-md bg-surface border border-border-strong text-label-md text-deep-navy hover:bg-light-blue"
            >
              Retry
            </button>
          </div>
        )}

        {/* Recent Reports List */}
        {loading ? (
          <div className="bg-surface border border-border rounded-xl p-8 text-center text-secondary-text">
            Loading reports...
          </div>
        ) : !error && reports.length === 0 ? (
          <EmptyState
            icon="inbox"
            heading="No reports yet."
            description="Your submitted reports will appear here once you submit one from this browser."
            action={
              <>
                <Link
                  to="/report"
                  className="px-4 py-2 rounded-md bg-primary text-on-primary text-label-md hover:bg-deep-navy transition-colors"
                >
                  Submit a Problem Report
                </Link>
                <Link
                  to="/track"
                  className="px-4 py-2 rounded-md bg-surface border border-border-strong text-label-md text-deep-navy hover:bg-surface-subtle transition-colors"
                >
                  Track by Reference Code
                </Link>
              </>
            }
          />
        ) : !error && filtered.length === 0 ? (
          <EmptyState
            icon="search_off"
            heading="No matching records found."
            description="No reports match your current search or status filter."
            action={
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                }}
                className="px-4 py-2 rounded-md bg-surface-subtle border border-border text-label-md text-deep-navy hover:border-primary"
              >
                Reset Filters
              </button>
            }
          />
        ) : (
          <section id="reports-list" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((r) => (
              <article
                key={r.id}
                data-status={r.status}
                className="report-row bg-surface border border-border rounded-xl p-6 shadow-sm flex flex-col justify-between gap-5 hover:border-primary/50 hover:shadow-md transition-all"
              >
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-surface-subtle text-deep-navy font-mono text-label-md">
                      {r.trackingCode}
                    </span>
                    <StatusBadge status={r.status} />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-label-md text-primary font-semibold">{r.category}</span>
                    <h2 className="font-headline text-title-md text-deep-navy">{r.title}</h2>
                    <span className="text-body-sm text-secondary-text">
                      Submitted {formatShortDate(r.createdAt)}
                      {r.location ? ` • ${r.location}` : ''}
                    </span>
                  </div>
                </div>
                <Link
                  to={`/track/${r.trackingCode}`}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-surface border border-border-strong text-label-lg text-deep-navy hover:bg-light-blue hover:border-primary transition-colors w-full"
                >
                  <span>View Details</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
