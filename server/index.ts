import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { createDatabase } from './db.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 3001);
const DB_PATH = path.resolve(process.env.DATABASE_PATH || './data/record.db');
const UPLOADS_DIR = path.resolve(process.env.UPLOADS_DIR || './uploads');

const db = createDatabase(DB_PATH);
const app = createApp({ db, uploadsDir: UPLOADS_DIR });

const distDir = path.resolve('./dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`[Record API] Listening on http://localhost:${PORT}`);
  console.log(`[Record API] SQLite database: ${DB_PATH}`);
  console.log(
    `[Record API] Gemini integration: ${process.env.GEMINI_API_KEY?.trim() ? 'configured' : 'UNAVAILABLE (missing GEMINI_API_KEY)'}`,
  );
});
