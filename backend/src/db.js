import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'gnh-rfq.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

// Enable WAL mode and foreign key enforcement for reliable concurrent reads/writes
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema({ resetRfqs = false } = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS medicines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      brand_name TEXT NOT NULL,
      generic_name TEXT NOT NULL,
      strength_pack TEXT NOT NULL,
      manufacturer TEXT NOT NULL,
      therapeutic_area TEXT NOT NULL,
      storage_condition TEXT NOT NULL CHECK (storage_condition IN ('Cold Chain 2–8°C', 'Ambient')),
      supply_type TEXT NOT NULL CHECK (supply_type IN ('Named Patient', 'Orphan Drug', 'Standard')),
      unit_label TEXT NOT NULL DEFAULT 'vials',
      regulatory_note TEXT
    );
  `);

  if (resetRfqs) {
    db.exec('DROP TABLE IF EXISTS rfqs;');
  } else {
    // Migrate legacy schema if an older rfqs table exists without the new workflow columns
    const cols = db.prepare('PRAGMA table_info(rfqs)').all();
    if (cols.length > 0 && !cols.some((c) => c.name === 'drug_cost')) {
      db.exec('DROP TABLE IF EXISTS rfqs;');
    }
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS rfqs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_id TEXT NOT NULL UNIQUE,
      medicine_id INTEGER NOT NULL,
      buyer_name TEXT NOT NULL,
      buyer_email TEXT NOT NULL,
      country TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      buyer_role TEXT NOT NULL CHECK (buyer_role IN ('Patient', 'Trade / Hospital', 'Doctor')),
      document_label TEXT NOT NULL,
      document_filename TEXT NOT NULL,
      document_stored_name TEXT,
      status TEXT NOT NULL DEFAULT 'Pending Review'
        CHECK (status IN ('Pending Review', 'Document Rejected', 'Quoted', 'Approved', 'Dispatched')),
      drug_cost REAL,
      shipping_cost REAL,
      estimated_price REAL,
      currency TEXT DEFAULT 'USD' CHECK (currency IN ('USD', 'INR')),
      shipping_note TEXT,
      quote_version INTEGER NOT NULL DEFAULT 0,
      rejection_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      quoted_at TEXT,
      approved_at TEXT,
      dispatched_at TEXT,
      FOREIGN KEY (medicine_id) REFERENCES medicines(id)
    );
  `);
}

initSchema();

export { UPLOADS_DIR, DB_PATH };
