import { useEffect, useRef, useState } from 'react';
import type { AdaptiveComponent, UploadedAttachment } from '../../shared/schemas';
import { uploadFileApi } from '../lib/api';
import { validateUploadSelection } from '../lib/uploadValidation';
import { createVoiceCapture, detectBrowserLocation } from '../lib/voiceAndGeo';

interface AdaptiveComponentProps {
  component: AdaptiveComponent;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
  attachments: UploadedAttachment[];
  onAddAttachment: (att: UploadedAttachment) => void;
  onRemoveAttachment: (id: string) => void;
}

function LocationConfirmationCard({
  component,
  value,
  onChange,
}: AdaptiveComponentProps) {
  const [locating, setLocating] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [pendingGps, setPendingGps] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const strVal = typeof value === 'string' ? value : String(component.defaultValue ?? '');

  const handleConfirmLocation = () => {
    setError(null);
    setPendingGps(null);
    const trimmed = strVal.trim();
    if (!trimmed) {
      setError('Please enter a location or use your current location first.');
      return;
    }
    onChange(trimmed);
    setConfirmed(true);
  };

  const handleUseCurrentLocation = async () => {
    setError(null);
    setPendingGps(null);
    setLocating(true);
    try {
      const detected = await detectBrowserLocation();
      if (strVal.trim() && strVal.trim() !== detected) {
        setPendingGps(detected);
      } else {
        onChange(detected);
        setConfirmed(true);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLocating(false);
    }
  };

  return (
    <article className="bg-surface border border-border rounded-xl p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-deep-navy">{component.question}</h2>
        {component.optional && <span className="text-label-md text-secondary-text">Optional</span>}
      </div>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={strVal}
          onChange={(e) => {
            setConfirmed(false);
            setPendingGps(null);
            onChange(e.target.value);
          }}
          placeholder={component.placeholder || 'Street name, intersection, or landmark'}
          aria-label={component.question}
          className="flex-1 px-3.5 py-2.5 rounded-md bg-background border border-border-strong text-body-md text-primary-text focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
        />
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleConfirmLocation}
            disabled={locating || !strVal.trim()}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-md text-label-md font-semibold transition-colors disabled:opacity-50 ${
              confirmed
                ? 'bg-success-bg text-on-success-bg border border-success/30'
                : 'bg-primary text-on-primary hover:bg-deep-navy'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check_circle
            </span>
            <span>{confirmed ? 'Location Confirmed' : 'Confirm Location'}</span>
          </button>
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-md bg-light-blue text-on-light-blue border border-primary/30 hover:bg-primary hover:text-on-primary text-label-md font-semibold transition-colors disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              my_location
            </span>
            <span>{locating ? 'Detecting GPS...' : 'Use My Current Location'}</span>
          </button>
        </div>
      </div>

      {pendingGps && (
        <div
          role="status"
          className="p-3 rounded-lg bg-light-blue/60 border border-primary/30 text-body-sm flex flex-wrap items-center justify-between gap-2"
        >
          <span className="text-deep-navy">
            Detected GPS location: <strong className="font-mono">{pendingGps}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onChange(pendingGps);
                setPendingGps(null);
                setConfirmed(true);
              }}
              className="px-3 py-1 rounded-md bg-primary text-on-primary text-label-sm font-semibold hover:bg-deep-navy transition-colors"
            >
              Use Detected Location
            </button>
            <button
              type="button"
              onClick={() => setPendingGps(null)}
              className="px-3 py-1 rounded-md bg-surface border border-border-strong text-label-sm text-secondary-text hover:text-deep-navy"
            >
              Keep Current
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
    </article>
  );
}

function SingleChoiceChips({ component, value, onChange }: AdaptiveComponentProps) {
  const selected = typeof value === 'string' ? value : '';
  const options = component.options ?? [];

  return (
    <article className="bg-surface border border-border rounded-xl p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-deep-navy">{component.question}</h2>
        {component.optional && <span className="text-label-md text-secondary-text">Optional</span>}
      </div>
      <div className="flex flex-wrap gap-2.5">
        {options.map((opt) => {
          const isSelected = selected === opt.label;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChange(isSelected ? '' : opt.label)}
              className={
                isSelected
                  ? 'choice-chip px-4 py-2 rounded-full bg-light-blue border border-primary text-on-light-blue text-label-md font-semibold'
                  : 'choice-chip px-4 py-2 rounded-full bg-surface border border-border text-primary-text hover:border-primary text-label-md'
              }
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </article>
  );
}

function MultipleChoiceChips({ component, value, onChange }: AdaptiveComponentProps) {
  const selected = Array.isArray(value) ? value : [];
  const options = component.options ?? [];

  const toggle = (label: string) => {
    if (selected.includes(label)) {
      onChange(selected.filter((s) => s !== label));
    } else {
      onChange([...selected, label]);
    }
  };

  return (
    <article className="bg-surface border border-border rounded-xl p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-deep-navy">{component.question}</h2>
        <span className="text-label-md text-secondary-text">Select all that apply</span>
      </div>
      <div className="flex flex-wrap gap-2.5">
        {options.map((opt) => {
          const isSelected = selected.includes(opt.label);
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => toggle(opt.label)}
              className={
                isSelected
                  ? 'px-4 py-2 rounded-full bg-light-blue border border-primary text-on-light-blue text-label-md font-semibold'
                  : 'px-4 py-2 rounded-full bg-surface border border-border text-primary-text hover:border-primary text-label-md'
              }
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </article>
  );
}

function SafetyRiskCards({ component, value, onChange }: AdaptiveComponentProps) {
  const selected = typeof value === 'string' ? value : '';
  const options = component.options ?? [];

  return (
    <article className="bg-surface border border-border rounded-xl p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-deep-navy">{component.question}</h2>
        {component.optional && <span className="text-label-md text-secondary-text">Optional</span>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {options.map((opt) => {
          const isSelected = selected === opt.label;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChange(opt.label)}
              className={
                isSelected
                  ? 'risk-card text-left p-4 rounded-lg border-2 border-primary bg-light-blue/50 flex flex-col gap-1 transition-colors'
                  : 'risk-card text-left p-4 rounded-lg border border-border bg-surface hover:border-primary flex flex-col gap-1 transition-colors'
              }
            >
              <span className="text-title-md text-deep-navy font-semibold">{opt.label}</span>
              {opt.description && (
                <span className="text-body-sm text-secondary-text">{opt.description}</span>
              )}
            </button>
          );
        })}
      </div>
    </article>
  );
}

function ShortTextInput({ component, value, onChange }: AdaptiveComponentProps) {
  const strVal = typeof value === 'string' ? value : '';
  return (
    <article className="bg-surface border border-border rounded-xl p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-deep-navy">{component.question}</h2>
        {component.optional && <span className="text-label-md text-secondary-text">Optional</span>}
      </div>
      <input
        type="text"
        value={strVal}
        onChange={(e) => onChange(e.target.value)}
        placeholder={component.placeholder || 'Enter details...'}
        aria-label={component.question}
        className="w-full px-3.5 py-2.5 rounded-md bg-background border border-border-strong text-body-md text-primary-text focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
      />
    </article>
  );
}

function MultilineTextInput({ component, value, onChange }: AdaptiveComponentProps) {
  const strVal = typeof value === 'string' ? value : '';
  return (
    <article className="bg-surface border border-border rounded-xl p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-deep-navy">{component.question}</h2>
        {component.optional && <span className="text-label-md text-secondary-text">Optional</span>}
      </div>
      <textarea
        rows={3}
        value={strVal}
        onChange={(e) => onChange(e.target.value)}
        placeholder={component.placeholder || 'Share additional details...'}
        aria-label={component.question}
        className="w-full px-3.5 py-2.5 rounded-md bg-background border border-border-strong text-body-md text-primary-text focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none resize-none"
      />
    </article>
  );
}

function DateTimeControl({ component, value, onChange }: AdaptiveComponentProps) {
  const strVal = typeof value === 'string' ? value : '';
  return (
    <article className="bg-surface border border-border rounded-xl p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-deep-navy">{component.question}</h2>
        {component.optional && <span className="text-label-md text-secondary-text">Optional</span>}
      </div>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="datetime-local"
          value={strVal}
          onChange={(e) => onChange(e.target.value)}
          aria-label={component.question}
          className="flex-1 px-3.5 py-2.5 rounded-md bg-background border border-border-strong font-mono text-mono-md text-primary-text focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => {
            const now = new Date();
            const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
              .toISOString()
              .slice(0, 16);
            onChange(local);
          }}
          className="px-4 py-2.5 rounded-md bg-surface-subtle border border-border text-label-md text-deep-navy hover:bg-light-blue hover:border-primary transition-colors"
        >
          Use Current Time
        </button>
      </div>
    </article>
  );
}

function FileUploadCard({
  component,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  imagesOnly,
}: AdaptiveComponentProps & { imagesOnly: boolean }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    const { validFiles, warnings } = validateUploadSelection(files, attachments, imagesOnly);
    if (warnings.length > 0) {
      setError(warnings[0]);
    }
    if (validFiles.length === 0) {
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    setUploading(true);
    try {
      for (const file of validFiles) {
        const uploaded = await uploadFileApi(file);
        onAddAttachment(uploaded);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <article className="bg-surface border border-border rounded-xl p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-deep-navy">{component.question}</h2>
        <span className="text-label-md text-secondary-text">Optional</span>
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={
          imagesOnly
            ? 'image/jpeg,image/png,image/webp,image/gif'
            : 'image/jpeg,image/png,image/webp,image/gif,.pdf,.txt,.csv,.doc,.docx'
        }
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {attachments.length > 0 && (
        <div className="flex flex-col gap-2.5">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3 rounded-lg bg-background border border-border"
            >
              {att.isImage ? (
                <img
                  src={att.url}
                  alt={att.originalName}
                  className="w-full sm:w-36 h-24 object-cover rounded-md shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-md bg-light-blue text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    description
                  </span>
                </div>
              )}
              <div className="flex-1 flex flex-col gap-1">
                <span className="text-label-lg text-deep-navy">{att.originalName}</span>
                <span className="text-body-sm text-secondary-text">
                  Uploaded • {(att.sizeBytes / 1024).toFixed(0)} KB
                </span>
              </div>
              <button
                type="button"
                onClick={() => onRemoveAttachment(att.id)}
                className="px-3 py-1.5 rounded-md border border-border text-label-md text-secondary-text hover:text-danger hover:border-danger transition-colors"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-surface-subtle border border-border-strong text-label-lg text-deep-navy hover:bg-light-blue hover:border-primary transition-colors self-start"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          {imagesOnly ? 'add_photo_alternate' : 'attach_file'}
        </span>
        <span>
          {uploading
            ? 'Uploading...'
            : imagesOnly
              ? 'Upload Photo (JPG, PNG, WEBP)'
              : 'Attach Photo or Document'}
        </span>
      </button>
      {error && <p className="text-body-sm text-danger">{error}</p>}
    </article>
  );
}

function VoiceInputCard({ component, value, onChange }: AdaptiveComponentProps) {
  const strVal = typeof value === 'string' ? value : '';
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const voiceRef = useRef(createVoiceCapture());

  useEffect(() => {
    return () => {
      voiceRef.current.stop();
    };
  }, []);

  const toggleVoice = () => {
    setError(null);
    if (listening) {
      voiceRef.current.stop();
      setListening(false);
      return;
    }
    setListening(true);
    voiceRef.current.start(
      (transcript) => {
        onChange(strVal ? `${strVal} ${transcript}` : transcript);
      },
      (msg) => setError(msg),
      () => setListening(false),
    );
  };

  return (
    <article className="bg-surface border border-border rounded-xl p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-deep-navy">{component.question}</h2>
        <button
          type="button"
          onClick={toggleVoice}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-label-md transition-colors ${
            listening
              ? 'bg-danger-bg text-on-danger-bg border border-danger/40'
              : 'bg-light-blue text-on-light-blue border border-primary/30'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            {listening ? 'stop_circle' : 'mic'}
          </span>
          <span>{listening ? 'Stop Recording' : 'Speak'}</span>
        </button>
      </div>
      <textarea
        rows={2}
        value={strVal}
        onChange={(e) => onChange(e.target.value)}
        placeholder={component.placeholder || 'Speak or type your response...'}
        className="w-full px-3.5 py-2.5 rounded-md bg-background border border-border-strong text-body-md text-primary-text focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none resize-none"
      />
      {error && <p className="text-body-sm text-secondary-text">{error}</p>}
    </article>
  );
}

const REGISTRY: Record<AdaptiveComponent['type'], React.ComponentType<AdaptiveComponentProps>> = {
  location_confirmation: LocationConfirmationCard,
  single_choice_chips: SingleChoiceChips,
  multiple_choice_chips: MultipleChoiceChips,
  safety_risk_cards: SafetyRiskCards,
  short_text: ShortTextInput,
  multiline_text: MultilineTextInput,
  datetime: DateTimeControl,
  image_upload: (props) => <FileUploadCard {...props} imagesOnly />,
  attachment_upload: (props) => <FileUploadCard {...props} imagesOnly={false} />,
  voice_input: VoiceInputCard,
};

export function AdaptiveComponentRenderer(props: AdaptiveComponentProps) {
  const Component = REGISTRY[props.component.type];
  if (!Component) {
    return null;
  }
  return <Component {...props} />;
}
