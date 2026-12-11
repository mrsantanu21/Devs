import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SOUND_PREFERENCES,
  SOUND_PREFS_STORAGE_KEY,
  SoundManager,
  type AudioContextLike,
  type StorageLike,
} from '../../src/lib/soundManager.js';

function createMockStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

function createMockAudioContext() {
  const createdOscillators: Array<{
    type: OscillatorType;
    frequencies: number[];
    started: boolean;
    stopped: boolean;
    disconnected: boolean;
  }> = [];
  let closed = false;

  const ctx: AudioContextLike = {
    state: 'running',
    currentTime: 0,
    destination: {},
    resume: async () => {},
    close: async () => {
      closed = true;
      ctx.state = 'closed';
    },
    createOscillator: () => {
      const record = {
        type: 'sine' as OscillatorType,
        frequencies: [] as number[],
        started: false,
        stopped: false,
        disconnected: false,
      };
      createdOscillators.push(record);
      return {
        set type(t: OscillatorType) {
          record.type = t;
        },
        get type() {
          return record.type;
        },
        frequency: {
          setValueAtTime: (val: number) => {
            record.frequencies.push(val);
          },
        },
        connect: () => {},
        start: () => {
          record.started = true;
        },
        stop: () => {
          record.stopped = true;
        },
        disconnect: () => {
          record.disconnected = true;
        },
      };
    },
    createGain: () => ({
      gain: {
        setValueAtTime: () => {},
        linearRampToValueAtTime: () => {},
        exponentialRampToValueAtTime: () => {},
      },
      connect: () => {},
      disconnect: () => {},
    }),
  };

  return {
    ctx,
    createdOscillators,
    isClosed: () => closed,
  };
}

test('SoundManager preferences, autoplay, dedup, overlap, and cleanup', async (t) => {
  await t.test('Initializes with default preferences (enabled: true, volume: 40) and persists updates', () => {
    const storage = createMockStorage();
    const mgr = new SoundManager({ storage, createAudioContext: () => null });

    assert.deepEqual(mgr.getPreferences(), DEFAULT_SOUND_PREFERENCES);
    assert.equal(mgr.getPreferences().volume, 40);

    mgr.setVolume(135); // clamped to 100
    assert.equal(mgr.getPreferences().volume, 100);
    mgr.setVolume(-10); // clamped to 0
    assert.equal(mgr.getPreferences().volume, 0);
    mgr.setVolume(65);
    mgr.setEnabled(false);
    mgr.setEventEnabled('WARNING', false);

    // Reload from storage into a fresh instance
    const mgr2 = new SoundManager({ storage, createAudioContext: () => null });
    const loaded = mgr2.getPreferences();
    assert.equal(loaded.enabled, false);
    assert.equal(loaded.volume, 65);
    assert.equal(loaded.events.WARNING, false);
    assert.equal(loaded.events.SUCCESS, true);
    assert.ok(storage.getItem(SOUND_PREFS_STORAGE_KEY));
  });

  await t.test('Respects autoplay restrictions until user interaction unlock() and handles missing AudioContext', () => {
    const mock = createMockAudioContext();
    const mgr = new SoundManager({
      storage: createMockStorage(),
      createAudioContext: () => mock.ctx,
    });

    // Before unlock(): blocked cleanly
    assert.equal(mgr.play('SUCCESS', 'k1'), false);
    assert.equal(mock.createdOscillators.length, 0);

    // After unlock(): plays
    mgr.unlock();
    assert.equal(mgr.play('SUCCESS', 'k2'), true);
    assert.equal(mock.createdOscillators.length, 2);

    // Missing AudioContext fails gracefully without throwing
    const noAudioMgr = new SoundManager({
      storage: createMockStorage(),
      createAudioContext: () => null,
    });
    noAudioMgr.unlock();
    assert.equal(noAudioMgr.play('SUCCESS'), false);
  });

  await t.test('Creates distinct sound profiles for SUCCESS, NEW_REPORT, STATUS_UPDATE, WARNING', () => {
    const mock = createMockAudioContext();
    const mgr = new SoundManager({
      storage: createMockStorage(),
      createAudioContext: () => mock.ctx,
    });
    mgr.unlock();

    mgr.play('SUCCESS');
    const successFreqs = mock.createdOscillators.slice(-2).flatMap((o) => o.frequencies);
    mgr.play('NEW_REPORT');
    const newReportFreqs = mock.createdOscillators.slice(-2).flatMap((o) => o.frequencies);
    mgr.play('STATUS_UPDATE');
    const statusFreqs = mock.createdOscillators.slice(-2).flatMap((o) => o.frequencies);
    mgr.play('WARNING');
    const warningFreqs = mock.createdOscillators.slice(-2).flatMap((o) => o.frequencies);

    assert.notDeepEqual(successFreqs, newReportFreqs);
    assert.notDeepEqual(successFreqs, statusFreqs);
    assert.notDeepEqual(successFreqs, warningFreqs);
    assert.notDeepEqual(newReportFreqs, warningFreqs);
  });

  await t.test('Prevents duplicate sounds via dedupKey and stops overlapping playback', () => {
    let clock = 1000;
    const mock = createMockAudioContext();
    const mgr = new SoundManager({
      storage: createMockStorage(),
      createAudioContext: () => mock.ctx,
      now: () => clock,
      dedupTtlMs: 4000,
    });
    mgr.unlock();

    // First play
    assert.equal(mgr.play('SUCCESS', 'submit:REC-2026-1000'), true);
    assert.equal(mock.createdOscillators.length, 2);

    // Duplicate play within TTL -> suppressed
    clock += 500;
    assert.equal(mgr.play('SUCCESS', 'submit:REC-2026-1000'), false);
    assert.equal(mock.createdOscillators.length, 2);

    // Different event stops previous overlapping oscillators before starting new ones
    assert.equal(mgr.play('STATUS_UPDATE', 'status:1'), true);
    assert.equal(mock.createdOscillators[0].stopped, true);
    assert.equal(mock.createdOscillators[0].disconnected, true);
    assert.equal(mock.createdOscillators.length, 4);

    // After TTL expires, same dedupKey can play again
    clock += 5000;
    assert.equal(mgr.play('SUCCESS', 'submit:REC-2026-1000'), true);

    mgr.dispose();
    assert.equal(mock.isClosed(), true);
  });
});
