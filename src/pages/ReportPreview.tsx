import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ReporterHeader } from '../components/ReporterHeader';
import { useNotifications } from '../context/NotificationContext';
import { useReportDraft } from '../context/ReportContext';
import { createIncidentApi } from '../lib/api';
import { formatShortDateTime } from '../lib/voiceAndGeo';

import type { UrgencyLevel } from '../../shared/schemas';

type FieldKey = 'title' | 'category' | 'summary';

function urgencyToSeverityLabel(urgency?: UrgencyLevel): string {
  switch (urgency) {
    case 'Low':
      return 'Low — Routine Follow-up';
    case 'High':
      return 'High — Immediate Safety Risk';
    case 'Critical':
      return 'Critical — Urgent Attention';
    case 'Medium':
    default:
      return 'Medium — Standard Review';
  }
}

function severityLabelToUrgency(label: string, fallback: UrgencyLevel): UrgencyLevel {
  const lower = label.toLowerCase();
  if (lower.startsWith('critical')) return 'Critical';
  if (lower.startsWith('high')) return 'High';
  if (lower.startsWith('low')) return 'Low';
  if (lower.startsWith('medium')) return 'Medium';
  return fallback;
}

export function ReportPreview() {
  const navigate = useNavigate();
  const { notify } = useNotifications();
  const {
    draft,
    setLocation: setDraftLocation,
    setAdditionalDetails,
    resetDraft,
    rememberSubmittedCode,
    removeAttachment,
  } = useReportDraft();

  const hasAiOutput = Boolean(draft.structuredReport || draft.analysis);
  const [editingAll, setEditingAll] = useState(!hasAiOutput);
  const [editingField, setEditingField] = useState<Record<FieldKey, boolean>>({
    title: !hasAiOutput,
    category: !hasAiOutput,
    summary: !hasAiOutput,
  });
  const [verifiedField, setVerifiedField] = useState<Record<FieldKey, boolean>>({
    title: false,
    category: false,
    summary: false,
  });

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
  const locationComponentAnswer = draft.analysis?.components
    .filter((c) => c.type === 'location_confirmation')
    .map((c) => draft.answers[c.id])
    .find((v): v is string => typeof v === 'string' && v.trim().length > 0);

  const datetimeComponentAnswer = draft.analysis?.components
    .filter((c) => c.type === 'datetime')
    .map((c) => draft.answers[c.id])
    .find((v): v is string => typeof v === 'string' && v.trim().length > 0);

  const [location, setLocation] = useState(
    draft.structuredReport?.location?.trim() ||
      draft.location.trim() ||
      locationComponentAnswer?.trim() ||
      (typeof draft.answers.location === 'string' ? draft.answers.location.trim() : '') ||
      '',
  );
  const [occurredAt, setOccurredAt] = useState(
    draft.structuredReport?.occurredAt ||
      datetimeComponentAnswer ||
      String(draft.answers.occurred_at || new Date().toISOString()),
  );
  const [severityLabel, setSeverityLabel] = useState(
    draft.structuredReport?.severityLabel || urgencyToSeverityLabel(draft.analysis?.urgency),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!draft.description && !draft.structuredReport && draft.attachments.length === 0) {
      navigate('/report');
    }
  }, [draft.description, draft.structuredReport, draft.attachments.length, navigate]);

  const toggleAllEditing = () => {
    const next = !editingAll;
    setEditingAll(next);
    setEditingField({ title: next, category: next, summary: next });
  };

  const toggleSingleField = (key: FieldKey) => {
    setEditingField((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const verifyField = (key: FieldKey) => {
    setVerifiedField((prev) => ({ ...prev, [key]: true }));
    setEditingField((prev) => ({ ...prev, [key]: false }));
  };

  const handleConfirmSubmit = async () => {
    setError(null);
    if (title.trim().length < 3 || category.trim().length < 2 || summary.trim().length < 3) {
      setError('Please enter a Report Title, Category, and Summary (at least 3 characters each).');
      setEditingAll(true);
      setEditingField({ title: true, category: true, summary: true });
      return;
    }

    setSubmitting(true);
    try {
      const resolvedUrgency = severityLabelToUrgency(
        severityLabel,
        draft.structuredReport?.urgency || draft.analysis?.urgency || 'Medium',
      );
      const created = await createIncidentApi({
        title: title.trim(),
        category: category.trim(),
        originalDescription: draft.description.trim() || summary.trim(),
        aiSummary: summary.trim(),
        location: location.trim(),
        occurredAt: occurredAt.trim(),
        urgency: resolvedUrgency,
        severityLabel: severityLabel.trim(),
        additionalDetails: draft.additionalDetails.trim(),
        answers: draft.answers,
        attachmentIds: draft.attachments.map((a) => a.id),
        aiSource: hasAiOutput ? 'gemini' : 'manual',
      });

      rememberSubmittedCode(created.trackingCode);
      resetDraft();
      notify({
        type: 'SUCCESS',
        title: 'Report Recorded',
        message: `Tracking reference ${created.trackingCode} saved.`,
        dedupKey: `submit:${created.trackingCode}`,
      });
      navigate(`/report/success/${created.trackingCode}`, {
        state: { incident: created },
      });
    } catch (err) {
      const msg = (err as Error).message || 'Failed to submit report.';
      setError(msg);
      notify({
        type: 'WARNING',
        title: 'Submission Failed',
        message: msg,
        dedupKey: `submit_err:${msg}`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const observedFacts =
    draft.structuredReport?.observedFacts || draft.analysis?.observedFromImage || [];

  const renderFieldBadge = (key: FieldKey) => {
    if (verifiedField[key]) {
      return (
        <span className="ai-tag inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-success-bg border border-success/35 text-on-success-bg text-label-sm font-semibold">
          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
            check_circle
          </span>
          <span>Verified</span>
        </span>
      );
    }
    return (
      <span className="ai-tag inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-light-blue border border-primary/30 text-on-light-blue text-label-sm font-semibold">
        <span className="material-symbols-outlined text-[13px] text-primary" aria-hidden="true">
          auto_awesome
        </span>
        <span>{hasAiOutput ? 'AI Generated' : 'Manual'}</span>
      </span>
    );
  };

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
                ? 'Verify or adjust any AI-generated details below before submitting.'
                : 'AI analysis was not used. Review and complete the report fields manually before submitting.'}
            </p>
          </div>
          <button
            id="toggle-edit-btn"
            type="button"
            onClick={toggleAllEditing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-deep-navy text-on-deep-navy text-label-lg font-semibold shadow-sm hover:bg-primary transition-colors self-start"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {editingAll ? 'check' : 'edit_note'}
            </span>
            <span>{editingAll ? 'Done Editing' : 'Edit All Fields'}</span>
          </button>
        </div>

        {/* Provenance Legend */}
        <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-xl bg-surface border border-border">
          <span className="text-label-md text-secondary-text font-medium">Field source:</span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-light-blue border border-primary/30 text-on-light-blue text-label-sm font-semibold">
            <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
              auto_awesome
            </span>
            {hasAiOutput ? 'AI Generated' : 'Manual Entry'}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-subtle border border-border text-on-surface-subtle text-label-sm font-semibold">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              person
            </span>
            Supplied by You
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-success-bg border border-success/35 text-on-success-bg text-label-sm font-semibold">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              check_circle
            </span>
            Verified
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
            <div
              className={`ai-field-card flex flex-col gap-2.5 p-4 rounded-xl bg-background border transition-colors ${
                verifiedField.title ? 'border-success/40' : 'border-primary/25'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label htmlFor="field-title" className="text-label-md text-deep-navy font-semibold">
                    Report Title
                  </label>
                  {renderFieldBadge('title')}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleSingleField('title')}
                    className="inline-edit-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface border border-border-strong text-label-sm font-semibold text-deep-navy hover:border-primary hover:bg-light-blue transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      {editingField.title ? 'check' : 'edit'}
                    </span>
                    <span>{editingField.title ? 'Done' : 'Edit'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => verifyField('title')}
                    className="verify-field-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface border border-border-strong text-label-sm font-semibold text-deep-navy hover:border-success hover:bg-success-bg hover:text-on-success-bg transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      check
                    </span>
                    <span>{verifiedField.title ? 'Verified' : 'Verify'}</span>
                  </button>
                </div>
              </div>
              <input
                id="field-title"
                type="text"
                readOnly={!editingField.title}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter a clear report title..."
                className={`editable-field w-full px-3.5 py-2.5 rounded-lg bg-surface border text-body-md sm:text-title-md text-deep-navy font-semibold focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  editingField.title ? 'border-primary ring-2 ring-primary/15' : 'border-border'
                }`}
              />
            </div>

            <div
              className={`ai-field-card flex flex-col gap-2.5 p-4 rounded-xl bg-background border transition-colors ${
                verifiedField.category ? 'border-success/40' : 'border-primary/25'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label htmlFor="field-category" className="text-label-md text-deep-navy font-semibold">
                    Category
                  </label>
                  {renderFieldBadge('category')}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleSingleField('category')}
                    className="inline-edit-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface border border-border-strong text-label-sm font-semibold text-deep-navy hover:border-primary hover:bg-light-blue transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      {editingField.category ? 'check' : 'edit'}
                    </span>
                    <span>{editingField.category ? 'Done' : 'Edit'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => verifyField('category')}
                    className="verify-field-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface border border-border-strong text-label-sm font-semibold text-deep-navy hover:border-success hover:bg-success-bg hover:text-on-success-bg transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      check
                    </span>
                    <span>{verifiedField.category ? 'Verified' : 'Verify'}</span>
                  </button>
                </div>
              </div>
              <input
                id="field-category"
                type="text"
                readOnly={!editingField.category}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g., Infrastructure, Health, Technical..."
                className={`editable-field w-full px-3.5 py-2.5 rounded-lg bg-surface border text-body-md sm:text-title-md text-deep-navy font-semibold focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  editingField.category ? 'border-primary ring-2 ring-primary/15' : 'border-border'
                }`}
              />
            </div>
          </div>

          {/* Original Description vs AI Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pb-5 border-b border-border">
            <div className="flex flex-col gap-2.5 p-4 rounded-xl bg-background border border-border">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label-md text-deep-navy font-semibold">
                  Your Original Description
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-subtle border border-border text-on-surface-subtle text-label-sm font-semibold">
                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                    person
                  </span>
                  <span>Supplied by You</span>
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-surface border border-border text-body-md text-primary-text flex-1">
                &ldquo;{draft.description}&rdquo;
              </div>
            </div>

            <div
              className={`ai-field-card flex flex-col gap-2.5 p-4 rounded-xl bg-background border transition-colors ${
                verifiedField.summary ? 'border-success/40' : 'border-primary/25'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label htmlFor="field-summary" className="text-label-md text-deep-navy font-semibold">
                    {hasAiOutput ? 'AI-Generated Summary' : 'Report Summary'}
                  </label>
                  {renderFieldBadge('summary')}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleSingleField('summary')}
                    className="inline-edit-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface border border-border-strong text-label-sm font-semibold text-deep-navy hover:border-primary hover:bg-light-blue transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      {editingField.summary ? 'check' : 'edit'}
                    </span>
                    <span>{editingField.summary ? 'Done' : 'Edit'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => verifyField('summary')}
                    className="verify-field-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface border border-border-strong text-label-sm font-semibold text-deep-navy hover:border-success hover:bg-success-bg hover:text-on-success-bg transition-colors"
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      check
                    </span>
                    <span>{verifiedField.summary ? 'Verified' : 'Verify'}</span>
                  </button>
                </div>
              </div>
              <textarea
                id="field-summary"
                rows={4}
                readOnly={!editingField.summary}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className={`editable-field w-full p-3.5 rounded-lg bg-surface border text-body-md text-primary-text focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary resize-none ${
                  editingField.summary ? 'border-primary ring-2 ring-primary/15' : 'border-border'
                }`}
              />
            </div>
          </div>

          {observedFacts.length > 0 && (
            <div className="pb-5 border-b border-border flex flex-col gap-2">
              <span className="text-label-md text-secondary-text font-medium">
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
                <span className="text-label-md text-secondary-text font-medium">Location</span>
                <span className="px-2 py-0.5 rounded-md bg-success-bg border border-success/35 text-on-success-bg text-label-sm font-semibold">
                  Verified
                </span>
              </div>
              {editingAll ? (
                <input
                  type="text"
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    setDraftLocation(e.target.value);
                  }}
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
                <span className="text-label-md text-secondary-text font-medium">Date &amp; Time</span>
                <span className="px-2 py-0.5 rounded-md bg-surface-subtle border border-border text-on-surface-subtle text-label-sm font-semibold">
                  Supplied by You
                </span>
              </div>
              {editingAll ? (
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
                <span className="text-label-md text-secondary-text font-medium">
                  Confirmed Severity
                </span>
                <span className="px-2 py-0.5 rounded-md bg-success-bg border border-success/35 text-on-success-bg text-label-sm font-semibold">
                  Verified
                </span>
              </div>
              {editingAll ? (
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
                <span className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full bg-danger-bg text-on-danger-bg text-label-md font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-danger" aria-hidden="true" />
                  {severityLabel}
                </span>
              )}
            </div>
          </div>

          {/* Supporting Attachments & Additional Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <div className="flex flex-col gap-2">
              <span className="text-label-md text-secondary-text font-medium">
                Supporting Attachments
              </span>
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
                        <span className="text-label-lg text-deep-navy font-semibold">
                          {att.originalName}
                        </span>
                        <span className="text-body-sm text-secondary-text">
                          {(att.sizeBytes / 1024).toFixed(0)} KB
                        </span>
                      </div>
                      {editingAll && (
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
              <label htmlFor="additional-notes" className="text-label-md text-secondary-text font-medium">
                Additional Details
              </label>
              <textarea
                id="additional-notes"
                rows={2}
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
