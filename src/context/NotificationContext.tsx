import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getSoundPreferencesApi, updateSoundPreferencesApi } from '../lib/api';
import {
  soundManager,
  type SoundEventType,
  type SoundPreferences,
} from '../lib/soundManager';

export interface AppNotification {
  id: string;
  type: SoundEventType;
  title: string;
  message: string;
  createdAt: number;
}

export interface NotifyPayload {
  type: SoundEventType;
  title: string;
  message: string;
  dedupKey?: string;
  silent?: boolean;
}

interface NotificationContextValue {
  notifications: AppNotification[];
  notify: (payload: NotifyPayload) => void;
  dismissNotification: (id: string) => void;
  soundPrefs: SoundPreferences;
  setSoundEnabled: (enabled: boolean) => void;
  setSoundVolume: (volume: number) => void;
  setEventSoundEnabled: (event: SoundEventType, enabled: boolean) => void;
  testSound: (event?: SoundEventType) => boolean;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [soundPrefs, setSoundPrefs] = useState<SoundPreferences>(() =>
    soundManager.getPreferences(),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const recentKeysRef = useRef(new Map<string, number>());
  const timersRef = useRef(new Map<string, number>());
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    const unsubscribe = soundManager.subscribe((next) => setSoundPrefs(next));
    const handleUnlock = () => {
      soundManager.unlock();
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true, once: true });
    window.addEventListener('keydown', handleUnlock, { passive: true, once: true });

    // Load coordinator-configured global sound settings for all users
    getSoundPreferencesApi()
      .then((serverPrefs) => {
        if (active) {
          soundManager.setPreferences(serverPrefs);
        }
      })
      .catch(() => {
        // Keep local/default preferences if server is unreachable
      });

    const timers = timersRef.current;
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  const dismissNotification = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const notify = useCallback(
    (payload: NotifyPayload) => {
      const now = Date.now();
      if (payload.dedupKey) {
        const last = recentKeysRef.current.get(payload.dedupKey);
        if (last !== undefined && now - last < 4000) {
          return;
        }
        recentKeysRef.current.set(payload.dedupKey, now);
      }

      if (!payload.silent) {
        soundManager.play(payload.type, payload.dedupKey);
      }

      const id = `notif-${now}-${Math.random().toString(36).slice(2, 7)}`;
      const item: AppNotification = {
        id,
        type: payload.type,
        title: payload.title,
        message: payload.message,
        createdAt: now,
      };

      setNotifications((prev) => [item, ...prev].slice(0, 4));

      const timer = window.setTimeout(() => {
        dismissNotification(id);
      }, 4500);
      timersRef.current.set(id, timer);
    },
    [dismissNotification],
  );

  const persistGlobalPreferences = useCallback(
    (nextPrefs: SoundPreferences, debounceMs = 0) => {
      let coordinatorCode = '';
      try {
        coordinatorCode = sessionStorage.getItem('record_coordinator_code_v1') || '';
      } catch {
        coordinatorCode = '';
      }
      if (!coordinatorCode) return;

      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      const runSave = () => {
        updateSoundPreferencesApi(nextPrefs, coordinatorCode).catch((err) => {
          notify({
            type: 'WARNING',
            title: 'Sound Settings Not Saved',
            message: (err as Error).message || 'Could not save global sound preferences.',
            dedupKey: 'sound_save_err',
          });
        });
      };

      if (debounceMs > 0) {
        saveTimerRef.current = window.setTimeout(runSave, debounceMs);
      } else {
        runSave();
      }
    },
    [notify],
  );

  const setSoundEnabled = useCallback(
    (enabled: boolean) => {
      soundManager.setEnabled(enabled);
      persistGlobalPreferences(soundManager.getPreferences());
    },
    [persistGlobalPreferences],
  );

  const setSoundVolume = useCallback(
    (volume: number) => {
      soundManager.setVolume(volume);
      persistGlobalPreferences(soundManager.getPreferences(), 150);
    },
    [persistGlobalPreferences],
  );

  const setEventSoundEnabled = useCallback(
    (event: SoundEventType, enabled: boolean) => {
      soundManager.setEventEnabled(event, enabled);
      persistGlobalPreferences(soundManager.getPreferences());
    },
    [persistGlobalPreferences],
  );

  const testSound = useCallback((event: SoundEventType = 'SUCCESS') => {
    return soundManager.play(event, undefined, true);
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        notify,
        dismissNotification,
        soundPrefs,
        setSoundEnabled,
        setSoundVolume,
        setEventSoundEnabled,
        testSound,
        settingsOpen,
        setSettingsOpen,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
}
