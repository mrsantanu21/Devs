import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createDatabase } from '../db.js';
import { createApp, getCoordinatorAccessCode } from '../app.js';

function startTestServer(existingTmpDir?: string) {
  const tmpDir = existingTmpDir || fs.mkdtempSync(path.join(os.tmpdir(), 'record-test-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const uploadsDir = path.join(tmpDir, 'uploads');
  const db = createDatabase(dbPath);
  const app = createApp({ db, uploadsDir });

  return new Promise<{
    tmpDir: string;
    baseUrl: string;
    close: (cleanup?: boolean) => Promise<void>;
  }>((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({
        tmpDir,
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: (cleanup = true) =>
          new Promise<void>((res) => {
            server.close(() => {
              db.close();
              if (cleanup) {
                fs.rmSync(tmpDir, { recursive: true, force: true });
              }
              res();
            });
          }),
      });
    });
  });
}

test('Record real failure handling, authorization, attachments, and SQLite persistence', async (t) => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const srv = await startTestServer();
  let trackingCode = '';
  let attachmentId = '';

  t.after(async () => {
    if (originalKey !== undefined) {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  await t.test('GET /api/health reports geminiConfigured: false when key is missing', async () => {
    const res = await fetch(`${srv.baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; geminiConfigured: boolean };
    assert.equal(body.ok, true);
    assert.equal(body.geminiConfigured, false);
  });

  await t.test('POST /api/ai/analyze returns 503 GEMINI_UNAVAILABLE when API key is missing (no fake AI)', async () => {
    const res = await fetch(`${srv.baseUrl}/api/ai/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: 'A water pipe burst on 5th Street.' }),
    });
    assert.equal(res.status, 503);
    const body = (await res.json()) as { code: string; manualFallbackAvailable: boolean };
    assert.equal(body.code, 'GEMINI_UNAVAILABLE');
    assert.equal(body.manualFallbackAvailable, true);
  });

  await t.test('POST /api/ai/analyze rejects invalid short input with 400', async () => {
    const res = await fetch(`${srv.baseUrl}/api/ai/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: 'hi' }),
    });
    assert.equal(res.status, 400);
  });

  await t.test('POST /api/uploads validates format and stores real file', async () => {
    const badForm = new FormData();
    badForm.append('file', new Blob(['#!/bin/sh'], { type: 'application/x-sh' }), 'evil.sh');
    const badRes = await fetch(`${srv.baseUrl}/api/uploads`, { method: 'POST', body: badForm });
    assert.equal(badRes.status, 400);

    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const okForm = new FormData();
    okForm.append('file', new Blob([pngBytes], { type: 'image/png' }), 'pothole.png');
    const okRes = await fetch(`${srv.baseUrl}/api/uploads`, { method: 'POST', body: okForm });
    assert.equal(okRes.status, 201);
    const att = (await okRes.json()) as { id: string; url: string; isImage: boolean };
    attachmentId = att.id;
    assert.equal(att.isImage, true);
    assert.equal(att.url, `/api/attachments/${att.id}`);
  });

  await t.test('Manual submission, attachment authorization, coordinator auth, and unknown code 404', async () => {
    // Unknown tracking reference returns 404
    const missingRes = await fetch(`${srv.baseUrl}/api/incidents/REC-9999-0000`);
    assert.equal(missingRes.status, 404);

    // Invalid report payload returns 400
    const badReport = await fetch(`${srv.baseUrl}/api/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'x' }),
    });
    assert.equal(badReport.status, 400);

    // Valid manual report submission with attachmentId
    const createRes = await fetch(`${srv.baseUrl}/api/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Water Pipe Burst on 5th Street',
        category: 'Public Infrastructure',
        originalDescription: 'Water is pooling near the 5th Street crosswalk.',
        aiSummary: 'Water pipe burst reported near 5th Street crosswalk.',
        location: '5th Street Crosswalk',
        attachmentIds: [attachmentId],
        aiSource: 'manual',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { id: string; trackingCode: string };
    trackingCode = created.trackingCode;

    // Attachment requires tracking code or coordinator auth once linked to an incident
    const unauthAtt = await fetch(`${srv.baseUrl}/api/attachments/${attachmentId}`);
    assert.equal(unauthAtt.status, 403);

    const authAtt = await fetch(
      `${srv.baseUrl}/api/attachments/${attachmentId}?code=${encodeURIComponent(trackingCode)}`,
    );
    assert.equal(authAtt.status, 200);

    // Coordinator endpoints reject unauthorized requests
    const unauthCoord = await fetch(`${srv.baseUrl}/api/incidents?scope=coordinator`);
    assert.equal(unauthCoord.status, 401);

    const unauthStatus = await fetch(`${srv.baseUrl}/api/incidents/${created.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'In Progress' }),
    });
    assert.equal(unauthStatus.status, 401);

    // Authorized coordinator updates status and saves internal note
    const coordCode = getCoordinatorAccessCode();
    const okStatus = await fetch(`${srv.baseUrl}/api/incidents/${created.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Coordinator-Code': coordCode,
      },
      body: JSON.stringify({ status: 'In Progress', publicNote: 'Crew dispatched.' }),
    });
    assert.equal(okStatus.status, 200);

    const okNote = await fetch(`${srv.baseUrl}/api/incidents/${created.id}/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Coordinator-Code': coordCode,
      },
      body: JSON.stringify({ note: 'Internal valve shutoff scheduled' }),
    });
    assert.equal(okNote.status, 200);
  });

  await t.test('Data persists after closing and restarting server/SQLite', async () => {
    const tmpDir = srv.tmpDir;
    await srv.close(false); // Close without deleting tmpDir

    const restarted = await startTestServer(tmpDir);
    try {
      const res = await fetch(`${restarted.baseUrl}/api/incidents/${trackingCode}`);
      assert.equal(res.status, 200);
      const record = (await res.json()) as {
        status: string;
        attachments: Array<{ id: string }>;
        internalNotes?: unknown[];
      };
      assert.equal(record.status, 'In Progress');
      assert.equal(record.attachments.length, 1);
      assert.equal(record.attachments[0].id, attachmentId);
      assert.equal(record.internalNotes, undefined);
    } finally {
      await restarted.close(true);
    }
  });
});
