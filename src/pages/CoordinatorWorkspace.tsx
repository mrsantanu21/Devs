import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import {
  addInternalNoteApi,
  listIncidentsApi,
  updateIncidentStatusApi,
  verifyCoordinatorCodeApi,
} from '../lib/api';
import { formatRelativeTime, formatTimeOnly } from '../lib/voiceAndGeo';
import type { IncidentRecord, IncidentStatus } from '../../shared/schemas';

const QUEUE_TABS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'Overview' },
  { key: 'Submitted', label: 'New Submissions' },
  { key: 'Under Review', label: 'Under Review' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'Resolved', label: 'Resolved' },
  { key: 'Closed', label: 'Closed' },
];

const STATUS_OPTIONS: IncidentStatus[] = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
  'Closed',
];

const COORD_STORAGE_KEY = 'record_coordinator_code_v1';

export function CoordinatorWorkspace() {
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
  const [selectedStatus, setSelectedStatus] = useState<IncidentStatus>('Under Review');
  const [internalNote, setInternalNote] = useState('');
  const [loading, setLoading] = useState(Boolean(coordinatorCode));
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchReports = async (code: string) => {
    setLoading(true);
    setError(null);
    try {
      const list = await listIncidentsApi({ coordinatorCode: code });
      setReports(list);
      if (list.length > 0 && (!activeId || !list.some((r) => r.id === activeId))) {
        setActiveId(list[0].id);
        setSelectedStatus(list[0].status);
      }
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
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
    setSelectedStatus(r.status);
    setFeedback(null);
    setError(null);
  };

  const handleUpdateStatus = async () => {
    if (!activeReport || !coordinatorCode) return;
    setError(null);
    setFeedback(null);
    setSavingStatus(true);
    try {
      const updated = await updateIncidentStatusApi(
        activeReport.id,
        selectedStatus,
        coordinatorCode,
      );
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setFeedback(`Status updated to "${updated.status}" and saved to database.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingStatus(false);
    }
  };

  const handleSaveInternalNote = async () => {
    if (!activeReport || !coordinatorCode) return;
    if (!internalNote.trim()) {
      setError('Please enter an internal note before saving.');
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
      setFeedback('Internal coordinator note saved (hidden from reporter).');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      {/* Coordinator Header */}
      <header className="bg-deep-navy text-on-deep-navy border-b border-border sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2.5">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <rect width="28" height="28" rx="8" fill="#356AE6" />
                <circle cx="14" cy="14" r="6.5" stroke="#FFFFFF" strokeWidth="2" />
                <circle cx="14" cy="14" r="2.75" fill="#FFFFFF" />
              </svg>
              <span className="font-headline text-title-lg text-on-deep-navy tracking-tight">
                Record
              </span>
            </Link>
            <span className="px-2.5 py-0.5 rounded-full bg-light-blue text-on-light-blue text-label-md">
              Coordinator Workspace
            </span>
          </div>

          <div className="flex items-center gap-3">
            {coordinatorCode && (
              <button
                type="button"
                onClick={handleSignOut}
                className="px-3 py-1.5 rounded-md border border-white/20 text-label-md text-on-deep-navy hover:bg-white/10 transition-colors"
              >
                Lock
              </button>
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
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Enter coordinator access code..."
                className="w-full px-3.5 py-2.5 rounded-md bg-background border border-border-strong font-mono text-mono-md text-deep-navy focus:border-primary focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <span className="text-body-sm text-secondary-text">
                Configured on server via <code className="font-mono">COORDINATOR_ACCESS_CODE</code>{' '}
                (local default: <code className="font-mono">RECORD-COORD-2026</code>).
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
          {/* Queue Tabs & Search */}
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
          ) : reports.length === 0 ? (
            <div className="bg-surface border border-border rounded-xl p-8 text-center text-body-md text-secondary-text">
              No submitted reports in the database yet.
            </div>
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

              {/* Right: Report Review & Status Management */}
              {activeReport && (
                <section
                  aria-label="Report details and review"
                  className="lg:col-span-8 bg-surface border border-border rounded-xl p-6 shadow-sm flex flex-col gap-6"
                >
                  {/* Header & Status Update Control */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-border">
                    <div>
                      <div className="flex items-center gap-2.5 mb-1">
                        <span id="coord-id" className="font-mono text-mono-md text-primary">
                          {activeReport.trackingCode}
                        </span>
                        <span
                          id="coord-cat"
                          className="px-2.5 py-0.5 rounded-full bg-light-blue text-on-light-blue text-label-md"
                        >
                          {activeReport.category}
                        </span>
                      </div>
                      <h1 id="coord-title" className="font-headline text-headline-md text-deep-navy">
                        {activeReport.title}
                      </h1>
                      <p id="coord-loc" className="text-body-sm text-secondary-text mt-1">
                        Location: {activeReport.location || 'Not specified'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        id="status-select"
                        aria-label="Update Report Status"
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value as IncidentStatus)}
                        className="px-3 py-2 rounded-md bg-background border border-border-strong text-label-lg text-deep-navy focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <button
                        id="update-status-btn"
                        type="button"
                        disabled={savingStatus}
                        onClick={handleUpdateStatus}
                        className="px-4 py-2 rounded-md bg-primary text-on-primary text-label-lg hover:bg-deep-navy disabled:opacity-60 transition-colors"
                      >
                        {savingStatus ? 'Saving...' : 'Update'}
                      </button>
                    </div>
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

                  {/* Summary & Evidence */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pb-5 border-b border-border">
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="material-symbols-outlined text-[16px] text-primary"
                          aria-hidden="true"
                        >
                          auto_awesome
                        </span>
                        <span className="text-label-md text-deep-navy font-semibold">
                          Structured Summary (Visible to Reporter)
                        </span>
                      </div>
                      <p
                        id="coord-summary"
                        className="p-3.5 rounded-lg bg-background border border-border text-body-md text-primary-text"
                      >
                        {activeReport.aiSummary}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="text-label-md text-deep-navy font-semibold">
                        User-Provided Evidence
                      </span>
                      {activeReport.attachments.length === 0 ? (
                        <div className="p-3.5 rounded-lg bg-background border border-border text-body-sm text-secondary-text">
                          No photo or file attached by reporter
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {activeReport.attachments.map((att) => (
                            <div
                              key={att.id}
                              className="flex items-center gap-3 p-3 rounded-lg bg-background border border-border"
                            >
                              {att.isImage ? (
                                <img
                                  src={`${att.url.split('?')[0]}?coordinatorCode=${encodeURIComponent(coordinatorCode)}`}
                                  alt={att.originalName}
                                  className="w-24 h-16 object-cover rounded-md shrink-0"
                                />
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
                              <div className="flex flex-col">
                                <span className="text-label-lg text-deep-navy">
                                  {att.originalName}
                                </span>
                                <span className="text-body-sm text-secondary-text">
                                  Attached by reporter
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Internal Coordinator Notes */}
                  <div className="p-4 rounded-lg bg-warning-bg/50 border border-warning/30 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="material-symbols-outlined text-[18px] text-on-warning-bg"
                          aria-hidden="true"
                        >
                          lock
                        </span>
                        <span className="text-label-lg text-on-warning-bg font-semibold">
                          Internal Coordinator Notes
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-warning-bg text-on-warning-bg text-label-md">
                        Internal Only — Hidden from Reporter
                      </span>
                    </div>

                    {(activeReport.internalNotes ?? []).length > 0 && (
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
                      placeholder="Add internal coordination note (never visible on public tracking)..."
                      aria-label="Internal coordinator notes"
                      className="w-full px-3 py-2 rounded-md bg-surface border border-border text-body-md text-primary-text focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary resize-none"
                    />
                    <div className="flex justify-end">
                      <button
                        id="save-note-btn"
                        type="button"
                        disabled={savingNote}
                        onClick={handleSaveInternalNote}
                        className="px-3.5 py-1.5 rounded-md bg-surface border border-border-strong text-label-md text-deep-navy hover:bg-surface-subtle transition-colors"
                      >
                        {savingNote ? 'Saving...' : 'Save Internal Note'}
                      </button>
                    </div>
                  </div>

                  {/* Activity Timeline */}
                  <div className="flex flex-col gap-3">
                    <h2 className="font-headline text-title-md text-deep-navy">Activity History</h2>
                    <ul id="coord-activity" className="flex flex-col gap-2 text-body-sm">
                      {(activeReport.statusHistory ?? []).map((entry) => (
                        <li
                          key={entry.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md bg-background border border-border"
                        >
                          <span className="text-primary-text">
                            Status set to <strong className="text-deep-navy">{entry.status}</strong> —{' '}
                            {entry.message}
                          </span>
                          <span className="font-mono text-mono-md text-secondary-text tabular-nums shrink-0">
                            {formatTimeOnly(entry.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              )}
            </div>
          )}
        </main>
      )}
    </div>
  );
}
