import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoiceCapture, mapVoiceErrorMessage } from '../../src/lib/voiceAndGeo.js';
import { validateUploadSelection } from '../../src/lib/uploadValidation.js';

test('Voice: maps browser error codes to user-friendly messages without raw codes', () => {
  assert.equal(
    mapVoiceErrorMessage('not-allowed'),
    'Microphone permission was denied. Allow microphone access in browser settings.',
  );
  assert.equal(
    mapVoiceErrorMessage('no-speech'),
    'No speech was detected. Please try speaking again.',
  );
  assert.equal(
    mapVoiceErrorMessage('audio-capture'),
    'No working microphone was found. Check your microphone connection.',
  );
  assert.equal(
    mapVoiceErrorMessage('network'),
    'Speech recognition could not connect. Check your internet connection and try again.',
  );
  const unknown = mapVoiceErrorMessage('aborted');
  assert.equal(unknown.includes('aborted'), false);
});

test('Voice: insecure LAN HTTP context displays HTTPS/localhost guidance without starting recognition', () => {
  let constructed = 0;
  class FakeRec {
    lang = 'en-US';
    interimResults = false;
    maxAlternatives = 1;
    onresult = null;
    onerror = null;
    onend = null;
    constructor() {
      constructed += 1;
    }
    start() {}
    stop() {}
  }

  const controller = createVoiceCapture({
    SpeechRecognition: FakeRec,
    isSecureContext: false,
  });

  const errors: string[] = [];
  let ended = false;
  controller.start(
    () => {},
    (msg) => errors.push(msg),
    () => {
      ended = true;
    },
  );

  assert.equal(constructed, 0);
  assert.equal(ended, true);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /HTTPS or localhost/i);
});

test('Voice: unsupported browser displays typing fallback message', () => {
  const controller = createVoiceCapture({ isSecureContext: true });
  assert.equal(controller.supported, false);

  const errors: string[] = [];
  let ended = false;
  controller.start(
    () => {},
    (msg) => errors.push(msg),
    () => {
      ended = true;
    },
  );

  assert.equal(ended, true);
  assert.equal(errors[0], 'Voice input is not supported in this browser. You can type instead.');
});

test('Voice: stops existing active recognition instance before restarting and handles unexpected end', () => {
  const instances: Array<{
    started: number;
    stopped: number;
    onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
    onerror: ((e: { error: string }) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
  }> = [];

  class FakeRec {
    lang = 'en-US';
    interimResults = false;
    maxAlternatives = 1;
    started = 0;
    stopped = 0;
    onresult = null;
    onerror = null;
    onend = null;
    constructor() {
      instances.push(this);
    }
    start() {
      this.started += 1;
    }
    stop() {
      this.stopped += 1;
    }
  }

  const controller = createVoiceCapture({
    SpeechRecognition: FakeRec,
    isSecureContext: true,
  });

  const transcripts: string[] = [];
  const errors: string[] = [];
  let endCount = 0;

  controller.start(
    (t) => transcripts.push(t),
    (e) => errors.push(e),
    () => {
      endCount += 1;
    },
  );
  assert.equal(instances.length, 1);
  assert.equal(instances[0].started, 1);

  // Starting again while first is active must stop first instance before creating second
  controller.start(
    (t) => transcripts.push(t),
    (e) => errors.push(e),
    () => {
      endCount += 1;
    },
  );
  assert.equal(instances.length, 2);
  assert.equal(instances[0].stopped, 1);
  assert.equal(instances[1].started, 1);

  // Simulated speech + error + unexpected end on active instance
  instances[1].onresult?.({ results: [[{ transcript: 'Broken light' }]] });
  instances[1].onerror?.({ error: 'no-speech' });
  instances[1].onend?.();

  assert.deepEqual(transcripts, ['Broken light']);
  assert.deepEqual(errors, ['No speech was detected. Please try speaking again.']);
  assert.equal(endCount, 1);
});

test('Uploads: accepts supported image types, rejects unsupported image types, and preserves doc support', () => {
  const fakeFile = (name: string, type: string, size = 1024) =>
    ({ name, type, size }) as unknown as File;

  const imgResult = validateUploadSelection(
    [
      fakeFile('a.jpg', 'image/jpeg'),
      fakeFile('b.png', 'image/png'),
      fakeFile('c.webp', 'image/webp'),
      fakeFile('d.gif', 'image/gif'),
      fakeFile('bad.svg', 'image/svg+xml'),
      fakeFile('bad2.bmp', 'image/bmp'),
    ],
    [],
    true,
  );
  assert.deepEqual(
    imgResult.validFiles.map((f) => f.name),
    ['a.jpg', 'b.png', 'c.webp', 'd.gif'],
  );
  assert.equal(imgResult.warnings.length, 2);

  const docResult = validateUploadSelection(
    [
      fakeFile('report.pdf', 'application/pdf'),
      fakeFile('notes.txt', 'text/plain'),
      fakeFile('bad.svg', 'image/svg+xml'),
    ],
    [],
    false,
  );
  assert.deepEqual(
    docResult.validFiles.map((f) => f.name),
    ['report.pdf', 'notes.txt'],
  );
  assert.equal(docResult.warnings.length, 1);
});
