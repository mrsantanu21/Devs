import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ReporterHeader } from '../components/ReporterHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useReportDraft } from '../context/ReportContext';
import { getIncidentApi } from '../lib/api';
import { formatShortDateTime } from '../lib/voiceAndGeo';
import type { IncidentRecord } from '../../shared/schemas';

export function SubmissionSuccess() {
  const { code } = useParams<{ code: string }>();
  const location = useLocation();
  const stateIncident = (location.state as { incident?: IncidentRecord } | null)?.incident ?? null;
  const { draft, resetDraft } = useReportDraft();
  const initialIncident =
    stateIncident && (!code || stateIncident.trackingCode === code)
      ? stateIncident
      : draft.submittedIncident && (!code || draft.submittedIncident.trackingCode === code)
        ? draft.submittedIncident
        : null;
  const [incident, setIncident] = useState<IncidentRecord | null>(initialIncident);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(!incident && Boolean(code));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!incident && code) {
      setLoading(true);
      getIncidentApi(code)
        .then((data) => setIncident(data))
        .catch((err) => setError((err as Error).message))
        .finally(() => setLoading(false));
    }
  }, [code, incident]);

  const handleCopy = () => {
    const refCode = incident?.trackingCode || code || '';
    if (refCode && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(refCode).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <ReporterHeader activeTab="none" showCoordinatorLink={false} />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12">
        {loading ? (
          <div className="w-full max-w-[640px] bg-surface border border-border rounded-xl p-8 text-center text-secondary-text">
            Loading submission confirmation...
          </div>
        ) : error || !incident ? (
          <div className="w-full max-w-[640px] bg-surface border border-border rounded-xl p-8 flex flex-col items-center gap-4 text-center">
            <p className="text-body-md text-danger">{error || 'Report confirmation not found.'}</p>
            <Link
              to="/report"
              className="px-5 py-2.5 rounded-md bg-primary text-on-primary text-label-lg"
            >
              Start a New Report
            </Link>
          </div>
        ) : (
          <div className="w-full max-w-[640px] bg-surface border border-border rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-6">
            {/* Success Header */}
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-14 h-14 rounded-full bg-success-bg flex items-center justify-center text-on-success-bg">
                <span className="material-symbols-outlined text-[32px]" aria-hidden="true">
                  check_circle
                </span>
              </div>
              <h1 className="font-headline text-headline-lg text-deep-navy text-balance">
                Your Report Has Been Recorded.
              </h1>
              <p className="text-body-md text-secondary-text max-w-md text-pretty">
                Save your tracking reference below to check review progress or add follow-up information
                anytime.
              </p>
            </div>

            {/* Tracking Reference Box */}
            <div className="bg-background border border-border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-label-md text-secondary-text">Unique Tracking Reference</span>
                <span
                  id="ref-code"
                  className="font-mono text-headline-md text-deep-navy tracking-tight tabular-nums"
                >
                  {incident.trackingCode}
                </span>
              </div>
              <button
                id="copy-ref-btn"
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-surface border border-border-strong text-label-lg text-deep-navy hover:bg-light-blue hover:border-primary transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {copied ? 'check' : 'content_copy'}
                </span>
                <span>{copied ? 'Copied!' : 'Copy Reference'}</span>
              </button>
            </div>

            {/* Summary Details */}
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-border">
              <div className="flex flex-col gap-1">
                <dt className="text-label-md text-secondary-text">Report Title</dt>
                <dd className="text-title-md text-deep-navy font-semibold">{incident.title}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-label-md text-secondary-text">Category</dt>
                <dd className="text-body-md text-primary-text">{incident.category}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-label-md text-secondary-text">Submission Date</dt>
                <dd className="font-mono text-mono-md text-deep-navy tabular-nums">
                  {formatShortDateTime(incident.createdAt)}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-label-md text-secondary-text">Current Status</dt>
                <dd>
                  <StatusBadge status={incident.status} />
                </dd>
              </div>
            </dl>

            {/* Disclaimer */}
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-light-blue text-on-light-blue text-body-sm">
              <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5" aria-hidden="true">
                info
              </span>
              <span>
                This submission is recorded in Record&apos;s review queue. External authorities or
                emergency services are not automatically notified.
              </span>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to={`/track/${incident.trackingCode}`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary shadow-sm hover:bg-deep-navy transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    timeline
                  </span>
                  <span className="text-label-lg">Track Progress</span>
                </Link>
                <Link
                  to={`/track/${incident.trackingCode}`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-surface border border-border-strong text-label-lg text-deep-navy hover:bg-surface-subtle transition-colors"
                >
                  <span>View Report</span>
                </Link>
              </div>
              <Link
                to="/"
                onClick={() => resetDraft()}
                className="text-label-lg text-secondary-text hover:text-deep-navy"
              >
                Return to Home
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
