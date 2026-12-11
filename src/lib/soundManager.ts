export type SoundEventType = 'SUCCESS' | 'NEW_REPORT' | 'STATUS_UPDATE' | 'WARNING';

export interface SoundPreferences {
  enabled: boolean;
  volume: number; // 0 to 100
  events: Record<SoundEventType, boolean>;
}

export const SOUND_PREFS_STORAGE_KEY = 'record_sound_prefs_v1';

export const DEFAULT_SOUND_PREFERENCES: SoundPreferences = {
  enabled: true,
  volume: 40,
  events: {
    SUCCESS: true,
    NEW_REPORT: true,
    STATUS_UPDATE: true,
    WARNING: true,
  },
};

interface ToneStep {
  frequency: number;
  startOffsetSec: number;
  durationSec: number;
  type: OscillatorType;
  gainMultiplier: number;
}

const SOUND_PROFILES: Record<SoundEventType, ToneStep[]> = {
  // Gentle, refined ascending two-note confirmation chime
  SUCCESS: [
    { frequency: 523.25, startOffsetSec: 0, durationSec: 0.11, type: 'sine', gainMultiplier: 0.85 },
    { frequency: 783.99, startOffsetSec: 0.085, durationSec: 0.17, type: 'sine', gainMultiplier: 1.0 },
  ],
  // Subtle two-note coordinator notification
  NEW_REPORT: [
    { frequency: 659.25, startOffsetSec: 0, durationSec: 0.09, type: 'triangle', gainMultiplier: 0.7 },
    { frequency: 987.77, startOffsetSec: 0.09, durationSec: 0.15, type: 'sine', gainMultiplier: 0.9 },
  ],
  // Quiet, restrained status confirmation tone
  STATUS_UPDATE: [
    { frequency: 440.0, startOffsetSec: 0, durationSec: 0.08, type: 'sine', gainMultiplier: 0.7 },
    { frequency: 554.37, startOffsetSec: 0.075, durationSec: 0.13, type: 'sine', gainMultiplier: 0.8 },
  ],
  // Soft, understated warning tone for important failures
  WARNING: [
    { frequency: 293.66, startOffsetSec: 0, durationSec: 0.11, type: 'triangle', gainMultiplier: 0.75 },
    { frequency: 261.63, startOffsetSec: 0.1, durationSec: 0.15, type: 'triangle', gainMultiplier: 0.65 },
  ],
};

export interface AudioContextLike {
  state: 'suspended' | 'running' | 'closed';
  currentTime: number;
  destination: unknown;
  resume: () => Promise<void>;
  close: () => Promise<void>;
  createOscillator: () => {
    type: OscillatorType;
    frequency: { setValueAtTime: (val: number, time: number) => void };
    connect: (dest: unknown) => void;
    start: (time: number) => void;
    stop: (time: number) => void;
    disconnect: () => void;
  };
  createGain: () => {
    gain: {
      setValueAtTime: (val: number, time: number) => void;
      linearRampToValueAtTime: (val: number, time: number) => void;
      exponentialRampToValueAtTime: (val: number, time: number) => void;
    };
    connect: (dest: unknown) => void;
    disconnect: () => void;
  };
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export interface SoundManagerOptions {
  storage?: StorageLike | null;
  createAudioContext?: () => AudioContextLike | null;
  now?: () => number;
  dedupTtlMs?: number;
}

function clampVolume(v: number): number {
  if (!Number.isFinite(v)) return DEFAULT_SOUND_PREFERENCES.volume;
  return Math.max(0, Math.min(100, Math.round(v)));
}

function defaultCreateAudioContext(): AudioContextLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: new () => AudioContextLike;
    webkitAudioContext?: new () => AudioContextLike;
  };
  const Ctor = win.AudioContext || win.webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

export class SoundManager {
  private prefs: SoundPreferences;
  private readonly storage: StorageLike | null;
  private readonly createAudioContext: () => AudioContextLike | null;
  private readonly now: () => number;
  private readonly dedupTtlMs: number;
  private audioCtx: AudioContextLike | null = null;
  private userUnlocked = false;
  private activeNodes: Array<{ stop: (t: number) => void; disconnect: () => void }> = [];
  private recentDedupKeys = new Map<string, number>();
  private listeners = new Set<(prefs: SoundPreferences) => void>();

  constructor(options?: SoundManagerOptions) {
    this.storage =
      options?.storage !== undefined
        ? options.storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    this.createAudioContext = options?.createAudioContext ?? defaultCreateAudioContext;
    this.now = options?.now ?? Date.now;
    this.dedupTtlMs = options?.dedupTtlMs ?? 4000;
    this.prefs = this.loadPreferences();
  }

  private loadPreferences(): SoundPreferences {
    try {
      const raw = this.storage?.getItem(SOUND_PREFS_STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_SOUND_PREFERENCES);
      const parsed = JSON.parse(raw) as Partial<SoundPreferences>;
      return {
        enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
        volume: clampVolume(parsed.volume ?? DEFAULT_SOUND_PREFERENCES.volume),
        events: {
          SUCCESS: parsed.events?.SUCCESS ?? true,
          NEW_REPORT: parsed.events?.NEW_REPORT ?? true,
          STATUS_UPDATE: parsed.events?.STATUS_UPDATE ?? true,
          WARNING: parsed.events?.WARNING ?? true,
        },
      };
    } catch {
      return structuredClone(DEFAULT_SOUND_PREFERENCES);
    }
  }

  private persistPreferences(): void {
    try {
      this.storage?.setItem(SOUND_PREFS_STORAGE_KEY, JSON.stringify(this.prefs));
    } catch {
      // Ignore storage quota/security errors
    }
    for (const listener of this.listeners) {
      listener(this.getPreferences());
    }
  }

  subscribe(listener: (prefs: SoundPreferences) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getPreferences(): SoundPreferences {
    return {
      enabled: this.prefs.enabled,
      volume: this.prefs.volume,
      events: { ...this.prefs.events },
    };
  }

  setEnabled(enabled: boolean): void {
    this.prefs = { ...this.prefs, enabled };
    this.persistPreferences();
  }

  setVolume(volume: number): void {
    this.prefs = { ...this.prefs, volume: clampVolume(volume) };
    this.persistPreferences();
  }

  setEventEnabled(event: SoundEventType, enabled: boolean): void {
    this.prefs = {
      ...this.prefs,
      events: { ...this.prefs.events, [event]: enabled },
    };
    this.persistPreferences();
  }

  setPreferences(next: SoundPreferences): void {
    this.prefs = {
      enabled: Boolean(next.enabled),
      volume: clampVolume(next.volume),
      events: {
        SUCCESS: Boolean(next.events?.SUCCESS),
        NEW_REPORT: Boolean(next.events?.NEW_REPORT),
        STATUS_UPDATE: Boolean(next.events?.STATUS_UPDATE),
        WARNING: Boolean(next.events?.WARNING),
      },
    };
    this.persistPreferences();
  }

  /** Must be called from a user gesture to satisfy browser autoplay policies. */
  unlock(): void {
    this.userUnlocked = true;
    if (!this.audioCtx) {
      this.audioCtx = this.createAudioContext();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  }

  private stopActivePlayback(): void {
    for (const node of this.activeNodes) {
      try {
        node.stop(0);
        node.disconnect();
      } catch {
        // Ignore already-stopped oscillators
      }
    }
    this.activeNodes = [];
  }

  private isDuplicate(dedupKey?: string): boolean {
    if (!dedupKey) return false;
    const current = this.now();
    // Prune expired keys
    for (const [k, ts] of this.recentDedupKeys.entries()) {
      if (current - ts > this.dedupTtlMs) {
        this.recentDedupKeys.delete(k);
      }
    }
    const last = this.recentDedupKeys.get(dedupKey);
    if (last !== undefined && current - last <= this.dedupTtlMs) {
      return true;
    }
    this.recentDedupKeys.set(dedupKey, current);
    return false;
  }

  play(event: SoundEventType, dedupKey?: string, forcePreview = false): boolean {
    if (!forcePreview) {
      if (!this.prefs.enabled || !this.prefs.events[event] || this.prefs.volume <= 0) {
        return false;
      }
    } else if (this.prefs.volume <= 0) {
      return false;
    }

    if (this.isDuplicate(dedupKey)) {
      return false;
    }

    if (forcePreview) {
      this.unlock();
    } else if (!this.userUnlocked && !this.audioCtx) {
      // Respect browser autoplay restrictions before any user interaction
      return false;
    }

    if (!this.audioCtx) {
      this.audioCtx = this.createAudioContext();
    }
    const ctx = this.audioCtx;
    if (!ctx || ctx.state === 'closed') {
      return false;
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    try {
      this.stopActivePlayback();
      const baseTime = ctx.currentTime;
      // Restrained max peak gain (0.16 at 100%) for understated enterprise feel
      const masterGain = (this.prefs.volume / 100) * 0.16;
      const steps = SOUND_PROFILES[event];

      for (const step of steps) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = step.type;
        osc.frequency.setValueAtTime(step.frequency, baseTime + step.startOffsetSec);

        const start = baseTime + step.startOffsetSec;
        const peak = Math.max(0.001, masterGain * step.gainMultiplier);
        const end = start + step.durationSec;

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(peak, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(end + 0.01);
        this.activeNodes.push(osc);
      }
      return true;
    } catch {
      return false;
    }
  }

  dispose(): void {
    this.stopActivePlayback();
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;
  }
}

export const soundManager = new SoundManager();
