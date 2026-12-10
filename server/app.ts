import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  AddInternalNoteRequestSchema,
  AiAnalyzeRequestSchema,
  AiStructureRequestSchema,
  CreateIncidentRequestSchema,
  UpdateIncidentStatusRequestSchema,
} from '../shared/schemas.js';
import {
  addInternalNote,
  createIncident,
  deleteIncidentByReporter,
  getAttachmentById,
  getAttachmentsByIds,
  getIncidentByIdOrCode,
  listIncidents,
  saveAttachmentRecord,
  updateIncidentStatus,
} from './db.js';
import { AiServiceError, analyzeProblem, structureReport } from './ai.js';
import { defaultGeminiService } from './services/geminiService.js';

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_DOC_MIME = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function getCoordinatorAccessCode(): string {
  return process.env.COORDINATOR_ACCESS_CODE?.trim() || 'RECORD-COORD-2026';
}

export function createApp(options: {
  db: DatabaseSync;
  uploadsDir: string;
  unlinkFile?: (filePath: string) => void;
}) {
  const { db, uploadsDir, unlinkFile } = options;

  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const app = express();
  app.use(cors());
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '2mb' }));

  const isCoordinatorAuthorized = (req: express.Request): boolean => {
    const provided =
      req.header('x-coordinator-code') ||
      (typeof req.query.coordinatorCode === 'string' ? req.query.coordinatorCode : '');
    return Boolean(provided && provided.trim() === getCoordinatorAccessCode());
  };

  const requireCoordinatorAuth: express.RequestHandler = (req, res, next) => {
    if (!isCoordinatorAuthorized(req)) {
      res.status(401).json({
        error: 'Coordinator authorization required. Please sign in with a valid coordinator access code.',
        code: 'UNAUTHORIZED',
      });
      return;
    }
    next();
  };

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
      const safeName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
      cb(null, safeName);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: MAX_FILE_SIZE_BYTES },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_IMAGE_MIME.has(file.mimetype) || ALLOWED_DOC_MIME.has(file.mimetype)) {
        cb(null, true);
      } else {
        cb(
          new Error(
            'Unsupported file format. Allowed: JPG, PNG, WEBP, GIF, PDF, TXT, CSV, DOC, DOCX.',
          ),
        );
      }
    },
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: defaultGeminiService.isConfigured(),
      geminiCircuitState: defaultGeminiService.getCircuitState(),
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/coordinator/verify', (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!code || code !== getCoordinatorAccessCode()) {
      res.status(401).json({ error: 'Invalid coordinator access code.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/ai/analyze', async (req, res) => {
    const parsed = AiAnalyzeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten(),
      });
      return;
    }

    try {
      const attachments = getAttachmentsByIds(db, parsed.data.attachmentIds ?? []);
      const analysis = await analyzeProblem({
        description: parsed.data.description,
        location: parsed.data.location,
        attachments,
        uploadsDir,
      });
      res.json(analysis);
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.statusCode).json({
          error: err.userMessage,
          code: err.code,
          retryable: err.retryable,
          manualFallbackAvailable: true,
        });
        return;
      }
      console.error('[POST /api/ai/analyze]', err);
      res.status(500).json({
        error: 'Unexpected error during AI analysis.',
        code: 'GEMINI_INTERNAL_ERROR',
        retryable: false,
        manualFallbackAvailable: true,
      });
    }
  });

  app.post('/api/ai/structure', async (req, res) => {
    const parsed = AiStructureRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.flatten(),
      });
      return;
    }

    try {
      const attachments = getAttachmentsByIds(db, parsed.data.attachmentIds ?? []);
      const structured = await structureReport({
        description: parsed.data.description,
        category: parsed.data.category,
        urgency: parsed.data.urgency,
        location: parsed.data.location,
        answers: parsed.data.answers,
        attachments,
        uploadsDir,
      });
      res.json(structured);
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.statusCode).json({
          error: err.userMessage,
          code: err.code,
          retryable: err.retryable,
          manualFallbackAvailable: true,
        });
        return;
      }
      console.error('[POST /api/ai/structure]', err);
      res.status(500).json({
        error: 'Unexpected error during report structuring.',
        code: 'GEMINI_INTERNAL_ERROR',
        retryable: false,
        manualFallbackAvailable: true,
      });
    }
  });

  app.post('/api/uploads', (req, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        const message =
          err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
            ? 'File exceeds 5 MB maximum size.'
            : err.message || 'Upload failed.';
        res.status(400).json({ error: message });
        return;
      }

      if (!req.file) {
        res.status(400).json({ error: 'No file uploaded.' });
        return;
      }

      const id = `att-${crypto.randomUUID()}`;
      try {
        const attachment = saveAttachmentRecord(db, {
          id,
          originalName: req.file.originalname,
          storedFilename: req.file.filename,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
          isImage: ALLOWED_IMAGE_MIME.has(req.file.mimetype),
        });
        res.status(201).json(attachment);
      } catch (dbErr) {
        console.error('[POST /api/uploads]', dbErr);
        res.status(500).json({ error: 'Failed to store attachment metadata.' });
      }
    });
  });

  app.get('/api/attachments/:id', (req, res) => {
    const att = getAttachmentById(db, req.params.id);
    if (!att) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }

    // Authorize: unattached draft upload, OR valid coordinator, OR matching tracking code
    let authorized = att.incidentId === null || isCoordinatorAuthorized(req);
    if (!authorized && att.incidentId) {
      const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
      if (code) {
        const incident = getIncidentByIdOrCode(db, code, false);
        if (incident && incident.id === att.incidentId) {
          authorized = true;
        }
      }
    }

    if (!authorized) {
      res.status(403).json({ error: 'Not authorized to access this attachment.' });
      return;
    }

    const resolvedBase = path.resolve(uploadsDir);
    const filePath = path.resolve(uploadsDir, path.basename(att.storedFilename));
    if (!filePath.startsWith(resolvedBase) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Attachment file is missing on disk.' });
      return;
    }

    res.type(att.mimeType);
    if (!att.isImage) {
      const safeDownloadName = path.basename(att.originalName).replace(/["\r\n]/g, '_');
      res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
    }
    res.sendFile(filePath);
  });

  app.post('/api/incidents', (req, res) => {
    const parsed = CreateIncidentRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid report payload',
        details: parsed.error.flatten(),
      });
      return;
    }

    try {
      const created = createIncident(db, parsed.data);
      res.status(201).json(created);
    } catch (err) {
      console.error('[POST /api/incidents]', err);
      res.status(500).json({ error: 'Failed to save incident report.' });
    }
  });

  app.get('/api/incidents', (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const scope = req.query.scope;

    if (scope === 'coordinator') {
      if (!isCoordinatorAuthorized(req)) {
        res.status(401).json({
          error: 'Coordinator authorization required.',
          code: 'UNAUTHORIZED',
        });
        return;
      }
      const incidents = listIncidents(db, { status, q, includeInternal: true });
      res.json({ incidents });
      return;
    }

    // Public list requires explicit tracking codes owned by the caller's session/browser
    const rawCodes = typeof req.query.codes === 'string' ? req.query.codes : '';
    const codes = rawCodes
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    if (codes.length === 0) {
      res.json({ incidents: [] });
      return;
    }

    const incidents = listIncidents(db, { status, q, includeInternal: false, codes });
    res.json({ incidents });
  });

  app.get('/api/incidents/:idOrCode', (req, res) => {
    const wantInternal = req.query.scope === 'coordinator';
    if (wantInternal && !isCoordinatorAuthorized(req)) {
      res.status(401).json({
        error: 'Coordinator authorization required.',
        code: 'UNAUTHORIZED',
      });
      return;
    }
    const incident = getIncidentByIdOrCode(db, req.params.idOrCode, wantInternal);
    if (!incident) {
      res.status(404).json({ error: 'No report found with that ID or tracking reference.' });
      return;
    }
    res.json(incident);
  });

  app.patch('/api/incidents/:id/status', requireCoordinatorAuth, (req, res) => {
    const parsed = UpdateIncidentStatusRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid status update',
        details: parsed.error.flatten(),
      });
      return;
    }

    const updated = updateIncidentStatus(
      db,
      String(req.params.id),
      parsed.data.status,
      parsed.data.publicNote,
      parsed.data.actor,
    );
    if (!updated) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }
    res.json(updated);
  });

  app.post('/api/incidents/:id/notes', requireCoordinatorAuth, (req, res) => {
    const parsed = AddInternalNoteRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid note payload',
        details: parsed.error.flatten(),
      });
      return;
    }

    const updated = addInternalNote(
      db,
      String(req.params.id),
      parsed.data.note,
      parsed.data.actor,
    );
    if (!updated) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/incidents/:id', (req, res) => {
    const idParam = String(req.params.id ?? '').trim();
    if (!idParam) {
      res.status(400).json({ error: 'Invalid report ID.' });
      return;
    }

    const headerCode = req.header('x-tracking-code');
    const bodyCode =
      typeof req.body?.trackingCode === 'string' ? req.body.trackingCode : undefined;
    const queryCode =
      typeof req.query.code === 'string'
        ? req.query.code
        : typeof req.query.trackingCode === 'string'
          ? req.query.trackingCode
          : undefined;

    const trackingCode = (headerCode || bodyCode || queryCode || '').trim();
    if (!trackingCode) {
      res.status(401).json({
        error: 'Tracking code authorization is required to delete a report.',
        code: 'UNAUTHORIZED',
      });
      return;
    }

    try {
      const result = deleteIncidentByReporter(
        db,
        idParam,
        trackingCode,
        uploadsDir,
        unlinkFile,
      );

      if (result.outcome === 'not_found') {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }

      if (result.outcome === 'unauthorized') {
        res.status(403).json({
          error: 'Invalid tracking code for this report.',
          code: 'FORBIDDEN',
        });
        return;
      }

      if (result.outcome === 'ineligible') {
        res.status(409).json({
          error:
            'This report can no longer be deleted because it has entered coordinator review.',
          code: 'DELETE_LOCKED',
          status: result.status,
          reviewLocked: result.reviewLocked,
        });
        return;
      }

      res.json({
        ok: true,
        deletedId: result.deletedId,
        trackingCode: result.trackingCode,
        message: 'Report deleted successfully.',
        fileCleanupWarnings: result.fileCleanupWarnings,
      });
    } catch (err) {
      console.error('[DELETE /api/incidents/:id]', err);
      res.status(500).json({ error: 'Failed to delete report.' });
    }
  });

  return app;
}
