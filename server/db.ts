import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  CreateIncidentRequest,
  IncidentRecord,
  IncidentStatus,
  InternalNoteEntry,
  StatusHistoryEntry,
  UploadedAttachment,
} from '../shared/schemas.js';

export interface StoredAttachmentRow {
  id: string;
  incidentId: string | null;
  originalName: string;
  storedFilename: string;
  mimeType: string;
  sizeBytes: number;
  isImage: boolean;
  createdAt: string;
}

export function createDatabase(dbPath: string): DatabaseSync {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      tracking_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      original_description TEXT NOT NULL,
      ai_summary TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      occurred_at TEXT NOT NULL DEFAULT '',
      urgency TEXT NOT NULL DEFAULT 'Medium',
      severity_label TEXT NOT NULL DEFAULT 'Medium — Standard Review',
      additional_details TEXT NOT NULL DEFAULT '',
      answers_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'Submitted',
      ai_source TEXT NOT NULL DEFAULT 'manual',
      is_test_data INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      incident_id TEXT NULL,
      original_name TEXT NOT NULL,
      stored_filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      is_image INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      incident_id TEXT NOT NULL,
      status TEXT NOT NULL,
      message TEXT NOT NULL,
      actor TEXT NOT NULL DEFAULT 'System',
      created_at TEXT NOT NULL,
      FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS internal_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      incident_id TEXT NOT NULL,
      note TEXT NOT NULL,
      actor TEXT NOT NULL DEFAULT 'Coordinator',
      created_at TEXT NOT NULL,
      FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_incidents_tracking_code ON incidents(tracking_code);
    CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status);
    CREATE INDEX IF NOT EXISTS idx_attachments_incident ON attachments(incident_id);
    CREATE INDEX IF NOT EXISTS idx_status_history_incident ON status_history(incident_id);
    CREATE INDEX IF NOT EXISTS idx_internal_notes_incident ON internal_notes(incident_id);
  `);

  // Safe migration for any pre-existing database created before is_test_data column
  try {
    db.exec('ALTER TABLE incidents ADD COLUMN is_test_data INTEGER NOT NULL DEFAULT 0;');
  } catch {
    // Column already exists
  }

  return db;
}

export function saveAttachmentRecord(
  db: DatabaseSync,
  input: {
    id: string;
    originalName: string;
    storedFilename: string;
    mimeType: string;
    sizeBytes: number;
    isImage: boolean;
  },
): UploadedAttachment {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO attachments (
      id, incident_id, original_name, stored_filename, mime_type, size_bytes, is_image, created_at
    ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?)
  `).run(
    input.id,
    input.originalName,
    input.storedFilename,
    input.mimeType,
    input.sizeBytes,
    input.isImage ? 1 : 0,
    now,
  );

  return {
    id: input.id,
    originalName: input.originalName,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
    url: `/api/attachments/${input.id}`,
    isImage: input.isImage,
  };
}

export function getAttachmentById(
  db: DatabaseSync,
  id: string,
): StoredAttachmentRow | null {
  const row = db.prepare('SELECT * FROM attachments WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    incidentId: row.incident_id ? String(row.incident_id) : null,
    originalName: String(row.original_name),
    storedFilename: String(row.stored_filename),
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes),
    isImage: Number(row.is_image) === 1,
    createdAt: String(row.created_at),
  };
}

export function getAttachmentsByIds(
  db: DatabaseSync,
  ids: string[],
): StoredAttachmentRow[] {
  if (!ids.length) return [];
  const placeholders = ids.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT * FROM attachments WHERE id IN (${placeholders})`)
    .all(...ids) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    incidentId: row.incident_id ? String(row.incident_id) : null,
    originalName: String(row.original_name),
    storedFilename: String(row.stored_filename),
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes),
    isImage: Number(row.is_image) === 1,
    createdAt: String(row.created_at),
  }));
}

export function getAttachmentsForIncident(
  db: DatabaseSync,
  incidentId: string,
  trackingCode: string,
): UploadedAttachment[] {
  const rows = db
    .prepare('SELECT * FROM attachments WHERE incident_id = ? ORDER BY created_at ASC')
    .all(incidentId) as Record<string, unknown>[];

  return rows.map((row) => {
    const id = String(row.id);
    return {
      id,
      originalName: String(row.original_name),
      mimeType: String(row.mime_type),
      sizeBytes: Number(row.size_bytes),
      url: `/api/attachments/${id}?code=${encodeURIComponent(trackingCode)}`,
      isImage: Number(row.is_image) === 1,
    };
  });
}

function mapIncidentRow(
  db: DatabaseSync,
  row: Record<string, unknown>,
): IncidentRecord {
  const id = String(row.id);
  const trackingCode = String(row.tracking_code);
  return {
    id,
    trackingCode,
    title: String(row.title),
    category: String(row.category),
    originalDescription: String(row.original_description),
    aiSummary: String(row.ai_summary),
    location: String(row.location ?? ''),
    occurredAt: String(row.occurred_at ?? ''),
    urgency: (row.urgency as IncidentRecord['urgency']) ?? 'Medium',
    severityLabel: String(row.severity_label ?? ''),
    additionalDetails: String(row.additional_details ?? ''),
    answers: JSON.parse(String(row.answers_json ?? '{}')),
    attachments: getAttachmentsForIncident(db, id, trackingCode),
    status: row.status as IncidentStatus,
    aiSource: String(row.ai_source ?? 'manual'),
    isTestData: Number(row.is_test_data ?? 0) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function generateTrackingCode(db: DatabaseSync): string {
  const year = new Date().getFullYear();
  const checkStmt = db.prepare('SELECT 1 FROM incidents WHERE tracking_code = ?');
  for (let i = 0; i < 25; i++) {
    const num = crypto.randomInt(1000, 9999);
    const code = `REC-${year}-${num}`;
    if (!checkStmt.get(code)) {
      return code;
    }
  }
  return `REC-${year}-${Date.now().toString().slice(-6)}`;
}

export function createIncident(db: DatabaseSync, input: CreateIncidentRequest): IncidentRecord {
  const id = `inc-${crypto.randomUUID()}`;
  const trackingCode = generateTrackingCode(db);
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO incidents (
      id, tracking_code, title, category, original_description, ai_summary,
      location, occurred_at, urgency, severity_label, additional_details,
      answers_json, status, ai_source, is_test_data, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(
    id,
    trackingCode,
    input.title,
    input.category,
    input.originalDescription,
    input.aiSummary,
    input.location ?? '',
    input.occurredAt || now,
    input.urgency,
    input.severityLabel,
    input.additionalDetails ?? '',
    JSON.stringify(input.answers ?? {}),
    'Submitted',
    input.aiSource ?? 'manual',
    now,
    now,
  );

  if (input.attachmentIds && input.attachmentIds.length > 0) {
    const linkStmt = db.prepare(
      'UPDATE attachments SET incident_id = ? WHERE id = ? AND incident_id IS NULL',
    );
    for (const attId of input.attachmentIds) {
      linkStmt.run(id, attId);
    }
  }

  db.prepare(`
    INSERT INTO status_history (incident_id, status, message, actor, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    id,
    'Submitted',
    `Report confirmed by reporter and assigned tracking reference ${trackingCode}.`,
    'Guest Reporter',
    now,
  );

  return getIncidentByIdOrCode(db, id, false)!;
}

export function listIncidents(
  db: DatabaseSync,
  filters?: { status?: string; q?: string; includeInternal?: boolean; codes?: string[] },
): IncidentRecord[] {
  const rows = db
    .prepare('SELECT * FROM incidents ORDER BY updated_at DESC, created_at DESC')
    .all() as Record<string, unknown>[];

  let results = rows.map((r) => mapIncidentRow(db, r));

  if (filters?.codes) {
    const codeSet = new Set(filters.codes.map((c) => c.toUpperCase()));
    results = results.filter((r) => codeSet.has(r.trackingCode.toUpperCase()));
  }

  if (filters?.status && filters.status !== 'all') {
    results = results.filter((r) => r.status === filters.status);
  }

  if (filters?.q && filters.q.trim()) {
    const q = filters.q.trim().toLowerCase();
    results = results.filter(
      (r) =>
        r.trackingCode.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.aiSummary.toLowerCase().includes(q),
    );
  }

  if (filters?.includeInternal) {
    return results.map((r) => ({
      ...r,
      statusHistory: getStatusHistory(db, r.id),
      internalNotes: getInternalNotes(db, r.id),
    }));
  }

  return results;
}

export function getStatusHistory(db: DatabaseSync, incidentId: string): StatusHistoryEntry[] {
  const rows = db
    .prepare('SELECT * FROM status_history WHERE incident_id = ? ORDER BY created_at DESC, id DESC')
    .all(incidentId) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: Number(r.id),
    incidentId: String(r.incident_id),
    status: r.status as IncidentStatus,
    message: String(r.message),
    actor: String(r.actor),
    createdAt: String(r.created_at),
  }));
}

export function getInternalNotes(db: DatabaseSync, incidentId: string): InternalNoteEntry[] {
  const rows = db
    .prepare('SELECT * FROM internal_notes WHERE incident_id = ? ORDER BY created_at DESC, id DESC')
    .all(incidentId) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: Number(r.id),
    incidentId: String(r.incident_id),
    note: String(r.note),
    actor: String(r.actor),
    createdAt: String(r.created_at),
  }));
}

export function getIncidentByIdOrCode(
  db: DatabaseSync,
  idOrCode: string,
  includeInternal = false,
): IncidentRecord | null {
  const normalized = idOrCode.trim();
  const row = db
    .prepare('SELECT * FROM incidents WHERE id = ? OR UPPER(tracking_code) = UPPER(?)')
    .get(normalized, normalized) as Record<string, unknown> | undefined;

  if (!row) return null;

  const incident = mapIncidentRow(db, row);
  incident.statusHistory = getStatusHistory(db, incident.id);
  if (includeInternal) {
    incident.internalNotes = getInternalNotes(db, incident.id);
  }
  return incident;
}

export function updateIncidentStatus(
  db: DatabaseSync,
  idOrCode: string,
  status: IncidentStatus,
  publicNote?: string,
  actor = 'Coordinator',
): IncidentRecord | null {
  const existing = getIncidentByIdOrCode(db, idOrCode, true);
  if (!existing) return null;

  const now = new Date().toISOString();
  db.prepare('UPDATE incidents SET status = ?, updated_at = ? WHERE id = ?').run(
    status,
    now,
    existing.id,
  );

  const defaultMessages: Record<IncidentStatus, string> = {
    Submitted: 'Report marked as Submitted.',
    'Under Review': 'Assigned to a platform coordinator to verify details and priority.',
    'In Progress': 'Coordinator routed the report and follow-up action is in progress.',
    Resolved: 'Issue addressed and resolution summary posted.',
    Closed: 'Report archived for reference.',
  };

  const message = publicNote?.trim() || defaultMessages[status];
  db.prepare(`
    INSERT INTO status_history (incident_id, status, message, actor, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(existing.id, status, message, actor, now);

  return getIncidentByIdOrCode(db, existing.id, true);
}

export function addInternalNote(
  db: DatabaseSync,
  idOrCode: string,
  note: string,
  actor = 'Coordinator',
): IncidentRecord | null {
  const existing = getIncidentByIdOrCode(db, idOrCode, true);
  if (!existing) return null;

  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO internal_notes (incident_id, note, actor, created_at)
    VALUES (?, ?, ?, ?)
  `).run(existing.id, note.trim(), actor, now);

  db.prepare('UPDATE incidents SET updated_at = ? WHERE id = ?').run(now, existing.id);

  return getIncidentByIdOrCode(db, existing.id, true);
}
