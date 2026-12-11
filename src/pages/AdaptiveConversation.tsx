import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AdaptiveComponentRenderer } from '../components/AdaptiveRegistry';
import { ReporterHeader } from '../components/ReporterHeader';
import { useReportDraft } from '../context/ReportContext';
import { ApiError, analyzeProblemApi, structureReportApi } from '../lib/api';

const EXAMPLE_SCENARIOS = [
  {
    key: 'road',
    label: 'Road Safety',
    category: 'Road Safety',
    prompt: 'There is a large hole in the road near my house.',
  },
  {
    key: 'health',
    label: 'Health Concern',
    category: 'Health & Environment',
    prompt: 'Several residents near the east block have been feeling dizzy after a strange chemical smell.',
  },
  {
    key: 'accident',
    label: 'Accident',
    category: 'Accident & Safety',
    prompt: 'A delivery van hit a streetlight pole at the intersection.',
  },
  {
    key: 'theft',
    label: 'Theft / Security',
    category: 'Theft / Security',
    prompt: 'My bicycle was taken from the campus rack earlier this afternoon.',
  },
  {
    key: 'infra',
    label: 'Infrastructure',
    category: 'Public Infrastructure',
    prompt: 'There is a water leakage in my area pooling across the sidewalk.',
  },
  {
    key: 'tech',
    label: 'Technical Issue',
    category: 'Technical Issue',
    prompt: 'The campus portal keeps timing out when I try to submit my semester form.',
  },
  {
    key: 'other',
    label: 'Other (Unlisted)',
    category: 'Other / Unlisted',
    prompt: 'The public library study room acoustics have been disrupted by construction noise every morning.',
  },
];

const CATEGORY_OVERRIDES = [
  'Road Safety',
  'Public Infrastructure',
  'Accident & Safety',
  'Health & Environment',
  'Theft / Security',
  'Technical Issue',
  'Other / Unlisted',
];

export function AdaptiveConversation() {
  const navigate = useNavigate();
  const {
    draft,
    setDescription,
    setAnalysis,
    setAnswer,
    clearAnswers,
    addAttachment,
    removeAttachment,
    setStructuredReport,
  } = useReportDraft();

  const [activeScenario, setActiveScenario] = useState<string>('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [structuring, setStructuring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canManualFallback, setCanManualFallback] = useState(false);

  useEffect(() => {
    if (!draft.analysis && draft.description.trim()) {
      setLoadingAnalysis(true);
      analyzeProblemApi({
        description: draft.description.trim(),
        location: draft.location || undefined,
        attachmentIds: draft.attachments.map((a) => a.id),
      })
        .then((res) => setAnalysis(res))
        .catch((err) => {
          const apiErr = err as ApiError;
          setError(apiErr.message);
          setCanManualFallback(Boolean(apiErr.manualFallbackAvailable || apiErr.status >= 500));
        })
        .finally(() => setLoadingAnalysis(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectScenario = async (scenario: (typeof EXAMPLE_SCENARIOS)[number]) => {
    setError(null);
    setCanManualFallback(false);
    setActiveScenario(scenario.key);
    clearAnswers();
    setDescription(scenario.prompt);
    setLoadingAnalysis(true);
    try {
      const res = await analyzeProblemApi({
        description: scenario.prompt,
      });
      setAnalysis(res);
    } catch (err) {
      const apiErr = err as ApiError;
      setAnalysis(null);
      setError(apiErr.message);
      setCanManualFallback(Boolean(apiErr.manualFallbackAvailable || apiErr.status >= 500));
    } finally {
      setLoadingAnalysis(false);
    }
  };

  const handleCategoryOverride = async (newCategory: string) => {
    setDrawerOpen(false);
    setError(null);
    setCanManualFallback(false);

    const trimmedDesc = draft.description.trim();
    if (trimmedDesc.length < 3) {
      setError('Please enter a problem description before switching category.');
      return;
    }

    setLoadingAnalysis(true);
    try {
      const res = await analyzeProblemApi({
        description: trimmedDesc,
        location: draft.location.trim() || undefined,
        attachmentIds: draft.attachments.map((a) => a.id),
        categoryOverride: newCategory,
      });
      setAnalysis(res);
    } catch (err) {
      const apiErr = err as ApiError;
      setAnalysis(null);
      setError(apiErr.message || 'Unable to regenerate adaptive UI for this category.');
      setCanManualFallback(Boolean(apiErr.manualFallbackAvailable || apiErr.status >= 500));
    } finally {
      setLoadingAnalysis(false);
    }
  };

  const handleProceedToPreview = async () => {
    if (!draft.analysis) return;
    setError(null);
    setCanManualFallback(false);
    setStructuring(true);
    try {
      const structured = await structureReportApi({
        description: draft.description,
        category: draft.analysis.category,
        urgency: draft.analysis.urgency,
        location: draft.location || draft.analysis.detectedLocation || '',
        answers: draft.answers,
        attachmentIds: draft.attachments.map((a) => a.id),
      });
      setStructuredReport(structured);
      navigate('/report/preview');
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message);
      setCanManualFallback(Boolean(apiErr.manualFallbackAvailable || apiErr.status >= 500));
    } finally {
      setStructuring(false);
    }
  };

  const handleManualFallback = () => {
    setStructuredReport(null);
    navigate('/report/preview');
  };

  const analysis = draft.analysis;

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <ReporterHeader activeTab="report" showCoordinatorLink={false} />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        {/* Progress Stepper */}
        <nav
          aria-label="Reporting progress"
          className="bg-surface border border-border rounded-xl p-4 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-label-md text-deep-navy font-semibold">Report Progress</span>
            <span className="text-label-md text-primary font-semibold">
              Step 2 of 4 — Adaptive Details
            </span>
          </div>
          <ol className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <li className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-success-bg text-on-success-bg flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  check
                </span>
              </span>
              <div className="flex flex-col">
                <span className="text-label-md text-deep-navy">1. Describe</span>
                <span className="text-label-sm text-secondary-text">Completed</span>
              </div>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center text-label-sm font-semibold ring-4 ring-light-blue shrink-0">
                2
              </span>
              <div className="flex flex-col">
                <span className="text-label-md text-primary font-semibold">2. Adaptive Details</span>
                <span className="text-label-sm text-secondary-text">In progress</span>
              </div>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-surface-subtle border border-border text-secondary-text flex items-center justify-center text-label-sm font-semibold shrink-0">
                3
              </span>
              <div className="flex flex-col">
                <span className="text-label-md text-secondary-text">3. Review &amp; Edit</span>
                <span className="text-label-sm text-secondary-text">Next</span>
              </div>
            </li>
            <li className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-surface-subtle border border-border text-secondary-text flex items-center justify-center text-label-sm font-semibold shrink-0">
                4
              </span>
              <div className="flex flex-col">
                <span className="text-label-md text-secondary-text">4. Submit &amp; Track</span>
                <span className="text-label-sm text-secondary-text">Final</span>
              </div>
            </li>
          </ol>
        </nav>

        {/* Adaptive Scenario Switcher */}
        <section
          aria-label="Adaptive UI Examples"
          className="bg-surface border border-border rounded-xl p-4 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                tune
              </span>
              <h1 className="font-headline text-title-md text-deep-navy">
                Adaptive UI — Live Gemini Context Analysis
              </h1>
            </div>
            <span className="text-body-sm text-secondary-text">
              Watch how Record renders only relevant components per context
            </span>
          </div>
          <div id="scenario-tabs" className="flex flex-wrap gap-2">
            {EXAMPLE_SCENARIOS.map((sc) => {
              const isActive = activeScenario === sc.key;
              return (
                <button
                  key={sc.key}
                  type="button"
                  disabled={loadingAnalysis}
                  onClick={() => handleSelectScenario(sc)}
                  className={
                    isActive
                      ? 'scenario-btn px-3.5 py-1.5 rounded-full bg-light-blue border border-primary text-on-light-blue text-label-md font-semibold'
                      : 'scenario-btn px-3.5 py-1.5 rounded-full bg-surface border border-border text-secondary-text hover:border-primary text-label-md'
                  }
                >
                  {sc.label}
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-danger-bg border border-danger/30 text-on-danger-bg text-body-md flex flex-col gap-3"
          >
            <p className="font-medium">{error}</p>
            {canManualFallback && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleManualFallback}
                  className="px-4 py-2 rounded-md bg-surface border border-border-strong text-label-md text-deep-navy hover:bg-light-blue hover:border-primary transition-colors"
                >
                  Continue with Manual Reporting
                </button>
                <Link to="/report" className="text-label-md text-deep-navy hover:underline">
                  Return to Description
                </Link>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left/Main: Conversational Thread & Progressive Adaptive Components */}
          <section className="lg:col-span-8 flex flex-col gap-5">
            {/* User Message Bubble */}
            <div className="flex justify-end">
              <div className="bg-deep-navy text-on-deep-navy px-5 py-3.5 rounded-xl rounded-tr-sm max-w-[85%] shadow-sm">
                <span className="block text-label-md text-light-blue mb-1">You</span>
                <p id="user-msg" className="text-body-lg">
                  {draft.description ||
                    'No description entered yet. Select an example above or edit description.'}
                </p>
              </div>
            </div>

            {/* AI Assistant Message with Inline Correction Trigger */}
            {(loadingAnalysis || analysis) && (
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-light-blue flex items-center justify-center shrink-0 mt-0.5">
                  <span
                    className={`material-symbols-outlined text-[20px] text-primary ${
                      loadingAnalysis ? 'animate-spin' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {loadingAnalysis ? 'progress_activity' : 'auto_awesome'}
                  </span>
                </div>
                <div className="flex-1 flex flex-col gap-4">
                  <div className="bg-surface border border-border px-5 py-4 rounded-xl rounded-tl-sm shadow-sm flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-label-md text-primary font-semibold">Record AI</span>
                      {analysis && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            id="ai-category-badge"
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-blue text-on-light-blue text-label-md"
                          >
                            <span
                              className="material-symbols-outlined text-[14px] text-primary"
                              aria-hidden="true"
                            >
                              auto_awesome
                            </span>
                            <span>AI Suggested: {analysis.category}</span>
                          </span>
                          <button
                            id="inline-correct-btn"
                            type="button"
                            aria-expanded={drawerOpen}
                            aria-controls="inline-category-drawer"
                            onClick={() => setDrawerOpen((v) => !v)}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface border border-border-strong text-label-md text-deep-navy hover:border-primary hover:bg-light-blue transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            <span
                              className="material-symbols-outlined text-[14px] text-primary"
                              aria-hidden="true"
                            >
                              edit
                            </span>
                            <span>Switch Category</span>
                          </button>
                        </div>
                      )}
                    </div>
                    <p id="ai-reply" className="text-body-md text-primary-text">
                      {loadingAnalysis
                        ? 'Analyzing your description and attached images with Gemini AI...'
                        : analysis?.assistantReply}
                    </p>

                    {/* Inline Category Correction Drawer */}
                    {drawerOpen && analysis && (
                      <div
                        id="inline-category-drawer"
                        className="pt-3 border-t border-border flex flex-col gap-2"
                      >
                        <span className="text-label-md text-secondary-text">
                          Select the category that fits best:
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {CATEGORY_OVERRIDES.map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => handleCategoryOverride(cat)}
                              className={`override-chip px-3 py-1 rounded-full border text-label-md transition-colors ${
                                analysis.category === cat
                                  ? 'bg-light-blue border-primary text-on-light-blue font-semibold'
                                  : 'bg-surface border-border text-deep-navy hover:border-primary hover:bg-light-blue'
                              }`}
                            >
                              {cat}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {analysis && draft.attachments.some((a) => a.isImage) && (
                      <div className="p-3 rounded-lg bg-background border border-border text-body-sm flex flex-col gap-1.5">
                        <span className="text-label-md text-deep-navy block">
                          {analysis.observedFromImage.length > 0
                            ? 'Observable details from attached photo(s):'
                            : 'Visual evidence inspection:'}
                        </span>
                        {analysis.evidenceSummary && (
                          <p className="text-primary-text">{analysis.evidenceSummary}</p>
                        )}
                        {analysis.observedFromImage.length > 0 ? (
                          <ul className="list-disc pl-5 text-secondary-text space-y-0.5">
                            {analysis.observedFromImage.map((obs, idx) => (
                              <li key={idx}>{obs}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-secondary-text">
                            Gemini inspected the attached photo(s) but could not identify specific
                            visual details. Please confirm or describe what is shown below.
                          </p>
                        )}
                        {analysis.visibleHazards.length > 0 && (
                          <div className="pt-1">
                            <span className="text-label-sm text-danger font-semibold block">
                              Potential visible hazards:
                            </span>
                            <ul className="list-disc pl-5 text-danger space-y-0.5">
                              {analysis.visibleHazards.map((hazard, idx) => (
                                <li key={idx}>{hazard}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {analysis && analysis.uncertainties.length > 0 && (
                      <div className="p-3 rounded-lg bg-warning-bg/40 border border-warning/30 text-body-sm">
                        <span className="text-label-md text-on-warning-bg block mb-1">
                          Information needed / uncertainties:
                        </span>
                        <ul className="list-disc pl-5 text-on-warning-bg space-y-0.5">
                          {analysis.uncertainties.map((u, idx) => (
                            <li key={idx}>{u}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Dynamic Safety Notice */}
                  {analysis?.safetyNotice && (
                    <div
                      id="safety-notice"
                      role="alert"
                      className={`flex items-start gap-3 p-4 rounded-lg border ${
                        analysis.safetyNotice.severity === 'danger'
                          ? 'bg-danger-bg border-danger/30 text-on-danger-bg'
                          : 'bg-light-blue border-primary/30 text-on-light-blue'
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${
                          analysis.safetyNotice.severity === 'danger' ? 'text-danger' : 'text-primary'
                        }`}
                        aria-hidden="true"
                      >
                        {analysis.safetyNotice.severity === 'danger' ? 'emergency' : 'info'}
                      </span>
                      <div className="flex-1">
                        <p id="safety-title" className="text-title-md font-semibold">
                          {analysis.safetyNotice.title}
                        </p>
                        <p id="safety-body" className="text-body-md">
                          {analysis.safetyNotice.body}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Dynamic Adaptive Question Cards Container */}
                  {analysis && !loadingAnalysis && (
                    <div id="adaptive-cards" className="flex flex-col gap-4">
                      {analysis.components.map((comp) => (
                        <AdaptiveComponentRenderer
                          key={comp.id}
                          component={comp}
                          value={draft.answers[comp.id]}
                          onChange={(val) => setAnswer(comp.id, val, comp.type)}
                          attachments={draft.attachments}
                          onAddAttachment={addAttachment}
                          onRemoveAttachment={removeAttachment}
                        />
                      ))}
                    </div>
                  )}

                  {/* Proceed to Report Preview */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <Link
                      to="/report"
                      className="text-label-lg text-secondary-text hover:text-deep-navy inline-flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_back
                      </span>
                      <span>Edit initial description</span>
                    </Link>
                    <button
                      type="button"
                      disabled={loadingAnalysis || structuring || !analysis}
                      onClick={handleProceedToPreview}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-primary text-on-primary shadow-sm hover:bg-deep-navy disabled:opacity-60 transition-colors duration-state-change"
                    >
                      <span className="text-label-lg">
                        {structuring ? 'Preparing Report...' : 'Review Structured Report'}
                      </span>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Right: Live Component Registry Inspector */}
          <aside className="lg:col-span-4 bg-surface border border-border rounded-xl p-5 shadow-sm flex flex-col gap-4 sticky top-24">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h2 className="font-headline text-title-md text-deep-navy">Active Adaptive Registry</h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-label-md ${
                  analysis
                    ? 'bg-success-bg text-on-success-bg'
                    : 'bg-surface-subtle text-on-surface-subtle'
                }`}
              >
                {analysis ? 'Gemini Live' : 'Waiting'}
              </span>
            </div>
            <p className="text-body-sm text-secondary-text">
              Instead of a static 20-field form, Record renders only the controlled UI components
              returned by Gemini for this report:
            </p>
            <ul id="registry-list" className="flex flex-col gap-2 text-body-sm">
              {(analysis?.components ?? []).map((comp) => {
                const ans = draft.answers[comp.id];
                const isAnswered = Array.isArray(ans)
                  ? ans.length > 0
                  : typeof ans === 'string' && ans.trim().length > 0;
                return (
                  <li
                    key={comp.id}
                    className="flex items-center justify-between px-3 py-2 rounded-md bg-background border border-border"
                  >
                    <span className="text-deep-navy font-medium">{comp.registryName}</span>
                    <span
                      className={`font-mono text-mono-md ${
                        isAnswered ? 'text-success' : 'text-primary'
                      }`}
                    >
                      {isAnswered ? 'answered' : 'active'}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="p-3.5 rounded-lg bg-light-blue text-on-light-blue text-body-sm">
              All AI-detected fields remain editable in the next step before submission.
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
