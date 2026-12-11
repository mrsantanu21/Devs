import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ReporterHeader } from '../components/ReporterHeader';
import { useNotifications } from '../context/NotificationContext';
import { useReportDraft } from '../context/ReportContext';
import { ApiError, analyzeProblemApi, uploadFileApi } from '../lib/api';
import { validateUploadSelection } from '../lib/uploadValidation';
import { createVoiceCapture, detectBrowserLocation } from '../lib/voiceAndGeo';

const EXAMPLE_PROMPTS = [
  'There has been an accident near my location.',
  'I want to report a theft.',
  'There is a water leakage in my area.',
  'I am facing a technical issue.',
  'I want to report a problem at my institution.',
];

export function ReportingWorkspace() {
  const navigate = useNavigate();
  const { notify } = useNotifications();
  const {
    draft,
    setDescription,
    setLocation,
    addAttachment,
    removeAttachment,
    setAnalysis,
    setStructuredReport,
  } = useReportDraft();

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const voiceRef = useRef(createVoiceCapture());

  useEffect(() => {
    return () => {
      voiceRef.current.stop();
    };
  }, []);

  const [listening, setListening] = useState(false);
  const [showLocationBox, setShowLocationBox] = useState(Boolean(draft.location));
  const [locating, setLocating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canManualFallback, setCanManualFallback] = useState(false);

  const handleVoiceToggle = () => {
    setError(null);
    if (listening) {
      voiceRef.current.stop();
      setListening(false);
      return;
    }
    setListening(true);
    voiceRef.current.start(
      (transcript) => {
        const next = draft.description.trim()
          ? `${draft.description.trim()} ${transcript}`
          : transcript;
        setDescription(next);
      },
      (msg) => setError(msg),
      () => setListening(false),
    );
  };

  const handleFileUpload = async (files: FileList | null, imagesOnly = false) => {
    if (!files || files.length === 0) return;
    setError(null);
    setCanManualFallback(false);

    const { validFiles, warnings } = validateUploadSelection(
      files,
      draft.attachments,
      imagesOnly,
    );
    if (warnings.length > 0) {
      setError(warnings[0]);
    }
    if (validFiles.length === 0) {
      if (imageInputRef.current) imageInputRef.current.value = '';
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setUploading(true);
    try {
      for (const file of validFiles) {
        const uploaded = await uploadFileApi(file);
        addAttachment(uploaded);
      }
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      notify({
        type: 'WARNING',
        title: 'Upload Failed',
        message: msg,
        dedupKey: `upload_err:${msg}`,
      });
    } finally {
      setUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDetectLocation = async () => {
    setError(null);
    setLocating(true);
    try {
      const detected = await detectBrowserLocation();
      setLocation(detected);
      setShowLocationBox(true);
    } catch (err) {
      setError((err as Error).message);
      setShowLocationBox(true);
    } finally {
      setLocating(false);
    }
  };

  const handleContinue = async () => {
    setError(null);
    setCanManualFallback(false);
    const trimmed = draft.description.trim();
    if (trimmed.length < 3) {
      setError('Please describe your problem in at least a few words before continuing.');
      textareaRef.current?.focus();
      return;
    }

    setAnalyzing(true);
    try {
      const analysis = await analyzeProblemApi({
        description: trimmed,
        location: draft.location.trim() || undefined,
        attachmentIds: draft.attachments.map((a) => a.id),
      });
      setAnalysis(analysis);
      navigate('/report/conversation');
    } catch (err) {
      const apiErr = err as ApiError;
      const msg = apiErr.message || 'Unable to reach AI analysis service.';
      setError(msg);
      setCanManualFallback(Boolean(apiErr.manualFallbackAvailable || apiErr.status >= 500));
      notify({
        type: 'WARNING',
        title: 'AI Analysis Unavailable',
        message: msg,
        dedupKey: `ai_err:${apiErr.code || msg}`,
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleManualFallback = () => {
    setAnalysis(null);
    setStructuredReport(null);
    navigate('/report/preview');
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <ReporterHeader activeTab="report" />

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-10 md:py-16">
        <div className="w-full max-w-[760px] flex flex-col gap-8">
          {/* Heading */}
          <div className="text-center flex flex-col gap-3">
            <h1 className="font-headline text-display-lg-mobile md:text-headline-lg text-deep-navy text-balance">
              What would you like to report today?
            </h1>
            <p className="text-body-lg text-secondary-text max-w-xl mx-auto text-pretty">
              Tell us what happened. You don&apos;t need to select a category or fill out a complicated form.
            </p>
          </div>

          {/* Central Conversational Input Panel */}
          <section
            aria-label="Problem description composer"
            className="bg-surface border border-border-strong rounded-xl p-4 sm:p-6 shadow-sm focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 transition-colors duration-state-change"
          >
            <label htmlFor="problem-input" className="sr-only">
              Describe your problem in your own words
            </label>
            <textarea
              ref={textareaRef}
              id="problem-input"
              rows={4}
              value={draft.description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your problem in your own words..."
              className="w-full border-0 bg-transparent p-0 text-body-lg text-primary-text placeholder:text-muted-text focus:ring-0 focus:outline-none resize-none"
            />

            {/* Hidden File Inputs */}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={(e) => handleFileUpload(e.target.files, true)}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,.pdf,.txt,.csv,.doc,.docx"
              multiple
              className="hidden"
              onChange={(e) => handleFileUpload(e.target.files, false)}
            />

            {/* Optional Location Input Bar */}
            {showLocationBox && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-3 border-t border-border mt-3">
                <div className="relative flex-1">
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-[16px] text-primary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  >
                    location_on
                  </span>
                  <input
                    type="text"
                    value={draft.location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Enter street, building, or area (optional)..."
                    aria-label="Optional location"
                    className="w-full pl-9 pr-3 py-2 rounded-md bg-background border border-border-strong text-body-sm text-primary-text focus:border-primary focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={locating}
                  onClick={handleDetectLocation}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-light-blue text-on-light-blue text-label-md hover:bg-primary hover:text-on-primary transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    my_location
                  </span>
                  <span>{locating ? 'Detecting...' : 'Use GPS'}</span>
                </button>
                {draft.location && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocation('');
                      setShowLocationBox(false);
                    }}
                    className="px-2.5 py-2 rounded-md text-label-md text-secondary-text hover:text-danger"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}

            {/* Optional attached previews row */}
            {(draft.attachments.length > 0 || uploading) && (
              <div
                id="composer-attachments"
                className="flex flex-col gap-2.5 pt-3 border-t border-border mt-3"
              >
                {uploading && (
                  <span className="text-label-sm text-primary font-medium">
                    Uploading evidence to secure storage...
                  </span>
                )}
                <div className="flex flex-wrap items-center gap-2.5">
                  {draft.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="inline-flex items-center gap-2 p-1.5 pr-2.5 rounded-lg bg-light-blue/60 border border-primary/25 text-on-light-blue text-label-md"
                    >
                      {att.isImage ? (
                        <img
                          src={att.url}
                          alt={att.originalName}
                          className="w-10 h-10 object-cover rounded-md shrink-0 border border-border"
                        />
                      ) : (
                        <span className="material-symbols-outlined text-[16px] pl-1" aria-hidden="true">
                          attach_file
                        </span>
                      )}
                      <div className="flex flex-col leading-tight">
                        <span className="max-w-[160px] truncate font-medium">{att.originalName}</span>
                        <span className="text-[11px] text-secondary-text">
                          {(att.sizeBytes / 1024).toFixed(0)} KB
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${att.originalName}`}
                        onClick={() => removeAttachment(att.id)}
                        className="ml-1 w-5 h-5 rounded-full hover:bg-danger-bg hover:text-danger flex items-center justify-center"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-3 p-3.5 rounded-lg bg-danger-bg border border-danger/30 text-on-danger-bg text-body-sm flex flex-col gap-2.5"
              >
                <p className="font-medium">{error}</p>
                {canManualFallback && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleManualFallback}
                      className="px-3.5 py-1.5 rounded-md bg-surface border border-border-strong text-label-md text-deep-navy hover:bg-light-blue hover:border-primary transition-colors"
                    >
                      Continue with Manual Reporting
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Composer Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-border">
              <div className="flex items-center gap-2">
                {/* Voice */}
                <button
                  id="mic-btn"
                  type="button"
                  onClick={handleVoiceToggle}
                  aria-pressed={listening}
                  aria-label="Record voice description"
                  title={listening ? 'Stop voice capture' : 'Speak your problem'}
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-full transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    listening
                      ? 'bg-danger-bg text-on-danger-bg border border-danger'
                      : 'bg-surface-subtle text-secondary-text hover:bg-light-blue hover:text-deep-navy'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {listening ? 'stop_circle' : 'mic'}
                  </span>
                </button>

                {/* Image Upload */}
                <button
                  id="image-btn"
                  type="button"
                  disabled={uploading}
                  onClick={() => imageInputRef.current?.click()}
                  aria-label="Attach photo"
                  title="Upload photo evidence"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-subtle text-secondary-text hover:bg-light-blue hover:text-deep-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[20px]">add_photo_alternate</span>
                </button>

                {/* Attachment */}
                <button
                  id="file-btn"
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach document"
                  title="Attach supporting document"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-subtle text-secondary-text hover:bg-light-blue hover:text-deep-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[20px]">attach_file</span>
                </button>

                {/* Optional Location Toggle */}
                <button
                  id="location-btn"
                  type="button"
                  aria-pressed={showLocationBox || Boolean(draft.location)}
                  onClick={() => setShowLocationBox((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full border transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                    draft.location
                      ? 'bg-light-blue border-primary text-on-light-blue'
                      : 'bg-surface-subtle text-primary-text border-border hover:border-primary hover:bg-light-blue'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                    location_on
                  </span>
                  <span className="text-label-md">
                    {draft.location ? draft.location : 'Location'}
                  </span>
                </button>
              </div>

              {/* Send Button */}
              <button
                id="send-btn"
                type="button"
                disabled={analyzing || uploading}
                onClick={handleContinue}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary shadow-sm hover:bg-deep-navy disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  send
                </span>
                <span className="text-label-lg">{analyzing ? 'Analyzing...' : 'Continue'}</span>
              </button>
            </div>
          </section>

          {/* Example Suggestions */}
          <section aria-label="Example problem descriptions" className="flex flex-col items-center gap-3">
            <span className="text-label-md text-secondary-text">
              Or try an example — you can describe anything else too:
            </span>
            <div className="flex flex-wrap justify-center gap-2.5">
              {EXAMPLE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => {
                    setDescription(prompt);
                    textareaRef.current?.focus();
                  }}
                  className="suggestion-chip inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface border border-border text-primary-text hover:border-primary hover:bg-light-blue transition-colors duration-state-change text-label-md"
                >
                  &ldquo;{prompt}&rdquo;
                </button>
              ))}
            </div>
          </section>

          {/* AI Processing Card */}
          {analyzing && (
            <div
              id="processing-panel"
              className="bg-surface border border-primary/30 rounded-xl p-6 shadow-sm flex flex-col gap-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-light-blue flex items-center justify-center shrink-0">
                  <span
                    className="material-symbols-outlined text-[20px] text-primary animate-spin"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                </div>
                <div>
                  <h2 className="font-headline text-title-md text-deep-navy">
                    Understanding your description...
                  </h2>
                  <p className="text-body-sm text-secondary-text">
                    Sending input to Gemini AI to analyze context and select adaptive follow-up components.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Trust Note */}
          <div className="flex items-center justify-center gap-2 text-body-sm text-secondary-text">
            <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
              shield
            </span>
            <span>Location and evidence are optional. You will review everything before submitting.</span>
          </div>
        </div>
      </main>
    </div>
  );
}
