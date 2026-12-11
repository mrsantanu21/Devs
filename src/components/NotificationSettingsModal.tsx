import { useEffect, useState } from 'react';
import { useNotifications } from '../context/NotificationContext';
import type { SoundEventType } from '../lib/soundManager';

const EVENT_ROWS: Array<{
  key: SoundEventType;
  label: string;
  description: string;
  icon: string;
}> = [
  {
    key: 'SUCCESS',
    label: 'Report Submission',
    description: 'Gentle chime after confirmed report creation',
    icon: 'check_circle',
  },
  {
    key: 'NEW_REPORT',
    label: 'New Coordinator Report',
    description: 'Subtle two-note alert when a new report arrives',
    icon: 'notifications_active',
  },
  {
    key: 'STATUS_UPDATE',
    label: 'Status Updates',
    description: 'Quiet tone after persisted status transitions',
    icon: 'sync_alt',
  },
  {
    key: 'WARNING',
    label: 'Important Failures',
    description: 'Soft warning tone on critical request failures',
    icon: 'warning',
  },
];

export function NotificationSettingsModal() {
  const {
    settingsOpen,
    setSettingsOpen,
    soundPrefs,
    setSoundEnabled,
    setSoundVolume,
    setEventSoundEnabled,
    testSound,
  } = useNotifications();

  const [testFeedback, setTestFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!settingsOpen) {
      setTestFeedback(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, setSettingsOpen]);

  if (!settingsOpen) return null;

  const handleTest = (event: SoundEventType = 'SUCCESS') => {
    const played = testSound(event);
    if (!played) {
      setTestFeedback(
        soundPrefs.volume === 0
          ? 'Volume is at 0%. Increase volume to hear the test chime.'
          : 'Audio playback is unavailable in this browser environment.',
      );
    } else {
      setTestFeedback(
        soundPrefs.enabled
          ? `Played ${event.toLowerCase().replace('_', ' ')} tone at ${soundPrefs.volume}%.`
          : `Previewed tone at ${soundPrefs.volume}% (master sound is currently muted).`,
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-deep-navy/50 backdrop-blur-[1px] px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sound-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setSettingsOpen(false);
      }}
    >
      <div className="w-full max-w-[480px] bg-surface border border-border rounded-xl shadow-lg overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-light-blue text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {soundPrefs.enabled ? 'volume_up' : 'volume_off'}
              </span>
            </div>
            <div>
              <h2 id="sound-settings-title" className="font-headline text-title-md text-deep-navy">
                Notification &amp; Sound Preferences
              </h2>
              <p className="text-body-sm text-secondary-text">
                Applies globally to all users. Visual alerts always stay active when muted.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close notification settings"
            onClick={() => setSettingsOpen(false)}
            className="w-8 h-8 rounded-full text-secondary-text hover:text-deep-navy hover:bg-surface-subtle flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex flex-col gap-5">
          {/* Master Sound Toggle */}
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-background border border-border">
            <div className="flex flex-col">
              <span className="text-label-lg text-deep-navy">Sound Effects</span>
              <span className="text-body-sm text-secondary-text">
                {soundPrefs.enabled
                  ? `Active at ${soundPrefs.volume}% volume`
                  : 'Muted (visual notifications remain on)'}
              </span>
            </div>
            <button
              id="master-sound-toggle"
              type="button"
              role="switch"
              aria-checked={soundPrefs.enabled}
              onClick={() => setSoundEnabled(!soundPrefs.enabled)}
              className={`px-3.5 py-1.5 rounded-full border text-label-md font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                soundPrefs.enabled
                  ? 'bg-light-blue border-primary text-on-light-blue'
                  : 'bg-surface border-border-strong text-secondary-text'
              }`}
            >
              {soundPrefs.enabled ? 'Enabled' : 'Muted'}
            </button>
          </div>

          {/* Volume Slider */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sound-volume-slider" className="text-label-md text-deep-navy">
                Master Volume
              </label>
              <span
                id="sound-volume-value"
                className="font-mono text-mono-md text-primary font-semibold tabular-nums"
              >
                {soundPrefs.volume}%
              </span>
            </div>
            <input
              id="sound-volume-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={soundPrefs.volume}
              onChange={(e) => setSoundVolume(Number(e.target.value))}
              aria-label="Master sound volume"
              className="w-full accent-primary cursor-pointer"
            />
          </div>

          {/* Individual Event Sound Preferences */}
          <div className="flex flex-col gap-2.5">
            <span className="text-label-md text-deep-navy">Event Sound Triggers</span>
            <div className="flex flex-col gap-2">
              {EVENT_ROWS.map((row) => {
                const isOn = soundPrefs.events[row.key];
                return (
                  <div
                    key={row.key}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-background border border-border"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="material-symbols-outlined text-[18px] text-primary shrink-0"
                        aria-hidden="true"
                      >
                        {row.icon}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-label-md text-deep-navy">{row.label}</span>
                        <span className="text-body-sm text-secondary-text truncate">
                          {row.description}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTest(row.key)}
                        aria-label={`Preview ${row.label} sound`}
                        className="px-2 py-1 rounded-md text-label-sm text-secondary-text hover:text-deep-navy hover:bg-surface-subtle transition-colors"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isOn}
                        aria-label={`Toggle ${row.label} sound`}
                        disabled={!soundPrefs.enabled}
                        onClick={() => setEventSoundEnabled(row.key, !isOn)}
                        className={`px-2.5 py-1 rounded-full border text-label-sm font-semibold transition-colors disabled:opacity-50 ${
                          isOn && soundPrefs.enabled
                            ? 'bg-light-blue border-primary text-on-light-blue'
                            : 'bg-surface border-border text-secondary-text'
                        }`}
                      >
                        {isOn ? 'On' : 'Off'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {testFeedback && (
            <p role="status" className="text-body-sm text-secondary-text">
              {testFeedback}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-background/60 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <button
            id="test-sound-btn"
            type="button"
            onClick={() => handleTest('SUCCESS')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-surface border border-border-strong text-label-md text-deep-navy hover:bg-light-blue hover:border-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
              play_arrow
            </span>
            <span>Test Sound</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="px-4 py-2 rounded-md bg-primary text-on-primary text-label-md font-semibold hover:bg-deep-navy transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
