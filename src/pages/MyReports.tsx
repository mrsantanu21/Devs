import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ReporterHeader } from '../components/ReporterHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useReportDraft } from '../context/ReportContext';
import { listIncidentsApi } from '../lib/api';
import { formatShortDate } from '../lib/voiceAndGeo';
import type { IncidentRecord } from '../../shared/schemas';

const FILTER_OPTIONS = ['all', 'Submitted', 'Under Review', 'In Progress', 'Resolved'] as const;

export function MyReports() {
  const { myReportCodes } = useReportDraft();
  const [reports, setReports] = useState<IncidentRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (myReportCodes.length === 0) {
      setReports([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    listIncidentsApi({ codes: myReportCodes })
      .then((list) => setReports(list))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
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

      <main className="flex-1 max-w-[960px] w-full mx-auto px-4 sm:px-6 py-8 md:py-10 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg text-deep-navy">My Reports</h1>
            <p className="text-body-md text-secondary-text">
              View reports submitted from this browser and check their live review status.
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
          <div className="p-4 rounded-xl bg-danger-bg border border-danger/30 text-on-danger-bg text-body-md">
            {error}
          </div>
        )}

        {/* Recent Reports List */}
        {loading ? (
          <div className="bg-surface border border-border rounded-xl p-8 text-center text-secondary-text">
            Loading reports...
          </div>
        ) : reports.length === 0 ? (
          <div className="bg-surface border border-border rounded-xl p-8 text-center flex flex-col items-center gap-3">
            <p className="text-body-md text-secondary-text">
              You haven&apos;t submitted any reports from this browser yet.
            </p>
            <div className="flex flex-wrap items-center gap-3">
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
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-surface border border-border rounded-xl p-8 text-center flex flex-col items-center gap-3">
            <p className="text-body-md text-secondary-text">
              No reports match your current search or filter.
            </p>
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
          </div>
        ) : (
          <section id="reports-list" className="flex flex-col gap-3">
            {filtered.map((r) => (
              <article
                key={r.id}
                data-status={r.status}
                className="report-row bg-surface border border-border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-primary/50 transition-colors"
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-mono-md text-primary">{r.trackingCode}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-on-surface-subtle text-label-md">
                      {r.category}
                    </span>
                    <StatusBadge status={r.status} />
                  </div>
                  <h2 className="font-headline text-title-md text-deep-navy">{r.title}</h2>
                  <span className="text-body-sm text-secondary-text">
                    Submitted {formatShortDate(r.createdAt)}
                    {r.location ? ` • ${r.location}` : ''}
                  </span>
                </div>
                <Link
                  to={`/track/${r.trackingCode}`}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-surface border border-border-strong text-label-lg text-deep-navy hover:bg-light-blue hover:border-primary transition-colors shrink-0"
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
