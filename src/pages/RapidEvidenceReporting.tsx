import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ReporterHeader } from '../components/ReporterHeader';
import { useNotifications } from '../context/NotificationContext';
import { useReportDraft } from '../context/ReportContext';
import {
  ApiError,
  analyzeProblemApi,
  structureReportApi,
  uploadFileApi,
} from '../lib/api';
import { validateUploadSelection } from '../lib/uploadValidation';
import { createVoiceCapture, detectBrowserLocation } from '../lib/voiceAndGeo';

export function RapidEvidenceReporting() {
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

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const voiceRef = useRef(createVoiceCapture());

  useEffect(() => {
    return () => {
      voiceRef.current.stop();
    };
  }, []);

  const [listening, setListening] = useState(false);
  const [showLocationBox, setShowLocationBox] = useState(Boolean(draft.location));
  const [locating, setLocating] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [pendingGpsLocation, setPendingGpsLocation] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canManualFallback, setCanManualFallback] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setCanManualFallback(false);

    const { validFiles, warnings } = validateUploadSelection(files, draft.attachments, true);
    if (warnings.length > 0) {
      setError(warnings[0]);
    }
    if (validFiles.length === 0) {
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (uploadInputRef.current) uploadInputRef.current.value = '';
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
        dedupKey: `rapid_upload_err:${msg}`,
      });
    } finally {
      setUploading(false);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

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

  const handleDetectGps = async () => {
    setError(null);
    setGpsNotice(null);
    setPendingGpsLocation(null);
    setLocating(true);
    try {
      const detected = await detectBrowserLocation();
      if (draft.location.trim() && draft.location.trim() !== detected) {
        setPendingGpsLocation(detected);
        setShowLocationBox(true);
      } else {
        setLocation(detected);
        setShowLocationBox(true);
        setGpsNotice(`GPS location detected: ${detected}`);
      }
    } catch (err) {
      setError((err as Error).message);
      setShowLocationBox(true);
    } finally {
      setLocating(false);
    }
  };

  const handleReviewAutoDraft = async () => {
    setError(null);
    setCanManualFallback(false);

    if (draft.attachments.length === 0 && draft.description.trim().length < 3) {
      setError('Please attach at least one photo or enter a brief description to continue.');
      return;
    }

    const effectiveDesc =
      draft.description.trim() ||
      `Photo evidence submitted (${draft.attachments.map((a) => a.originalName).join(', ')}).`;

    if (!draft.description.trim()) {
      setDescription(effectiveDesc);
    }

    setProcessing(true);
    try {
      const analysis = await analyzeProblemApi({
        description: effectiveDesc,
        location: draft.location.trim() || undefined,
        attachmentIds: draft.attachments.map((a) => a.id),
      });
      setAnalysis(analysis);

      const structured = await structureReportApi({
        description: effectiveDesc,
        category: analysis.category,
        urgency: analysis.urgency,
        location: draft.location.trim() || analysis.detectedLocation || '',
        answers: draft.answers,
        attachmentIds: draft.attachments.map((a) => a.id),
      });
      setStructuredReport(structured);
      navigate('/report/preview');
    } catch (err) {
      const apiErr = err as ApiError;
      const msg = apiErr.message || 'Unable to reach AI analysis service.';
      setError(msg);
      setCanManualFallback(Boolean(apiErr.manualFallbackAvailable || apiErr.status >= 500));
      notify({
        type: 'WARNING',
        title: 'AI Analysis Unavailable',
        message: msg,
        dedupKey: `rapid_ai_err:${apiErr.code || msg}`,
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleManualFallback = () => {
    setAnalysis(null);
    setStructuredReport(null);
    navigate('/report/preview');
  };

  const mediaCount = draft.attachments.length;

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <ReporterHeader activeTab="report" />

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 md:py-12">
        <div className="w-full max-w-[780px] flex flex-col gap-6">
          {/* Heading */}
          <div className="text-center flex flex-col gap-2">
            <div className="inline-flex items-center gap-1.5 self-center px-3 py-1 rounded-full bg-light-blue text-on-light-blue text-label-md">
              <span className="material-symbols-outlined text-[15px] text-primary" aria-hidden="true">
                bolt
              </span>
              <span>Rapid Evidence-First Mode</span>
            </div>
            <h1 className="font-headline text-display-lg-mobile md:text-headline-lg text-deep-navy text-balance">
              Capture or Upload Evidence First
            </h1>
            <p className="text-body-lg text-secondary-text max-w-xl mx-auto text-pretty">
              Snap a photo or attach media—Record&apos;s AI inspects the visual context and drafts your
              report automatically.
            </p>
          </div>

          {/* Hidden File Inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />

          {/* Primary Evidence Capture Panel */}
          <section
            aria-label="Evidence capture and quick description"
            className="bg-surface border border-border-strong rounded-xl shadow-md overflow-hidden flex flex-col"
          >
            {/* Top Bar */}
            <div className="px-5 py-3 bg-background/60 border-b border-border flex items-center justify-between gap-2">
              <span className="text-label-md text-deep-navy font-semibold">
                1. Add Photo or Camera Evidence
              </span>
              <span
                id="media-count-badge"
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-md ${
                  mediaCount > 0
                    ? 'bg-success-bg text-on-success-bg'
                    : 'bg-surface-subtle text-on-surface-subtle'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    mediaCount > 0 ? 'bg-success' : 'bg-muted-text'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {mediaCount === 0
                    ? 'No Media Attached'
                    : `${mediaCount} Photo${mediaCount > 1 ? 's' : ''} Attached`}
                </span>
              </span>
            </div>

            {/* Prominent Camera & Upload Triggers */}
            <div className="p-5 sm:p-6 flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  id="camera-trigger"
                  type="button"
                  disabled={uploading}
                  onClick={() => cameraInputRef.current?.click()}
                  className="group flex items-center gap-4 p-5 rounded-xl bg-primary text-on-primary shadow-sm hover:bg-deep-navy disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change text-left"
                >
                  <div className="w-12 h-12 rounded-lg bg-surface/15 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                      photo_camera
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-title-md font-semibold">Take Photo</span>
                    <span className="text-body-sm text-on-primary">
                      {uploading ? 'Uploading...' : 'Capture live issue with camera'}
                    </span>
                  </div>
                </button>

                <button
                  id="upload-trigger"
                  type="button"
                  disabled={uploading}
                  onClick={() => uploadInputRef.current?.click()}
                  className="group flex items-center gap-4 p-5 rounded-xl bg-light-blue/50 border-2 border-dashed border-primary/50 text-deep-navy hover:bg-light-blue hover:border-primary disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change text-left"
                >
                  <div className="w-12 h-12 rounded-lg bg-surface border border-primary/20 flex items-center justify-center shrink-0 text-primary">
                    <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                      add_photo_alternate
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-title-md font-semibold text-deep-navy">
                      Upload Photo
                    </span>
                    <span className="text-body-sm text-secondary-text">
                      Select image(s) from device (JPG, PNG, WEBP)
                    </span>
                  </div>
                </button>
              </div>

              {/* Immediate Visual Feedback Tray (Live Attached Media) */}
              <div
                id="evidence-tray"
                className="flex flex-col gap-3 p-4 rounded-xl bg-background border border-border"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-label-md text-deep-navy">Attached Media Preview</span>
                  <span className="text-body-sm text-secondary-text">
                    AI reads visual context on submission
                  </span>
                </div>

                {draft.attachments.length === 0 ? (
                  <p className="text-body-sm text-secondary-text py-2">
                    No photos attached yet. Use Take Photo or Upload Photo above.
                  </p>
                ) : (
                  <div id="media-list" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {draft.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="media-card flex items-center gap-3 p-2.5 rounded-lg bg-surface border border-success/40 shadow-sm"
                      >
                        {att.isImage ? (
                          <img
                            src={att.url}
                            alt={att.originalName}
                            className="w-16 h-14 object-cover rounded-md shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-14 rounded-md bg-light-blue text-primary flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                              description
                            </span>
                          </div>
                        )}
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="material-symbols-outlined text-[15px] text-on-success-bg"
                              aria-hidden="true"
                            >
                              check_circle
                            </span>
                            <span className="text-label-md text-deep-navy truncate">
                              {att.originalName}
                            </span>
                          </div>
                          <span className="text-label-sm text-secondary-text">
                            {(att.sizeBytes / 1024).toFixed(0)} KB • Ready for AI
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${att.originalName}`}
                          onClick={() => removeAttachment(att.id)}
                          className="remove-media w-7 h-7 rounded-full hover:bg-surface-subtle text-secondary-text flex items-center justify-center shrink-0"
                        >
                          <span className="material-symbols-outlined text-[16px]">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Streamlined Quick Description Input */}
              <div className="flex flex-col gap-2 pt-2 border-t border-border">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="quick-note" className="text-label-md text-deep-navy">
                    2. Quick Description (Optional)
                  </label>
                  <span className="text-body-sm text-secondary-text">A few words is enough</span>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1 flex items-center">
                    <input
                      id="quick-note"
                      type="text"
                      value={draft.description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Add a quick note (e.g., street name or hazard)..."
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-background border border-border-strong text-body-md text-primary-text placeholder:text-muted-text focus:border-primary focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                    <button
                      id="quick-mic"
                      type="button"
                      onClick={handleVoiceToggle}
                      aria-label="Voice note"
                      className={`absolute right-2 w-8 h-8 rounded-full flex items-center justify-center ${
                        listening
                          ? 'bg-danger-bg text-on-danger-bg'
                          : 'text-secondary-text hover:bg-light-blue hover:text-deep-navy'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {listening ? 'stop_circle' : 'mic'}
                      </span>
                    </button>
                  </div>

                  <button
                    id="quick-loc"
                    type="button"
                    aria-pressed={showLocationBox || Boolean(draft.location)}
                    onClick={() => setShowLocationBox((v) => !v)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border text-label-md whitespace-nowrap shrink-0 transition-colors ${
                      draft.location
                        ? 'bg-light-blue border-primary text-on-light-blue font-semibold'
                        : 'bg-surface border-border text-secondary-text hover:border-primary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                      location_on
                    </span>
                    <span>{draft.location || 'Add Location'}</span>
                  </button>
                  <button
                    id="quick-gps"
                    type="button"
                    disabled={locating}
                    onClick={handleDetectGps}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-light-blue text-on-light-blue border border-primary/30 hover:bg-primary hover:text-on-primary text-label-md font-semibold whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      my_location
                    </span>
                    <span>{locating ? 'Detecting GPS...' : 'Use GPS'}</span>
                  </button>
                </div>

                {showLocationBox && (
                  <div className="flex flex-col gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={draft.location}
                        onChange={(e) => {
                          setGpsNotice(null);
                          setPendingGpsLocation(null);
                          setLocation(e.target.value);
                        }}
                        placeholder="Type street or landmark (optional)..."
                        aria-label="Manual location"
                        className="flex-1 px-3 py-1.5 rounded-md bg-background border border-border-strong text-body-sm text-primary-text focus:border-primary focus:outline-none"
                      />
                      {draft.location && (
                        <button
                          type="button"
                          onClick={() => {
                            setLocation('');
                            setGpsNotice(null);
                            setPendingGpsLocation(null);
                            setShowLocationBox(false);
                          }}
                          className="text-label-md text-secondary-text hover:text-danger"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {pendingGpsLocation && (
                      <div
                        role="status"
                        className="p-2.5 rounded-lg bg-light-blue/60 border border-primary/30 text-body-sm flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="text-deep-navy">
                          Detected GPS: <strong className="font-mono">{pendingGpsLocation}</strong>
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setLocation(pendingGpsLocation);
                              setGpsNotice(`GPS location accepted: ${pendingGpsLocation}`);
                              setPendingGpsLocation(null);
                            }}
                            className="px-2.5 py-1 rounded-md bg-primary text-on-primary text-label-sm font-semibold hover:bg-deep-navy"
                          >
                            Use Detected Location
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingGpsLocation(null)}
                            className="px-2.5 py-1 rounded-md bg-surface border border-border-strong text-label-sm text-secondary-text hover:text-deep-navy"
                          >
                            Keep Current
                          </button>
                        </div>
                      </div>
                    )}

                    {gpsNotice && !pendingGpsLocation && (
                      <p role="status" className="text-body-sm text-on-success-bg">
                        {gpsNotice}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-danger-bg border border-danger/30 text-on-danger-bg text-body-sm flex flex-col gap-2.5"
                >
                  <p className="font-medium">{error}</p>
                  {canManualFallback && (
                    <button
                      type="button"
                      onClick={handleManualFallback}
                      className="self-start px-3.5 py-1.5 rounded-md bg-surface border border-border-strong text-label-md text-deep-navy hover:bg-light-blue hover:border-primary transition-colors"
                    >
                      Continue with Manual Reporting
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Action Dock */}
            <div className="px-5 py-3.5 bg-background/60 border-t border-border flex flex-wrap items-center justify-between gap-3">
              <Link
                to="/report"
                className="text-label-md text-secondary-text hover:text-deep-navy inline-flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  chat
                </span>
                <span>Switch to text-first workspace</span>
              </Link>
              <button
                type="button"
                disabled={processing || uploading}
                onClick={handleReviewAutoDraft}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md bg-primary text-on-primary shadow-sm hover:bg-deep-navy disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change"
              >
                <span className="text-label-lg">
                  {processing ? 'Analyzing Media...' : 'Review Auto-Drafted Report'}
                </span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
