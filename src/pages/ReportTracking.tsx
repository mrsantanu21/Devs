import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { ReporterHeader } from '../components/ReporterHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useNotifications } from '../context/NotificationContext';
import { useReportDraft } from '../context/ReportContext';
import { ApiError, deleteIncidentApi, getIncidentApi } from '../lib/api';
import { formatRelativeTime, formatShortDate, formatTimeOnly } from '../lib/voiceAndGeo';
import type { IncidentRecord, IncidentStatus } from '../../shared/schemas';

const STATUS_STEPS: Array<{
  status: IncidentStatus;
  icon: string;
  defaultDesc: string;
}> = [
  {
    status: 'Submitted',
    icon: 'check',
    defaultDesc: 'Report confirmed by reporter and assigned a tracking reference.',
  },
  {
    status: 'Under Review',
    icon: 'visibility',
    defaultDesc: 'Assigned to a platform coordinator to verify details and priority.',
  },
  {
    status: 'In Progress',
    icon: 'pending',
    defaultDesc: 'Awaiting coordinator routing and follow-up action.',
  },
  {
    status: 'Resolved',
    icon: 'task_alt',
    defaultDesc: 'Issue addressed and resolution summary posted.',
  },
  {
    status: 'Closed',
    icon: 'archive',
    defaultDesc: 'Report archived for reference.',
  },
];

export function ReportTracking() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { notify } = useNotifications();
  const { myReportCodes, forgetSubmittedCode, setFlashNotice } = useReportDraft();

  const [query, setQuery] = useState(code || myReportCodes[0] || '');
  const [incident, setIncident] = useState<IncidentRecord | null>(null);
  const [loading, setLoading] = useState(Boolean(code));
  const [error, setError] = useState<string | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadIncident = async (targetCode: string) => {
    const trimmed = targetCode.trim().toUpperCase();
    if (!trimmed) {
      setIncident(null);
      setLoading(false);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const data = await getIncidentApi(trimmed);
      setIncident(data);
    } catch (err) {
      setIncident(null);
      setError((err as Error).message || 'Report not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = code || myReportCodes[0] || '';
    setQuery(initial);
    if (initial) {
      loadIncident(initial);
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim().toUpperCase();
    if (!cleaned) {
      setError('Please enter a tracking reference.');
      return;
    }
    if (cleaned !== code) {
      navigate(`/track/${cleaned}`);
    } else {
      loadIncident(cleaned);
    }
  };

  const currentIdx = incident
    ? STATUS_STEPS.findIndex((s) => s.status === incident.status)
    : -1;

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <ReporterHeader activeTab="track" showCoordinatorLink={false} />

      <main className="flex-1 max-w-[920px] w-full mx-auto px-4 sm:px-6 py-8 md:py-10 flex flex-col gap-6">
        {/* Tracking Lookup Bar */}
        <section className="bg-surface border border-border rounded-xl p-6 shadow-sm flex flex-col gap-4">
          <div>
            <h1 className="font-headline text-headline-md text-deep-navy">
              Check Your Report Progress
            </h1>
            <p className="text-body-md text-secondary-text">
              Type your reference code below to see where things stand with your report.
            </p>
          </div>

          <form id="lookup-form" onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[18px] text-muted-text absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              >
                search
              </span>
              <input
                id="track-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter tracking reference (e.g., REC-2026-1234)"
                aria-label="Tracking Reference"
                className="w-full pl-10 pr-4 py-2.5 rounded-md bg-background border border-border-strong font-mono text-mono-md text-deep-navy focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-md bg-primary text-on-primary text-label-lg hover:bg-deep-navy disabled:opacity-60 transition-colors duration-state-change"
            >
              {loading ? 'Checking...' : 'Find Report'}
            </button>
          </form>

          {myReportCodes.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-body-sm">
              <span className="text-secondary-text">Your recent submissions:</span>
              {myReportCodes.slice(0, 5).map((sc) => {
                const isSelected = incident?.trackingCode === sc;
                return (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => {
                      setQuery(sc);
                      navigate(`/track/${sc}`);
                    }}
                    className={
                      isSelected
                        ? 'sample-ref px-2.5 py-1 rounded-full bg-light-blue text-on-light-blue font-mono text-label-md'
                        : 'sample-ref px-2.5 py-1 rounded-full bg-surface-subtle text-deep-navy font-mono text-label-md hover:bg-light-blue'
                    }
                  >
                    {sc}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-danger-bg border border-danger/30 text-on-danger-bg text-body-md"
          >
            {error}
          </div>
        )}

        {loading && !incident && (
          <div className="bg-surface border border-border rounded-xl p-8 text-center text-secondary-text">
            Retrieving report details...
          </div>
        )}

        {!loading && !incident && !error && (
          <EmptyState
            icon="track_changes"
            heading="No tracking reference selected."
            description="Enter your tracking reference code above to check live status updates and progress."
          />
        )}

        {/* Report Status & Timeline */}
        {incident && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Vertical Progress Timeline */}
            <section className="lg:col-span-7 bg-surface border border-border rounded-xl p-6 shadow-sm flex flex-col gap-5">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <h2 className="font-headline text-title-lg text-deep-navy">
                  What&apos;s Happening Now
                </h2>
                <StatusBadge status={incident.status} />
              </div>

              <ol id="timeline-list" className="flex flex-col gap-0">
                {STATUS_STEPS.map((step, idx) => {
                  const isCompleted = idx < currentIdx;
                  const isCurrent = idx === currentIdx;
                  const isLast = idx === STATUS_STEPS.length - 1;
                  const historyEntry = (incident.statusHistory ?? []).find(
                    (h) => h.status === step.status,
                  );

                  return (
                    <li
                      key={step.status}
                      className={`flex gap-4 ${isLast ? '' : 'pb-6'} relative`}
                    >
                      <div className="flex flex-col items-center">
                        {isCompleted ? (
                          <span className="w-7 h-7 rounded-full bg-success-bg text-on-success-bg flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              check
                            </span>
                          </span>
                        ) : isCurrent ? (
                          <span className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 ring-4 ring-light-blue">
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              {step.icon}
                            </span>
                          </span>
                        ) : (
                          <span className="w-7 h-7 rounded-full bg-surface-subtle text-muted-text border border-border flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              {step.icon}
                            </span>
                          </span>
                        )}
                        {!isLast && <span className="w-0.5 flex-1 bg-border mt-1.5" />}
                      </div>

                      <div className="flex-1 pt-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`text-title-md ${
                              isCurrent
                                ? 'text-primary font-semibold'
                                : isCompleted
                                  ? 'text-deep-navy font-semibold'
                                  : 'text-secondary-text font-medium'
                            }`}
                          >
                            {step.status}
                            {isCurrent ? ' (Current)' : ''}
                          </span>
                          {historyEntry && (
                            <span className="font-mono text-mono-md text-secondary-text tabular-nums">
                              {formatTimeOnly(historyEntry.createdAt)}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-body-sm mt-1 ${
                            isCurrent ? 'text-primary-text' : 'text-secondary-text'
                          }`}
                        >
                          {historyEntry ? historyEntry.message : step.defaultDesc}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>

            {/* Report Summary Details */}
            <aside className="lg:col-span-5 bg-surface border border-border rounded-xl p-6 shadow-sm flex flex-col gap-4">
              <div className="pb-3 border-b border-border">
                <span id="detail-id" className="font-mono text-mono-md text-primary">
                  {incident.trackingCode}
                </span>
                <h2 id="detail-title" className="font-headline text-title-lg text-deep-navy mt-1">
                  {incident.title}
                </h2>
              </div>

              <dl className="flex flex-col gap-3 text-body-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-secondary-text">Category</dt>
                  <dd id="detail-cat" className="text-deep-navy font-medium text-right">
                    {incident.category}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-secondary-text">Submitted</dt>
                  <dd id="detail-date" className="font-mono text-deep-navy tabular-nums">
                    {formatShortDate(incident.createdAt)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-secondary-text">Last Updated</dt>
                  <dd id="detail-updated" className="font-mono text-deep-navy tabular-nums">
                    {formatRelativeTime(incident.updatedAt)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-secondary-text">Location</dt>
                  <dd id="detail-loc" className="text-deep-navy text-right">
                    {incident.location || 'Not specified'}
                  </dd>
                </div>
              </dl>

              <div className="pt-3 border-t border-border">
                <span className="text-label-md text-secondary-text block mb-1.5">Summary</span>
                <p id="detail-summary" className="text-body-sm text-primary-text">
                  {incident.aiSummary}
                </p>
              </div>

              {incident.attachments && incident.attachments.length > 0 && (
                <div className="pt-3 border-t border-border flex flex-col gap-2">
                  <span className="text-label-md text-secondary-text">Attached Evidence</span>
                  <div className="flex flex-wrap gap-2">
                    {incident.attachments.map((att) =>
                      att.isImage ? (
                        <img
                          key={att.id}
                          src={att.url}
                          alt={att.originalName}
                          className="w-20 h-16 object-cover rounded-md border border-border"
                        />
                      ) : (
                        <a
                          key={att.id}
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-background border border-border text-body-sm text-primary hover:border-primary hover:underline"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            download
                          </span>
                          <span>{att.originalName}</span>
                        </a>
                      ),
                    )}
                  </div>
                </div>
              )}

              {incident.canDelete && (
                <div className="pt-4 border-t border-border">
                  <button
                    id="delete-report-btn"
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setShowDeleteDialog(true);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-danger/35 bg-danger-bg text-on-danger-bg text-label-lg hover:bg-danger hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger transition-colors duration-state-change"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      delete
                    </span>
                    <span>Delete Report</span>
                  </button>
                </div>
              )}
            </aside>
          </div>
        )}
      </main>

      {showDeleteDialog && incident && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-deep-navy/50 backdrop-blur-[1px] px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
        >
          <div className="w-full max-w-[460px] bg-surface border border-border rounded-xl p-6 shadow-lg flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-danger-bg text-danger flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  delete_forever
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                <h2
                  id="delete-dialog-title"
                  className="font-headline text-title-lg text-deep-navy"
                >
                  Delete this report?
                </h2>
                <p className="text-body-md text-secondary-text">
                  Are you sure you want to permanently delete this report? This action cannot be
                  undone. The associated attachments and report information will also be deleted.
                </p>
              </div>
            </div>

            {deleteError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-danger-bg border border-danger/30 text-on-danger-bg text-body-sm"
              >
                {deleteError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-border">
              <button
                id="cancel-delete-btn"
                type="button"
                disabled={deleting}
                onClick={() => {
                  setDeleteError(null);
                  setShowDeleteDialog(false);
                }}
                className="px-4 py-2 rounded-md bg-surface border border-border-strong text-label-lg text-deep-navy hover:bg-surface-subtle disabled:opacity-60 transition-colors"
              >
                Cancel
              </button>
              <button
                id="confirm-delete-btn"
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleteError(null);
                  setDeleting(true);
                  try {
                    await deleteIncidentApi(incident.id, incident.trackingCode);
                    forgetSubmittedCode(incident.trackingCode);
                    setFlashNotice('Report deleted successfully.');
                    notify({
                      type: 'SUCCESS',
                      title: 'Report Deleted',
                      message: `Report ${incident.trackingCode} was permanently deleted.`,
                      dedupKey: `delete:${incident.trackingCode}`,
                      silent: true,
                    });
                    setShowDeleteDialog(false);
                    navigate('/');
                  } catch (err) {
                    const apiErr = err as ApiError;
                    const msg = apiErr.message || 'Failed to delete report.';
                    setDeleteError(msg);
                    notify({
                      type: 'WARNING',
                      title: 'Deletion Failed',
                      message: msg,
                      dedupKey: `delete_err:${incident.trackingCode}:${msg}`,
                    });
                    if (apiErr.status === 409) {
                      await loadIncident(incident.trackingCode);
                    }
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="px-4 py-2 rounded-md bg-danger text-white text-label-lg hover:bg-on-danger-bg disabled:opacity-60 transition-colors"
              >
                {deleting ? 'Deleting...' : 'Yes, Delete Report'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
