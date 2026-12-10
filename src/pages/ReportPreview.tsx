import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ReporterHeader } from '../components/ReporterHeader';
import { useReportDraft } from '../context/ReportContext';
import { createIncidentApi } from '../lib/api';
import { formatShortDateTime } from '../lib/voiceAndGeo';

export function ReportPreview() {
  const navigate = useNavigate();
  const {
    draft,
    setAdditionalDetails,
    setSubmittedIncident,
    rememberSubmittedCode,
    removeAttachment,
  } = useReportDraft();

  const hasAiOutput = Boolean(draft.structuredReport || draft.analysis);
  const [editing, setEditing] = useState(!hasAiOutput);
  const [title, setTitle] = useState(
    draft.structuredReport?.title || draft.analysis?.suggestedTitle || '',
  );
  const [category, setCategory] = useState(
    draft.structuredReport?.category || draft.analysis?.category || '',
  );
  const [summary, setSummary] = useState(
    draft.structuredReport?.summary ||
      draft.analysis?.suggestedSummary ||
      draft.description ||
      '',
  );
  const [location, setLocation] = useState(
    draft.structuredReport?.location ||
      draft.location ||
      String(draft.answers.location || ''),
  );
  const [occurredAt, setOccurredAt] = useState(
    draft.structuredReport?.occurredAt ||
      String(draft.answers.occurred_at || new Date().toISOString()),
  );
  const [severityLabel, setSeverityLabel] = useState(
    draft.structuredReport?.severityLabel || 'Medium — Standard Review',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!draft.description && !draft.structuredReport && draft.attachments.length === 0) {
      navigate('/report');
    }
  }, [draft.description, draft.structuredReport, draft.attachments.length, navigate]);

  const handleConfirmSubmit = async () => {
    setError(null);
    if (title.trim().length < 3 || category.trim().length < 2 || summary.trim().length < 3) {
      setError('Please enter a Report Title, Category, and Summary (at least 3 characters each).');
      setEditing(true);
      return;
    }

    setSubmitting(true);
    try {
      const created = await createIncidentApi({
        title: title.trim(),
        category: category.trim(),
        originalDescription: draft.description.trim() || summary.trim(),
        aiSummary: summary.trim(),
        location: location.trim(),
        occurredAt: occurredAt.trim(),
        urgency: draft.structuredReport?.urgency || draft.analysis?.urgency || 'Medium',
        severityLabel: severityLabel.trim(),
        additionalDetails: draft.additionalDetails.trim(),
        answers: draft.answers,
        attachmentIds: draft.attachments.map((a) => a.id),
        aiSource: hasAiOutput ? 'gemini' : 'manual',
      });

      setSubmittedIncident(created);
      rememberSubmittedCode(created.trackingCode);
      navigate(`/report/success/${created.trackingCode}`);
    } catch (err) {
      setError((err as Error).message || 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  const editableClass = editing
    ? 'border-primary bg-surface'
    : 'border-transparent bg-background';

  const observedFacts =
    draft.structuredReport?.observedFacts || draft.analysis?.observedFromImage || [];

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <ReporterHeader activeTab="report" showCoordinatorLink={false} />

      <main className="flex-1 max-w-[920px] w-full mx-auto px-4 sm:px-6 py-8 md:py-10 flex flex-col gap-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg text-deep-navy">
              {hasAiOutput ? 'Your Report Is Ready' : 'Complete Your Report'}
            </h1>
            <p className="text-body-md text-secondary-text">
              {hasAiOutput
                ? 'Review and edit any AI-suggested details before confirming submission.'
                : 'AI analysis was not used. Review and complete the report fields manually before submitting.'}
            </p>
          </div>
          <button
            id="toggle-edit-btn"
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-surface border border-border-strong text-label-lg text-deep-navy hover:bg-surface-subtle transition-colors self-start"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {editing ? 'check' : 'edit'}
            </span>
            <span>{editing ? 'Save Edits' : 'Edit Details'}</span>
          </button>
        </div>

        {/* Provenance Legend */}
        <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-lg bg-surface border border-border">
          <span className="text-label-md text-secondary-text">Field provenance:</span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-blue text-on-light-blue text-label-md">
            <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
              auto_awesome
            </span>
            {hasAiOutput ? 'AI Suggested (Editable)' : 'Manual Entry'}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-subtle text-on-surface-subtle text-label-md">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              person
            </span>
            Supplied by You
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success-bg text-on-success-bg text-label-md">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              check_circle
            </span>
            Confirmed by You
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-lg bg-danger-bg border border-danger/30 text-on-danger-bg text-body-md"
          >
            {error}
          </div>
        )}

        {/* Structured Report Preview Card */}
        <section className="bg-surface border border-border rounded-xl p-6 shadow-sm flex flex-col gap-6">
          {/* Title & Category */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pb-5 border-b border-border">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-md text-secondary-text">Report Title</span>
                <span className="px-2 py-0.5 rounded-full bg-light-blue text-on-light-blue text-label-md">
                  {hasAiOutput ? 'AI Suggested' : 'Manual'}
                </span>
              </div>
              <input
                id="field-title"
                type="text"
                readOnly={!editing}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter a clear report title..."
                className={`editable-field w-full px-3 py-2 rounded-md border text-title-md text-deep-navy font-semibold focus:border-primary focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${editableClass}`}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-md text-secondary-text">Category</span>
                <span className="px-2 py-0.5 rounded-full bg-light-blue text-on-light-blue text-label-md">
                  {hasAiOutput ? 'AI Suggested' : 'Manual'}
                </span>
              </div>
              <input
                id="field-category"
                type="text"
                readOnly={!editing}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g., Infrastructure, Health, Technical..."
                className={`editable-field w-full px-3 py-2 rounded-md border text-title-md text-deep-navy font-semibold focus:border-primary focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${editableClass}`}
              />
            </div>
          </div>

          {/* Original Description vs Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pb-5 border-b border-border">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-md text-secondary-text">Your Original Description</span>
                <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-on-surface-subtle text-label-md">
                  Supplied by You
                </span>
              </div>
              <div className="p-3.5 rounded-md bg-background border border-border text-body-md text-primary-text">
                &ldquo;{draft.description}&rdquo;
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-md text-secondary-text">
                  {hasAiOutput ? 'AI-Generated Summary' : 'Report Summary'}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-light-blue text-on-light-blue text-label-md">
                  {hasAiOutput ? 'AI Suggested' : 'Manual'}
                </span>
              </div>
              <textarea
                id="field-summary"
                rows={3}
                readOnly={!editing}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className={`editable-field w-full p-3.5 rounded-md border text-body-md text-primary-text focus:border-primary focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary resize-none ${
                  editing ? 'border-primary bg-surface' : 'border-border bg-background'
                }`}
              />
            </div>
          </div>

          {observedFacts.length > 0 && (
            <div className="pb-5 border-b border-border flex flex-col gap-2">
              <span className="text-label-md text-secondary-text">
                Observed Details from Attached Photo(s)
              </span>
              <ul className="list-disc pl-5 text-body-sm text-primary-text space-y-1">
                {observedFacts.map((fact, idx) => (
                  <li key={idx}>{fact}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pb-5 border-b border-border">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-md text-secondary-text">Location</span>
                <span className="px-2 py-0.5 rounded-full bg-success-bg text-on-success-bg text-label-md">
                  Confirmed
                </span>
              </div>
              {editing ? (
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Optional location"
                  className="px-2.5 py-1.5 rounded-md bg-surface border border-primary text-body-md text-deep-navy focus:outline-none"
                />
              ) : (
                <span className="text-body-md text-deep-navy font-medium">
                  {location || 'Not specified (Optional)'}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-md text-secondary-text">Date &amp; Time</span>
                <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-on-surface-subtle text-label-md">
                  Supplied by You
                </span>
              </div>
              {editing ? (
                <input
                  type="text"
                  value={occurredAt}
                  onChange={(e) => setOccurredAt(e.target.value)}
                  className="px-2.5 py-1.5 rounded-md bg-surface border border-primary font-mono text-mono-md text-deep-navy focus:outline-none"
                />
              ) : (
                <span className="font-mono text-mono-md text-deep-navy tabular-nums">
                  {formatShortDateTime(occurredAt)}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-md text-secondary-text">Confirmed Severity</span>
                <span className="px-2 py-0.5 rounded-full bg-success-bg text-on-success-bg text-label-md">
                  Confirmed
                </span>
              </div>
              {editing ? (
                <select
                  value={severityLabel}
                  onChange={(e) => setSeverityLabel(e.target.value)}
                  className="px-2.5 py-1.5 rounded-md bg-surface border border-primary text-body-sm text-deep-navy focus:outline-none"
                >
                  <option value="Low — Routine Follow-up">Low — Routine Follow-up</option>
                  <option value="Medium — Standard Review">Medium — Standard Review</option>
                  <option value="High — Immediate Safety Risk">High — Immediate Safety Risk</option>
                  <option value="Critical — Urgent Attention">Critical — Urgent Attention</option>
                </select>
              ) : (
                <span className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full bg-danger-bg text-on-danger-bg text-label-md">
                  <span className="w-1.5 h-1.5 rounded-full bg-danger" aria-hidden="true" />
                  {severityLabel}
                </span>
              )}
            </div>
          </div>

          {/* Supporting Attachments & Additional Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <div className="flex flex-col gap-2">
              <span className="text-label-md text-secondary-text">Supporting Attachments</span>
              {draft.attachments.length === 0 ? (
                <div className="p-3.5 rounded-lg bg-background border border-border text-body-sm text-secondary-text">
                  No files attached (Optional)
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {draft.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center gap-3 p-3 rounded-lg bg-background border border-border"
                    >
                      {att.isImage ? (
                        <img
                          src={att.url}
                          alt={att.originalName}
                          className="w-20 h-16 object-cover rounded-md shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-md bg-light-blue text-primary flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                            description
                          </span>
                        </div>
                      )}
                      <div className="flex-1 flex flex-col">
                        <span className="text-label-lg text-deep-navy">{att.originalName}</span>
                        <span className="text-body-sm text-secondary-text">
                          {(att.sizeBytes / 1024).toFixed(0)} KB
                        </span>
                      </div>
                      {editing && (
                        <button
                          type="button"
                          onClick={() => removeAttachment(att.id)}
                          className="text-label-md text-danger hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-label-md text-secondary-text">Additional Details</span>
              <textarea
                id="additional-notes"
                rows={3}
                value={draft.additionalDetails}
                onChange={(e) => setAdditionalDetails(e.target.value)}
                placeholder="Optional: add landmarks or extra context..."
                className="w-full px-3.5 py-2.5 rounded-md bg-background border border-border text-body-md text-primary-text placeholder:text-muted-text focus:border-primary focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary resize-none"
              />
            </div>
          </div>
        </section>

        {/* Bottom Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <Link
            to={hasAiOutput ? '/report/conversation' : '/report'}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-surface border border-border-strong text-label-lg text-primary-text hover:bg-surface-subtle transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add_comment
            </span>
            <span>{hasAiOutput ? 'Add Information' : 'Edit Description'}</span>
          </Link>

          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirmSubmit}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-primary text-on-primary shadow-sm hover:bg-deep-navy disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check_circle
            </span>
            <span className="text-label-lg">
              {submitting ? 'Submitting...' : 'Confirm & Submit'}
            </span>
          </button>
        </div>
      </main>
    </div>
  );
}
