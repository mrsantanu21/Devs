import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GeminiService, type GeminiLogEntry } from '../services/geminiService.js';
import { classifyProviderError, GeminiServiceError } from '../services/geminiErrors.js';

const VALID_ANALYSIS_JSON = JSON.stringify({
  category: 'Public Infrastructure',
  urgency: 'High',
  assistantReply: 'I see a damaged streetlight pole from your photo and description.',
  observedFromImage: ['Bent metal pole near sidewalk'],
  uncertainties: ['Exact cross street'],
  safetyNotice: null,
  suggestedTitle: 'Damaged Streetlight Pole on Sidewalk',
  suggestedSummary: 'Reporter described a damaged streetlight; photo shows a bent metal pole.',
  detectedLocation: '',
  components: [
    {
      id: 'location',
      type: 'location_confirmation',
      registryName: 'LocationConfirmationCard',
      question: 'Where is the pole located?',
      optional: true,
    },
    {
      id: 'risk',
      type: 'safety_risk_cards',
      registryName: 'SafetyRiskCards',
      question: 'Are any wires exposed?',
      optional: false,
      options: [
        { id: 'yes', label: 'Yes — Exposed wires', description: 'Live hazard present' },
        { id: 'no', label: 'No — Structural lean only', description: 'No visible wires' },
      ],
    },
  ],
});

const FAST_RETRY = {
  maxAttempts: 3,
  initialDelayMs: 1,
  maxDelayMs: 10,
  jitterRatio: 0,
  timeoutMs: 200,
  sleep: async () => {},
  random: () => 0.5,
};

test('GeminiService reliability, retries, error classification, circuit breaker, and redaction', async (t) => {
  await t.test('1. Successful text generation', async () => {
    const logs: GeminiLogEntry[] = [];
    const svc = new GeminiService({
      apiKey: 'AIzaTestFakeKey0000000000000',
      retryPolicy: FAST_RETRY,
      logger: (e) => logs.push(e),
      clientFactory: () => ({
        models: {
          generateContent: async () => ({ text: 'Hello from Gemini' }),
        },
      }),
    });

    const out = await svc.generateText('Say hello');
    assert.equal(out, 'Hello from Gemini');
    assert.equal(logs.at(-1)?.outcome, 'success');
    assert.equal(logs.at(-1)?.attempt, 1);
  });

  await t.test('2. Successful multimodal analysis sends image inlineData and validates Zod output', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gemini-mm-'));
    try {
      const imgBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
      fs.writeFileSync(path.join(tmpDir, 'photo.png'), imgBytes);

      let capturedContents: unknown = null;
      const svc = new GeminiService({
        apiKey: 'AIzaTestFakeKey0000000000000',
        retryPolicy: FAST_RETRY,
        logger: () => {},
        clientFactory: () => ({
          models: {
            generateContent: async (params) => {
              capturedContents = params.contents;
              return { text: VALID_ANALYSIS_JSON };
            },
          },
        }),
      });

      const res = await svc.analyzeIncident({
        description: 'Broken streetlight pole',
        uploadsDir: tmpDir,
        attachments: [
          {
            id: 'att-1',
            incidentId: null,
            originalName: 'photo.png',
            storedFilename: 'photo.png',
            mimeType: 'image/png',
            sizeBytes: imgBytes.length,
            isImage: true,
            createdAt: new Date().toISOString(),
          },
        ],
      });

      assert.equal(res.source, 'gemini');
      assert.equal(res.observedFromImage[0], 'Bent metal pole near sidewalk');
      assert.ok(Array.isArray(capturedContents));
      const parts = capturedContents as Array<unknown>;
      assert.equal(parts.length, 2);
      assert.deepEqual(parts[1], {
        inlineData: { data: imgBytes.toString('base64'), mimeType: 'image/png' },
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('3. Missing API key throws GEMINI_NOT_CONFIGURED without calling SDK', async () => {
    const orig = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      let called = false;
      const svc = new GeminiService({
        apiKey: '',
        logger: () => {},
        clientFactory: () => ({
          models: {
            generateContent: async () => {
              called = true;
              return { text: 'ok' };
            },
          },
        }),
      });

      await assert.rejects(
        () => svc.generateText('hi'),
        (err: unknown) =>
          err instanceof GeminiServiceError &&
          err.code === 'GEMINI_NOT_CONFIGURED' &&
          err.statusCode === 503 &&
          err.retryable === false,
      );
      assert.equal(called, false);
    } finally {
      if (orig !== undefined) process.env.GEMINI_API_KEY = orig;
    }
  });

  await t.test('4 & 9. Invalid API key / auth failure fails immediately without retry', async () => {
    let calls = 0;
    const svc = new GeminiService({
      apiKey: 'AIzaBadKey123456789012345',
      retryPolicy: FAST_RETRY,
      logger: () => {},
      clientFactory: () => ({
        models: {
          generateContent: async () => {
            calls += 1;
            const err = new Error('API_KEY_INVALID: AIzaBadKey123456789012345') as Error & {
              status: number;
            };
            err.status = 401;
            throw err;
          },
        },
      }),
    });

    await assert.rejects(
      () => svc.generateText('test'),
      (err: unknown) =>
        err instanceof GeminiServiceError &&
        err.code === 'GEMINI_AUTHENTICATION_FAILED' &&
        err.retryable === false &&
        err.attempts === 1,
    );
    assert.equal(calls, 1);
  });

  await t.test('5. Temporary network failure followed by successful retry', async () => {
    let calls = 0;
    const svc = new GeminiService({
      apiKey: 'AIzaTestFakeKey0000000000000',
      retryPolicy: FAST_RETRY,
      logger: () => {},
      clientFactory: () => ({
        models: {
          generateContent: async () => {
            calls += 1;
            if (calls === 1) {
              const err = new Error('socket hang up') as Error & { code: string };
              err.code = 'ECONNRESET';
              throw err;
            }
            return { text: 'Recovered!' };
          },
        },
      }),
    });

    const out = await svc.generateText('test');
    assert.equal(out, 'Recovered!');
    assert.equal(calls, 2);
  });

  await t.test('6. Three consecutive network failures throw GEMINI_NETWORK_ERROR after 3 attempts', async () => {
    let calls = 0;
    const svc = new GeminiService({
      apiKey: 'AIzaTestFakeKey0000000000000',
      retryPolicy: FAST_RETRY,
      logger: () => {},
      clientFactory: () => ({
        models: {
          generateContent: async () => {
            calls += 1;
            const err = new Error('DNS failed') as Error & { code: string };
            err.code = 'ENOTFOUND';
            throw err;
          },
        },
      }),
    });

    await assert.rejects(
      () => svc.generateText('test'),
      (err: unknown) =>
        err instanceof GeminiServiceError &&
        err.code === 'GEMINI_NETWORK_ERROR' &&
        err.attempts === 3,
    );
    assert.equal(calls, 3);
  });

  await t.test('7. Request timeout throws GEMINI_TIMEOUT after retries', async () => {
    let calls = 0;
    const svc = new GeminiService({
      apiKey: 'AIzaTestFakeKey0000000000000',
      retryPolicy: { ...FAST_RETRY, maxAttempts: 2, timeoutMs: 15 },
      logger: () => {},
      clientFactory: () => ({
        models: {
          generateContent: async () => {
            calls += 1;
            await new Promise((r) => setTimeout(r, 80));
            return { text: 'too late' };
          },
        },
      }),
    });

    await assert.rejects(
      () => svc.generateText('test'),
      (err: unknown) =>
        err instanceof GeminiServiceError &&
        err.code === 'GEMINI_TIMEOUT' &&
        err.attempts === 2,
    );
    assert.equal(calls, 2);
  });

  await t.test('8. Temporary 503 provider error followed by successful retry', async () => {
    let calls = 0;
    const svc = new GeminiService({
      apiKey: 'AIzaTestFakeKey0000000000000',
      retryPolicy: FAST_RETRY,
      logger: () => {},
      clientFactory: () => ({
        models: {
          generateContent: async () => {
            calls += 1;
            if (calls === 1) {
              const err = new Error('Service Unavailable') as Error & { status: number };
              err.status = 503;
              throw err;
            }
            return { text: 'Back online' };
          },
        },
      }),
    });

    const out = await svc.generateText('test');
    assert.equal(out, 'Back online');
    assert.equal(calls, 2);
  });

  await t.test('10. Quota exhaustion does not retry repeatedly', async () => {
    let calls = 0;
    const svc = new GeminiService({
      apiKey: 'AIzaTestFakeKey0000000000000',
      retryPolicy: FAST_RETRY,
      logger: () => {},
      clientFactory: () => ({
        models: {
          generateContent: async () => {
            calls += 1;
            const err = new Error('RESOURCE_EXHAUSTED: exceeded your current quota') as Error & {
              status: number;
            };
            err.status = 429;
            throw err;
          },
        },
      }),
    });

    await assert.rejects(
      () => svc.generateText('test'),
      (err: unknown) =>
        err instanceof GeminiServiceError &&
        err.code === 'GEMINI_QUOTA_EXCEEDED' &&
        err.retryable === false &&
        err.attempts === 1,
    );
    assert.equal(calls, 1);
  });

  await t.test('11. Temporary 429 rate-limit respects Retry-After', async () => {
    let calls = 0;
    const svc = new GeminiService({
      apiKey: 'AIzaTestFakeKey0000000000000',
      retryPolicy: { ...FAST_RETRY, maxDelayMs: 50 },
      logger: () => {},
      clientFactory: () => ({
        models: {
          generateContent: async () => {
            calls += 1;
            if (calls === 1) {
              const err = new Error('Too many requests') as Error & {
                status: number;
                headers: Record<string, string>;
              };
              err.status = 429;
              err.headers = { 'retry-after': '0.001' };
              throw err;
            }
            return { text: 'Allowed after wait' };
          },
        },
      }),
    });

    const out = await svc.generateText('test');
    assert.equal(out, 'Allowed after wait');
    assert.equal(calls, 2);
  });

  await t.test('12 & 13. Malformed JSON and Zod validation failure throw GEMINI_INVALID_RESPONSE without retry', async () => {
    let malformedCalls = 0;
    const svcBadJson = new GeminiService({
      apiKey: 'AIzaTestFakeKey0000000000000',
      retryPolicy: FAST_RETRY,
      logger: () => {},
      clientFactory: () => ({
        models: {
          generateContent: async () => {
            malformedCalls += 1;
            return { text: '{not valid json' };
          },
        },
      }),
    });

    await assert.rejects(
      () => svcBadJson.analyzeIncident({ description: 'test issue', uploadsDir: os.tmpdir() }),
      (err: unknown) =>
        err instanceof GeminiServiceError &&
        err.code === 'GEMINI_INVALID_RESPONSE' &&
        err.attempts === 1,
    );
    assert.equal(malformedCalls, 1);

    let zodCalls = 0;
    const svcBadZod = new GeminiService({
      apiKey: 'AIzaTestFakeKey0000000000000',
      retryPolicy: FAST_RETRY,
      logger: () => {},
      clientFactory: () => ({
        models: {
          generateContent: async () => {
            zodCalls += 1;
            return { text: JSON.stringify({ category: 'Road' }) }; // missing required fields
          },
        },
      }),
    });

    await assert.rejects(
      () => svcBadZod.analyzeIncident({ description: 'test issue', uploadsDir: os.tmpdir() }),
      (err: unknown) =>
        err instanceof GeminiServiceError &&
        err.code === 'GEMINI_INVALID_RESPONSE' &&
        err.attempts === 1,
    );
    assert.equal(zodCalls, 1);
  });

  await t.test('14 & 15. Circuit breaker opens after 5 failures and recovers after timeout', async () => {
    let clock = 1000;
    let shouldFail = true;
    let sdkCalls = 0;

    const svc = new GeminiService({
      apiKey: 'AIzaTestFakeKey0000000000000',
      retryPolicy: { ...FAST_RETRY, maxAttempts: 1 },
      failureThreshold: 5,
      recoveryTimeoutMs: 30000,
      now: () => clock,
      logger: () => {},
      clientFactory: () => ({
        models: {
          generateContent: async () => {
            sdkCalls += 1;
            if (shouldFail) {
              const err = new Error('Provider down') as Error & { status: number };
              err.status = 503;
              throw err;
            }
            return { text: 'Recovered service' };
          },
        },
      }),
    });

    // 5 consecutive transient failures -> OPEN
    for (let i = 0; i < 5; i++) {
      await assert.rejects(() => svc.generateText('ping'));
    }
    assert.equal(svc.getCircuitState(), 'OPEN');
    assert.equal(sdkCalls, 5);

    // Next call while OPEN is blocked immediately without calling SDK
    await assert.rejects(
      () => svc.generateText('blocked'),
      (err: unknown) =>
        err instanceof GeminiServiceError && err.code === 'GEMINI_PROVIDER_UNAVAILABLE',
    );
    assert.equal(sdkCalls, 5);

    // Advance clock past recoveryTimeoutMs -> HALF_OPEN -> probe succeeds -> CLOSED
    clock += 31000;
    assert.equal(svc.getCircuitState(), 'HALF_OPEN');
    shouldFail = false;
    const recovered = await svc.generateText('probe');
    assert.equal(recovered, 'Recovered service');
    assert.equal(svc.getCircuitState(), 'CLOSED');
    assert.equal(sdkCalls, 6);
  });

  await t.test('17. Secret redaction in logs and public error messages', async () => {
    const logs: GeminiLogEntry[] = [];
    const secretKey = 'AIzaSuperSecretHackathonKey987654';
    const svc = new GeminiService({
      apiKey: secretKey,
      retryPolicy: FAST_RETRY,
      logger: (e) => logs.push(e),
      clientFactory: () => ({
        models: {
          generateContent: async () => {
            const err = new Error(`Failed with key=${secretKey} and Bearer tok_123`) as Error & {
              status: number;
            };
            err.status = 401;
            throw err;
          },
        },
      }),
    });

    let caught: GeminiServiceError | null = null;
    try {
      await svc.generateText('test');
    } catch (e) {
      caught = e as GeminiServiceError;
    }

    assert.ok(caught);
    assert.equal(caught.userMessage.includes(secretKey), false);
    assert.equal(caught.internalCause?.includes(secretKey), false);
    const serializedLogs = JSON.stringify(logs);
    assert.equal(serializedLogs.includes(secretKey), false);
    assert.equal(serializedLogs.includes('tok_123'), false);
  });

  await t.test('18. classifyProviderError consistently preserves attempts across all branches', () => {
    const netErr = Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' });
    const classifiedNet = classifyProviderError(netErr, 3);
    assert.equal(classifiedNet.code, 'GEMINI_NETWORK_ERROR');
    assert.equal(classifiedNet.attempts, 3);

    const defaultAttempts = classifyProviderError(new Error('unexpected'));
    assert.equal(defaultAttempts.code, 'GEMINI_INTERNAL_ERROR');
    assert.equal(defaultAttempts.attempts, 1);

    const preserved = classifyProviderError(classifiedNet);
    assert.equal(preserved.attempts, 3);
  });

  await t.test('19. analyzeIncident passes categoryOverride to Gemini and returns validated components', async () => {
    let seenPrompt = '';
    const svc = new GeminiService({
      apiKey: 'AIzaTestFakeKey0000000000000',
      retryPolicy: FAST_RETRY,
      logger: () => {},
      clientFactory: () => ({
        models: {
          generateContent: async (params) => {
            seenPrompt = typeof params.contents === 'string' ? params.contents : '';
            return {
              text: JSON.stringify({
                category: 'Health & Environment',
                urgency: 'High',
                assistantReply: 'Tailored to Health & Environment.',
                observedFromImage: [],
                uncertainties: ['Exposure duration'],
                safetyNotice: {
                  severity: 'danger',
                  title: 'Health Notice',
                  body: 'Record does not provide medical diagnoses.',
                },
                suggestedTitle: 'Chemical Odor Health Concern',
                suggestedSummary: 'Reported chemical odor causing dizziness.',
                detectedLocation: 'East Block',
                components: [
                  {
                    id: 'location_confirmation',
                    type: 'location_confirmation',
                    registryName: 'LocationConfirmationCard',
                    question: 'Confirm affected building',
                    optional: false,
                  },
                ],
              }),
            };
          },
        },
      }),
    });

    const out = await svc.analyzeIncident({
      description: 'Strange smell near east block',
      categoryOverride: 'Health & Environment',
      uploadsDir: '.',
    });

    assert.equal(seenPrompt.includes('Health & Environment'), true);
    assert.equal(out.category, 'Health & Environment');
    assert.equal(out.components[0]?.id, 'location_confirmation');
  });

  await t.test('20. analyzeIncident forwards multiple images as inlineData and handles empty observations + visibleHazards', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'record-multi-img-'));
    const img1 = 'img1.png';
    const img2 = 'img2.jpg';
    fs.writeFileSync(path.join(tmpDir, img1), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    fs.writeFileSync(path.join(tmpDir, img2), Buffer.from([0xff, 0xd8, 0xff, 0xe0]));

    let capturedParts: unknown[] = [];
    try {
      const svc = new GeminiService({
        apiKey: 'AIzaTestFakeKey0000000000000',
        retryPolicy: FAST_RETRY,
        logger: () => {},
        clientFactory: () => ({
          models: {
            generateContent: async (params) => {
              capturedParts = Array.isArray(params.contents) ? params.contents : [params.contents];
              return {
                text: JSON.stringify({
                  category: 'Road Safety',
                  urgency: 'High',
                  assistantReply: 'Analyzed two attached images.',
                  observedFromImage: [],
                  visibleHazards: ['Potential roadway obstruction'],
                  evidenceSummary: 'Two images were inspected; details remain unclear.',
                  uncertainties: ['Image resolution is low'],
                  safetyNotice: null,
                  suggestedTitle: 'Road Obstruction Report',
                  suggestedSummary: 'Reported road obstruction with two attached photos.',
                  detectedLocation: '',
                  components: [
                    {
                      id: 'lane_status',
                      type: 'single_choice_chips',
                      registryName: 'SingleChoiceChips',
                      question: 'Is the lane blocked?',
                      optional: false,
                      options: [
                        { id: 'yes', label: 'Yes' },
                        { id: 'no', label: 'No' },
                      ],
                    },
                  ],
                }),
              };
            },
          },
        }),
      });

      const res = await svc.analyzeIncident({
        description: 'Blocked road with two photos',
        uploadsDir: tmpDir,
        attachments: [
          {
            id: 'att-1',
            incidentId: null,
            originalName: img1,
            storedFilename: img1,
            mimeType: 'image/png',
            sizeBytes: 8,
            isImage: true,
            createdAt: new Date().toISOString(),
          },
          {
            id: 'att-2',
            incidentId: null,
            originalName: img2,
            storedFilename: img2,
            mimeType: 'image/jpeg',
            sizeBytes: 4,
            isImage: true,
            createdAt: new Date().toISOString(),
          },
        ],
      });

      // 1 text prompt + 2 inlineData image parts
      assert.equal(capturedParts.length, 3);
      assert.deepEqual(res.observedFromImage, []);
      assert.deepEqual(res.visibleHazards, ['Potential roadway obstruction']);
      assert.equal(res.evidenceSummary, 'Two images were inspected; details remain unclear.');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
