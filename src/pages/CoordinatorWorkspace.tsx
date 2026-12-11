import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { NotificationSettingsModal } from '../components/NotificationSettingsModal';
import { StatusBadge } from '../components/StatusBadge';
import { ThemeToggle } from '../components/ThemeToggle';
import { useNotifications } from '../context/NotificationContext';
import {
  addInternalNoteApi,
  deleteIncidentAsCoordinatorApi,
  listIncidentsApi,
  updateIncidentStatusApi,
  verifyCoordinatorCodeApi,
} from '../lib/api';
import {
  formatRelativeTime,
  formatShortDateTime,
  formatTimeOnly,
} from '../lib/voiceAndGeo';
import type { IncidentRecord, IncidentStatus } from '../../shared/schemas';

const QUEUE_TABS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'Overview' },
  { key: 'Submitted', label: 'New Submissions' },
  { key: 'Under Review', label: 'Under Review' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'Resolved', label: 'Resolved' },
  { key: 'Closed', label: 'Closed' },
];

const QUICK_STATUS_TRIGGERS: Array<{ status: IncidentStatus; icon: string }> = [
  { status: 'Under Review', icon: 'visibility' },
  { status: 'In Progress', icon: 'engineering' },
  { status: 'Resolved', icon: 'check_circle' },
  { status: 'Closed', icon: 'archive' },
];

const COORD_STORAGE_KEY = 'record_coordinator_code_v1';

export function CoordinatorWorkspace() {
  const { notify, soundPrefs, setSettingsOpen } = useNotifications();
  const knownIdsRef = useRef<Set<string> | null>(null);
  const [coordinatorCode, setCoordinatorCode] = useState<string>(() => {
    try {
      return sessionStorage.getItem(COORD_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [codeInput, setCodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [reports, setReports] = useState<IncidentRecord[]>([]);
  const [queueFilter, setQueueFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [internalNote, setInternalNote] = useState('');
  const [loading, setLoading] = useState(Boolean(coordinatorCode));
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchReports = async (code: string) => {
    setLoading(true);
    setError(null);
    try {
      const list = await listIncidentsApi({ coordinatorCode: code });
      const prevKnown = knownIdsRef.current;
      if (prevKnown !== null) {
        const newlyArrived = list.filter((r) => !prevKnown.has(r.id));
        if (newlyArrived.length > 0) {
          const newest = newlyArrived[0];
          notify({
            type: 'NEW_REPORT',
            title:
              newlyArrived.length === 1
                ? 'New Report Received'
                : `${newlyArrived.length} New Reports Received`,
            message: `${newest.trackingCode} — ${newest.title}`,
            dedupKey: `new_report:${newest.id}`,
          });
        }
      }
      knownIdsRef.current = new Set(list.map((r) => r.id));

      setReports(list);
      if (list.length === 0) {
        setActiveId(null);
      } else if (!activeId || !list.some((r) => r.id === activeId)) {
        setActiveId(list[0].id);
      }
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      notify({
        type: 'WARNING',
        title: 'Queue Load Failed',
        message: msg,
        dedupKey: `coord_load_err:${msg}`,
      });
      if (msg.toLowerCase().includes('authorization')) {
        setCoordinatorCode('');
        try {
          sessionStorage.removeItem(COORD_STORAGE_KEY);
        } catch {
          // ignore
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (coordinatorCode) {
      fetchReports(coordinatorCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coordinatorCode]);

  useEffect(() => {
    if (!previewAttachment) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewAttachment(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewAttachment]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmed = codeInput.trim();
    if (!trimmed) {
      setAuthError('Please enter your coordinator access code.');
      return;
    }
    setVerifying(true);
    try {
      await verifyCoordinatorCodeApi(trimmed);
      try {
        sessionStorage.setItem(COORD_STORAGE_KEY, trimmed);
      } catch {
        // ignore
      }
      setCoordinatorCode(trimmed);
      setCodeInput('');
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setVerifying(false);
    }
  };

  const handleSignOut = () => {
    setSettingsOpen(false);
    setPreviewAttachment(null);
    knownIdsRef.current = null;
    setActiveId(null);
    setCoordinatorCode('');
    setReports([]);
    try {
      sessionStorage.removeItem(COORD_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const filteredReports = reports.filter((r) => {
    const matchesQueue = queueFilter === 'all' || r.status === queueFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.trackingCode.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q);
    return matchesQueue && matchesSearch;
  });

  const activeReport =
    reports.find((r) => r.id === activeId) || filteredReports[0] || null;

  const handleSelectReport = (r: IncidentRecord) => {
    setActiveId(r.id);
    setFeedback(null);
    setError(null);
  };

  const handleQuickStatusUpdate = async (newStatus: IncidentStatus) => {
    if (!activeReport || !coordinatorCode) return;
    setError(null);
    setFeedback(null);
    setSavingStatus(true);
    try {
      const updated = await updateIncidentStatusApi(
        activeReport.id,
        newStatus,
        coordinatorCode,
      );
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setFeedback(`Status updated to "${updated.status}" and saved to database.`);
      notify({
        type: 'STATUS_UPDATE',
        title: 'Status Updated',
        message: `${updated.trackingCode} moved to ${updated.status}.`,
        dedupKey: `status:${updated.id}:${updated.status}:${updated.updatedAt}`,
      });
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      notify({
        type: 'WARNING',
        title: 'Status Update Failed',
        message: msg,
        dedupKey: `status_err:${activeReport.id}:${msg}`,
      });
    } finally {
      setSavingStatus(false);
    }
  };

  const handleSaveInternalNote = async () => {
    if (!activeReport || !coordinatorCode) return;
    if (!internalNote.trim()) {
      setError('Please enter a confidential note before saving.');
      return;
    }
    setError(null);
    setFeedback(null);
    setSavingNote(true);
    try {
      const updated = await addInternalNoteApi(
        activeReport.id,
        internalNote.trim(),
        coordinatorCode,
      );
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setInternalNote('');
      setFeedback('Confidential coordinator note saved (hidden from reporter).');
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      notify({
        type: 'WARNING',
        title: 'Note Save Failed',
        message: msg,
        dedupKey: `note_err:${activeReport.id}:${msg}`,
      });
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteReport = async () => {
    if (!activeReport || !coordinatorCode) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      const targetId = activeReport.id;
      const targetCode = activeReport.trackingCode;
      await deleteIncidentAsCoordinatorApi(targetId, coordinatorCode);
      const remaining = reports.filter((r) => r.id !== targetId);
      knownIdsRef.current = new Set(remaining.map((r) => r.id));
      setReports(remaining);
      setActiveId(remaining[0]?.id ?? null);
      setShowDeleteDialog(false);
      setFeedback(`Report ${targetCode} has been permanently deleted.`);
      notify({
        type: 'SUCCESS',
        title: 'Report Deleted',
        message: `${targetCode} and its attachments were permanently removed.`,
        dedupKey: `coord_delete:${targetId}`,
      });
    } catch (err) {
      const msg = (err as Error).message || 'Failed to delete report.';
      setDeleteError(msg);
      notify({
        type: 'WARNING',
        title: 'Delete Failed',
        message: msg,
        dedupKey: `coord_delete_err:${activeReport.id}:${msg}`,
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      {/* Coordinator Header */}
      <header className="bg-[#101B35] text-white border-b border-border sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2.5">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <rect width="28" height="28" rx="8" fill="#356AE6" />
                <circle cx="14" cy="14" r="6.5" stroke="#FFFFFF" strokeWidth="2" />
                <circle cx="14" cy="14" r="2.75" fill="#FFFFFF" />
              </svg>
              <span className="font-headline text-title-lg text-white tracking-tight">
                Record
              </span>
            </Link>
            <span className="px-2.5 py-0.5 rounded-full bg-light-blue text-on-light-blue text-label-md">
              Coordinator Workspace
            </span>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle variant="navy" />
            {coordinatorCode && (
              <>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="Notification and sound preferences"
                  title="Global Sound & Notification Preferences"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-white/20 text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {soundPrefs.enabled ? 'volume_up' : 'volume_off'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => fetchReports(coordinatorCode)}
                  aria-label="Refresh queue"
                  title="Refresh queue"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-white/20 text-label-md text-white hover:bg-white/10 transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    refresh
                  </span>
                  <span className="hidden sm:inline">Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-3 py-1.5 rounded-md border border-white/20 text-label-md text-white hover:bg-white/10 transition-colors"
                >
                  Lock
                </button>
              </>
            )}
            <Link
              to="/report"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-surface text-deep-navy text-label-md hover:bg-light-blue transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                swap_horiz
              </span>
              <span>Switch to Reporter</span>
            </Link>
          </div>
        </div>
      </header>

      {!coordinatorCode ? (
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <form
            onSubmit={handleSignIn}
            className="w-full max-w-[440px] bg-surface border border-border rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-5"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-light-blue text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  lock
                </span>
              </div>
              <div>
                <h1 className="font-headline text-title-lg text-deep-navy">Coordinator Sign In</h1>
                <p className="text-body-sm text-secondary-text">
                  Enter your coordinator access code to review reports and attachments.
                </p>
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-danger-bg border border-danger/30 text-on-danger-bg text-body-sm"
              >
                {authError}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="coord-code-input" className="text-label-md text-deep-navy">
                Access Code
              </label>
              <input
                id="coord-code-input"
                type="password"
                autoComplete="current-password"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Enter coordinator access code..."
                className="w-full px-3.5 py-2.5 rounded-md bg-background border border-border-strong font-mono text-mono-md text-deep-navy focus:border-primary focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <span className="text-body-sm text-secondary-text">
                Authorized coordinator access only.
              </span>
            </div>

            <button
              type="submit"
              disabled={verifying}
              className="w-full py-2.5 rounded-md bg-primary text-on-primary text-label-lg hover:bg-deep-navy disabled:opacity-60 transition-colors"
            >
              {verifying ? 'Verifying...' : 'Unlock Coordinator Workspace'}
            </button>
          </form>
        </main>
      ) : (
        <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
          {/* Queue Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
            <div className="flex flex-wrap items-center gap-2">
              {QUEUE_TABS.map((tab) => {
                const isActive = queueFilter === tab.key;
                const label =
                  tab.key === 'all' ? `${tab.label} (${reports.length})` : tab.label;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setQueueFilter(tab.key)}
                    className={
                      isActive
                        ? 'queue-tab px-3.5 py-1.5 rounded-full bg-light-blue border border-primary text-on-light-blue text-label-md font-semibold'
                        : 'queue-tab px-3.5 py-1.5 rounded-full bg-surface border border-border text-secondary-text text-label-md hover:border-primary'
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-3">
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[16px] text-muted-text absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                >
                  search
                </span>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter queue..."
                  aria-label="Filter coordinator queue"
                  className="pl-8 pr-3 py-1.5 rounded-md bg-surface border border-border-strong text-body-sm text-primary-text focus:border-primary focus:outline-none"
                />
              </div>
              <span className="hidden xl:inline text-body-sm text-secondary-text">
                Internal review workspace — not connected to external emergency dispatch
              </span>
            </div>
          </div>

          {loading ? (
            <div className="bg-surface border border-border rounded-xl p-8 text-center text-secondary-text">
              Loading coordinator queue...
            </div>
          ) : error && reports.length === 0 ? (
            <div
              role="alert"
              className="p-4 rounded-xl bg-danger-bg border border-danger/30 text-on-danger-bg text-body-md flex flex-wrap items-center justify-between gap-3"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => fetchReports(coordinatorCode)}
                className="px-3.5 py-1.5 rounded-md bg-surface border border-border-strong text-label-md text-deep-navy hover:bg-light-blue"
              >
                Retry
              </button>
            </div>
          ) : reports.length === 0 ? (
            <EmptyState
              icon="inbox"
              heading="No incidents currently require review."
              description="Submitted reports will appear here as soon as reporters submit them."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Report List */}
              <section
                aria-label="Submitted reports queue"
                className="lg:col-span-4 flex flex-col gap-3"
              >
                {filteredReports.length === 0 ? (
                  <div className="bg-surface border border-border rounded-xl p-6 text-center text-body-sm text-secondary-text">
                    No reports in this queue.
                  </div>
                ) : (
                  filteredReports.map((r) => {
                    const isSelected = activeReport?.id === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handleSelectReport(r)}
                        className={`queue-item text-left bg-surface rounded-xl p-4 flex flex-col gap-1.5 transition-colors ${
                          isSelected
                            ? 'border-2 border-primary shadow-sm'
                            : 'border border-border hover:border-primary/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="font-mono text-mono-md text-primary">
                            {r.trackingCode}
                          </span>
                          <StatusBadge status={r.status} />
                        </div>
                        <h2 className="font-headline text-title-md text-deep-navy">{r.title}</h2>
                        <span className="text-body-sm text-secondary-text">
                          {r.category} • {formatRelativeTime(r.updatedAt)}
                        </span>
                      </button>
                    );
                  })
                )}
              </section>

              {/* Right: Segregated Report Details & Internal Coordinator Tools */}
              {activeReport && (
                <div className="lg:col-span-8 flex flex-col gap-5">
                  {/* 1. Key Report Details (Surfaced at Top) */}
                  <section
                    aria-label="Key report details"
                    className="bg-surface border border-border rounded-xl p-6 shadow-sm flex flex-col gap-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          id="coord-id"
                          className="px-2.5 py-1 rounded-full bg-surface-subtle text-deep-navy font-mono text-label-md font-semibold"
                        >
                          {activeReport.trackingCode}
                        </span>
                        <span
                          id="coord-cat"
                          className="px-2.5 py-1 rounded-full bg-light-blue text-on-light-blue text-label-md font-semibold"
                        >
                          {activeReport.category}
                        </span>
                        <StatusBadge status={activeReport.status} />
                      </div>
                      <span
                        id="coord-time"
                        className="font-mono text-mono-md text-secondary-text tabular-nums"
                      >
                        Submitted {formatShortDateTime(activeReport.createdAt)}
                      </span>
                    </div>

                    <div>
                      <h1
                        id="coord-title"
                        className="font-headline text-headline-md font-bold text-deep-navy leading-snug"
                      >
                        {activeReport.title}
                      </h1>
                      <div className="flex items-center gap-2 text-body-sm text-secondary-text mt-1.5">
                        <span
                          className="material-symbols-outlined text-[16px] text-muted-text"
                          aria-hidden="true"
                        >
                          location_on
                        </span>
                        <span id="coord-loc">{activeReport.location || 'Not specified'}</span>
                      </div>
                    </div>
                  </section>

                  {/* 2. Reporter-Provided Information (Clearly Segregated) */}
                  <section
                    aria-label="Reporter-provided information"
                    className="bg-surface border border-border rounded-xl p-6 shadow-sm flex flex-col gap-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
                      <div className="flex items-center gap-2">
                        <span
                          className="material-symbols-outlined text-[20px] text-primary"
                          aria-hidden="true"
                        >
                          person_outline
                        </span>
                        <h2 className="font-headline text-title-md text-deep-navy font-semibold">
                          Reporter-Provided Information
                        </h2>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-light-blue text-on-light-blue text-label-md font-medium">
                        Visible to Reporter
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="material-symbols-outlined text-[16px] text-primary"
                            aria-hidden="true"
                          >
                            auto_awesome
                          </span>
                          <span className="text-label-md text-deep-navy font-semibold">
                            Report Summary
                          </span>
                        </div>
                        <p
                          id="coord-summary"
                          className="p-4 rounded-lg bg-background border border-border text-body-md text-primary-text leading-relaxed"
                        >
                          {activeReport.aiSummary}
                        </p>
                      </div>

                      <div className="flex flex-col gap-2">
                        <span className="text-label-md text-deep-navy font-semibold">
                          Attached Evidence
                        </span>
                        {activeReport.attachments.length === 0 ? (
                          <div className="p-3.5 rounded-lg bg-background border border-border text-body-sm text-secondary-text">
                            No photo or file attached by reporter
                          </div>
                        ) : (
                          <div className="flex flex-col gap-2">
                            {activeReport.attachments.map((att) => {
                              const secureUrl = `${att.url.split('?')[0]}?coordinatorCode=${encodeURIComponent(coordinatorCode)}`;
                              return (
                                <div
                                  key={att.id}
                                  className="flex items-center gap-3.5 p-3.5 rounded-lg bg-background border border-border"
                                >
                                  {att.isImage ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewAttachment({
                                          url: secureUrl,
                                          name: att.originalName,
                                        })
                                      }
                                      aria-label={`View full image ${att.originalName}`}
                                      className="shrink-0 rounded-md overflow-hidden border border-border hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
                                    >
                                      <img
                                        src={secureUrl}
                                        alt={att.originalName}
                                        className="w-24 h-20 object-cover"
                                      />
                                    </button>
                                  ) : (
                                    <div className="w-12 h-12 rounded-md bg-light-blue text-primary flex items-center justify-center shrink-0">
                                      <span
                                        className="material-symbols-outlined text-[20px]"
                                        aria-hidden="true"
                                      >
                                        description
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                                    <span className="text-label-lg text-deep-navy font-semibold truncate">
                                      {att.originalName}
                                    </span>
                                    <span className="text-body-sm text-secondary-text">
                                      Uploaded by Guest Reporter • {(att.sizeBytes / 1024).toFixed(0)} KB
                                    </span>
                                  </div>
                                  {att.isImage ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewAttachment({
                                          url: secureUrl,
                                          name: att.originalName,
                                        })
                                      }
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-strong bg-surface text-label-md text-deep-navy hover:border-primary hover:bg-light-blue transition-colors shrink-0"
                                    >
                                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                                        zoom_in
                                      </span>
                                      <span>View</span>
                                    </button>
                                  ) : (
                                    <a
                                      href={secureUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-strong bg-surface text-label-md text-deep-navy hover:border-primary hover:bg-light-blue transition-colors shrink-0"
                                    >
                                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                                        download
                                      </span>
                                      <span>Open</span>
                                    </a>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* 3. Internal Coordinator Tools (Segregated Workspace) */}
                  <section
                    aria-label="Internal coordinator tools"
                    className="bg-surface border-2 border-deep-navy/15 rounded-xl p-6 shadow-sm flex flex-col gap-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
                      <div className="flex items-center gap-2">
                        <span
                          className="material-symbols-outlined text-[20px] text-deep-navy"
                          aria-hidden="true"
                        >
                          admin_panel_settings
                        </span>
                        <h2 className="font-headline text-title-md text-deep-navy font-semibold">
                          Internal Coordinator Tools
                        </h2>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-bg text-on-warning-bg text-label-md font-semibold">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          lock
                        </span>
                        Confidential — Hidden from Reporter
                      </span>
                    </div>

                    {feedback && (
                      <div className="p-3 rounded-lg bg-success-bg border border-success/30 text-on-success-bg text-body-sm">
                        {feedback}
                      </div>
                    )}

                    {error && (
                      <div className="p-3 rounded-lg bg-danger-bg border border-danger/30 text-on-danger-bg text-body-sm">
                        {error}
                      </div>
                    )}

                    {/* Direct Action Triggers for Fast Status Updates */}
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-label-md text-deep-navy font-semibold">
                          Quick Status Update
                        </span>
                        <span className="text-body-sm text-secondary-text">
                          One-click status transition
                        </span>
                      </div>
                      <div id="status-triggers" className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {QUICK_STATUS_TRIGGERS.map((btn) => {
                          const isCurrent = activeReport.status === btn.status;
                          return (
                            <button
                              key={btn.status}
                              type="button"
                              disabled={savingStatus}
                              onClick={() => handleQuickStatusUpdate(btn.status)}
                              className={`status-trigger inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-label-md font-semibold transition-colors ${
                                isCurrent
                                  ? 'bg-deep-navy text-on-deep-navy shadow-sm'
                                  : 'bg-background border border-border-strong text-deep-navy hover:bg-light-blue hover:border-primary'
                              }`}
                            >
                              <span
                                className="material-symbols-outlined text-[16px]"
                                aria-hidden="true"
                              >
                                {btn.icon}
                              </span>
                              <span>{btn.status}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Confidential Notes */}
                    <div className="p-4 rounded-xl bg-warning-bg/35 border border-warning/35 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="material-symbols-outlined text-[18px] text-on-warning-bg"
                            aria-hidden="true"
                          >
                            lock
                          </span>
                          <label
                            htmlFor="internal-note"
                            className="text-label-lg text-on-warning-bg font-semibold"
                          >
                            Confidential Notes
                          </label>
                        </div>
                        <span className="text-body-sm text-on-warning-bg">Staff eyes only</span>
                      </div>

                      {(activeReport.internalNotes ?? []).length === 0 ? (
                        <p className="text-body-sm text-on-warning-bg/80">
                          No internal notes have been added.
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-1.5">
                          {(activeReport.internalNotes ?? []).map((n) => (
                            <li
                              key={n.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-surface border border-border text-body-sm"
                            >
                              <span className="text-primary-text">{n.note}</span>
                              <span className="font-mono text-mono-md text-secondary-text shrink-0">
                                {formatTimeOnly(n.createdAt)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}

                      <textarea
                        id="internal-note"
                        rows={2}
                        value={internalNote}
                        onChange={(e) => setInternalNote(e.target.value)}
                        placeholder="Add confidential coordination note (never visible on public tracking)..."
                        className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-border-strong text-body-md text-primary-text focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary resize-none"
                      />
                      <div className="flex justify-end">
                        <button
                          id="save-note-btn"
                          type="button"
                          disabled={savingNote}
                          onClick={handleSaveInternalNote}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-deep-navy text-on-deep-navy text-label-md font-semibold hover:bg-primary transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            save
                          </span>
                          <span>{savingNote ? 'Saving...' : 'Save Confidential Note'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Internal Activity History */}
                    <div className="flex flex-col gap-2.5 pt-1">
                      <h3 className="font-headline text-label-lg text-deep-navy font-semibold">
                        Activity History
                      </h3>
                      <ul id="coord-activity" className="flex flex-col gap-2 text-body-sm">
                        {(activeReport.statusHistory ?? []).map((entry) => (
                          <li
                            key={entry.id}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-background border border-border"
                          >
                            <span className="text-primary-text">
                              Status set to{' '}
                              <strong className="text-deep-navy">{entry.status}</strong> —{' '}
                              {entry.message}
                            </span>
                            <span className="font-mono text-mono-md text-secondary-text tabular-nums shrink-0">
                              {formatTimeOnly(entry.createdAt)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Coordinator Permanent Delete */}
                    <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-label-md text-deep-navy font-semibold">
                          Remove Report
                        </span>
                        <span className="text-body-sm text-secondary-text">
                          Permanently delete this report and any uploaded evidence files.
                        </span>
                      </div>
                      <button
                        id="coord-delete-report-btn"
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setShowDeleteDialog(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-danger/40 bg-danger-bg text-on-danger-bg text-label-md font-semibold hover:bg-danger hover:text-white transition-colors"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete_forever
                        </span>
                        <span>Delete Report</span>
                      </button>
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {showDeleteDialog && activeReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-deep-navy/50 backdrop-blur-[1px] px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="coord-delete-dialog-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) {
              setShowDeleteDialog(false);
            }
          }}
        >
          <div className="w-full max-w-[440px] bg-surface border border-border rounded-xl p-6 shadow-lg flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-danger-bg text-danger flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  delete_forever
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <h2
                  id="coord-delete-dialog-title"
                  className="font-headline text-title-md text-deep-navy"
                >
                  Delete Report {activeReport.trackingCode}?
                </h2>
                <p className="text-body-sm text-secondary-text">
                  This will permanently remove <strong>{activeReport.title}</strong>, its status
                  history, internal notes, and attached files. This action cannot be undone.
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

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteDialog(false)}
                className="px-4 py-2 rounded-md border border-border-strong bg-surface text-label-md text-deep-navy hover:bg-surface-subtle disabled:opacity-60 transition-colors"
              >
                Cancel
              </button>
              <button
                id="coord-confirm-delete-btn"
                type="button"
                disabled={deleting}
                onClick={handleDeleteReport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-danger text-white text-label-md font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  delete
                </span>
                <span>{deleting ? 'Deleting...' : 'Yes, Delete Permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {previewAttachment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-deep-navy/75 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="coord-image-preview-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPreviewAttachment(null);
            }
          }}
        >
          <div className="w-full max-w-4xl bg-surface border border-border rounded-xl shadow-xl overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-3">
              <h2
                id="coord-image-preview-title"
                className="font-headline text-title-md text-deep-navy truncate"
              >
                {previewAttachment.name}
              </h2>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewAttachment.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-strong bg-surface text-label-md text-deep-navy hover:border-primary hover:bg-light-blue transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    open_in_new
                  </span>
                  <span>Open in New Tab</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(null)}
                  aria-label="Close image preview"
                  className="w-8 h-8 rounded-full text-secondary-text hover:text-deep-navy hover:bg-surface-subtle flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            </div>
            <div className="bg-background p-4 flex items-center justify-center max-h-[78vh] overflow-auto">
              <img
                src={previewAttachment.url}
                alt={previewAttachment.name}
                className="max-w-full max-h-[72vh] object-contain rounded-lg shadow-sm"
              />
            </div>
          </div>
        </div>
      )}

      {coordinatorCode && <NotificationSettingsModal />}
    </div>
  );
}
