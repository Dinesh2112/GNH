import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { db, UPLOADS_DIR } from '../db.js';

const router = Router();

const ROLE_DOCUMENT_LABELS = {
  Patient: "Doctor's Prescription",
  'Trade / Hospital': 'Drug License',
  Doctor: 'Medical Registration Certificate',
};

const VALID_ROLES = Object.keys(ROLE_DOCUMENT_LABELS);
const VALID_STATUSES = [
  'Pending Review',
  'Document Rejected',
  'Quoted',
  'Approved',
  'Dispatched',
];
const VALID_CURRENCIES = ['USD', 'INR'];

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

const BASE_RFQ_SELECT = `
  SELECT
    r.*,
    m.sku AS medicine_sku,
    m.brand_name AS medicine_brand_name,
    m.generic_name AS medicine_generic_name,
    m.strength_pack AS medicine_strength_pack,
    m.manufacturer AS medicine_manufacturer,
    m.storage_condition AS medicine_storage_condition,
    m.supply_type AS medicine_supply_type,
    m.unit_label AS medicine_unit_label
  FROM rfqs r
  JOIN medicines m ON m.id = r.medicine_id
`;

function nextTrackingId() {
  const row = db
    .prepare(
      `SELECT COALESCE(MAX(CAST(SUBSTR(tracking_id, 5) AS INTEGER)), 1000) AS max_num
       FROM rfqs
       WHERE tracking_id LIKE 'RFQ-%'`
    )
    .get();
  const nextNum = Number(row?.max_num || 1000) + 1;
  return `RFQ-${nextNum}`;
}

function getRfqWithMedicine(idOrTracking) {
  const raw = String(idOrTracking).trim();
  const isNumeric = /^\d+$/.test(raw);
  const query = isNumeric
    ? `${BASE_RFQ_SELECT} WHERE r.id = ?`
    : `${BASE_RFQ_SELECT} WHERE UPPER(r.tracking_id) = UPPER(?)`;
  return db.prepare(query).get(isNumeric ? Number(raw) : raw);
}

function validateShippingNote(note) {
  const trimmed = String(note || '').trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (trimmed.length < 15 || words.length < 3) {
    return 'Shipping & packaging note must be descriptive (at least 15 characters and 3 words).';
  }
  return null;
}

/**
 * GET /api/rfqs
 * Supports optional ?status=...
 */
router.get('/', (req, res) => {
  const { status = 'All' } = req.query;
  const filterStatus = typeof status === 'string' && status !== 'All' ? status.trim() : null;

  if (filterStatus && !VALID_STATUSES.includes(filterStatus)) {
    return res.status(400).json({ error: 'Invalid status filter.' });
  }

  const rfqs = filterStatus
    ? db.prepare(`${BASE_RFQ_SELECT} WHERE r.status = ? ORDER BY r.id DESC`).all(filterStatus)
    : db.prepare(`${BASE_RFQ_SELECT} ORDER BY r.id DESC`).all();

  const countsRows = db
    .prepare('SELECT status, COUNT(*) AS count FROM rfqs GROUP BY status')
    .all();

  const counts = {
    All: 0,
    'Pending Review': 0,
    'Document Rejected': 0,
    Quoted: 0,
    Approved: 0,
    Dispatched: 0,
  };

  for (const row of countsRows) {
    counts[row.status] = Number(row.count);
    counts.All += Number(row.count);
  }

  return res.json({ rfqs, counts });
});

/**
 * GET /api/rfqs/:id
 * Fetch a single RFQ by numeric ID or tracking_id (case-insensitive, e.g., RFQ-1004).
 */
router.get('/:id', (req, res) => {
  const rfq = getRfqWithMedicine(req.params.id);
  if (!rfq) {
    return res.status(404).json({ error: 'No quote request found for that Tracking ID.' });
  }
  return res.json({ rfq });
});

/**
 * GET /api/rfqs/:id/document
 */
router.get('/:id/document', (req, res) => {
  const rfq = getRfqWithMedicine(req.params.id);
  if (!rfq) {
    return res.status(404).json({ error: 'RFQ not found.' });
  }
  if (!rfq.document_stored_name) {
    return res.status(404).json({ error: 'No stored file attached to this RFQ.' });
  }

  const filePath = path.resolve(UPLOADS_DIR, path.basename(rfq.document_stored_name));
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Uploaded file is no longer present on disk.' });
  }

  return res.download(filePath, rfq.document_filename);
});

/**
 * POST /api/rfqs
 */
router.post('/', upload.single('document'), (req, res) => {
  const {
    medicineId,
    buyerName,
    buyerEmail,
    country,
    quantity,
    buyerRole,
    documentFilename,
  } = req.body ?? {};

  const parsedMedId = Number(medicineId);
  if (!Number.isInteger(parsedMedId) || parsedMedId <= 0) {
    return res.status(400).json({ error: 'Please select a valid specialty medicine.' });
  }

  const medicine = db.prepare('SELECT id FROM medicines WHERE id = ?').get(parsedMedId);
  if (!medicine) {
    return res.status(404).json({ error: 'Selected medicine was not found in the catalog.' });
  }

  if (!buyerName || !String(buyerName).trim()) {
    return res.status(400).json({ error: 'Buyer Name is required.' });
  }

  const emailStr = String(buyerEmail || '').trim();
  if (!emailStr || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailStr)) {
    return res.status(400).json({ error: 'A valid Email address is required.' });
  }

  if (!country || !String(country).trim()) {
    return res.status(400).json({ error: 'Destination Country is required.' });
  }

  const parsedQty = Number(quantity);
  if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
    return res.status(400).json({ error: 'Quantity must be a positive whole number.' });
  }

  if (!VALID_ROLES.includes(buyerRole)) {
    return res.status(400).json({ error: 'Buyer Role must be Patient, Trade / Hospital, or Doctor.' });
  }

  const uploadedOriginalName =
    req.file?.originalname || (documentFilename ? String(documentFilename).trim() : '');
  if (!uploadedOriginalName) {
    return res.status(400).json({ error: `${ROLE_DOCUMENT_LABELS[buyerRole]} upload is required.` });
  }

  const documentLabel = ROLE_DOCUMENT_LABELS[buyerRole];
  const storedName = req.file?.filename || null;

  try {
    db.exec('BEGIN IMMEDIATE');
    const trackingId = nextTrackingId();
    const insertStmt = db.prepare(`
      INSERT INTO rfqs (
        tracking_id,
        medicine_id,
        buyer_name,
        buyer_email,
        country,
        quantity,
        buyer_role,
        document_label,
        document_filename,
        document_stored_name,
        status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Review')
    `);

    const result = insertStmt.run(
      trackingId,
      parsedMedId,
      String(buyerName).trim(),
      emailStr,
      String(country).trim(),
      parsedQty,
      buyerRole,
      documentLabel,
      uploadedOriginalName,
      storedName
    );
    db.exec('COMMIT');

    const created = getRfqWithMedicine(result.lastInsertRowid);
    return res.status(201).json({
      message: 'Quote request submitted and queued for pharmacist review.',
      trackingId: created.tracking_id,
      rfq: created,
    });
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback errors
    }
    console.error('Failed to insert RFQ:', err);
    return res.status(500).json({ error: 'Unable to save quote request.' });
  }
});

/**
 * PATCH /api/rfqs/:id/quote
 * Pharmacist sets drugCost, shippingCost, currency, and validated shippingNote.
 * Increments quote_version and sets status to "Quoted".
 */
router.patch('/:id/quote', (req, res) => {
  const existing = getRfqWithMedicine(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'RFQ not found.' });
  }

  if (existing.status === 'Approved' || existing.status === 'Dispatched') {
    return res.status(409).json({
      error: `Cannot modify quote after status is ${existing.status}.`,
    });
  }

  const { drugCost, shippingCost = 0, currency = 'USD', shippingNote = '' } = req.body ?? {};
  const parsedDrugCost = Number(drugCost);
  const parsedShippingCost = Number(shippingCost === '' ? 0 : shippingCost);

  if (!Number.isFinite(parsedDrugCost) || parsedDrugCost <= 0) {
    return res.status(400).json({ error: 'Medicine Cost must be a positive number.' });
  }

  if (!Number.isFinite(parsedShippingCost) || parsedShippingCost < 0) {
    return res.status(400).json({ error: 'Freight & Packaging Cost must be 0 or greater.' });
  }

  if (!VALID_CURRENCIES.includes(currency)) {
    return res.status(400).json({ error: 'Currency must be USD or INR.' });
  }

  const noteErr = validateShippingNote(shippingNote);
  if (noteErr) {
    return res.status(400).json({ error: noteErr });
  }

  const totalLanded = Math.round((parsedDrugCost + parsedShippingCost) * 100) / 100;
  const nextVersion = Number(existing.quote_version || 0) + 1;

  db.prepare(`
    UPDATE rfqs
    SET drug_cost = ?,
        shipping_cost = ?,
        estimated_price = ?,
        currency = ?,
        shipping_note = ?,
        quote_version = ?,
        rejection_reason = NULL,
        status = 'Quoted',
        quoted_at = datetime('now')
    WHERE id = ?
  `).run(
    parsedDrugCost,
    parsedShippingCost,
    totalLanded,
    currency,
    String(shippingNote).trim(),
    nextVersion,
    existing.id
  );

  const updated = getRfqWithMedicine(existing.id);
  const verb = existing.status === 'Quoted' ? 'updated' : 'sent';
  return res.json({
    message: `Quote ${verb} (Rev ${nextVersion}) and status set to Quoted.`,
    rfq: updated,
  });
});

/**
 * PATCH /api/rfqs/:id/reject
 * Pharmacist rejects an illegible/expired document and requests re-upload.
 */
router.patch('/:id/reject', (req, res) => {
  const existing = getRfqWithMedicine(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'RFQ not found.' });
  }

  if (existing.status === 'Approved' || existing.status === 'Dispatched') {
    return res.status(409).json({ error: `Cannot reject document once status is ${existing.status}.` });
  }

  const reason = String(req.body?.reason || '').trim();
  if (reason.length < 10) {
    return res.status(400).json({
      error: 'Provide a clear reason (at least 10 characters) explaining what document is needed.',
    });
  }

  db.prepare(`
    UPDATE rfqs
    SET status = 'Document Rejected',
        rejection_reason = ?
    WHERE id = ?
  `).run(reason, existing.id);

  const updated = getRfqWithMedicine(existing.id);
  return res.json({
    message: `Document rejected for ${updated.tracking_id}; buyer can re-upload from tracking view.`,
    rfq: updated,
  });
});

/**
 * PATCH /api/rfqs/:id/resubmit
 * Buyer re-uploads a corrected compliance document after Document Rejected.
 */
router.patch('/:id/resubmit', upload.single('document'), (req, res) => {
  const existing = getRfqWithMedicine(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'RFQ not found.' });
  }

  if (existing.status !== 'Document Rejected') {
    return res.status(409).json({ error: 'Document re-upload is only available when rejected.' });
  }

  const uploadedOriginalName =
    req.file?.originalname || (req.body?.documentFilename ? String(req.body.documentFilename).trim() : '');
  if (!uploadedOriginalName) {
    return res.status(400).json({ error: 'Please attach a replacement compliance document.' });
  }

  db.prepare(`
    UPDATE rfqs
    SET document_filename = ?,
        document_stored_name = ?,
        status = 'Pending Review',
        rejection_reason = NULL
    WHERE id = ?
  `).run(uploadedOriginalName, req.file?.filename || null, existing.id);

  const updated = getRfqWithMedicine(existing.id);
  return res.json({
    message: `Updated document received for ${updated.tracking_id}; queued for pharmacist review.`,
    rfq: updated,
  });
});

/**
 * PATCH /api/rfqs/:id/accept
 * Buyer accepts a Quoted RFQ from the tracking view, transitioning Quoted -> Approved.
 */
router.patch('/:id/accept', (req, res) => {
  const existing = getRfqWithMedicine(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'RFQ not found.' });
  }

  if (existing.status !== 'Quoted' || existing.estimated_price === null) {
    return res.status(409).json({
      error: 'Only a quoted RFQ with pricing can be accepted by the buyer.',
    });
  }

  db.prepare(`
    UPDATE rfqs
    SET status = 'Approved',
        approved_at = datetime('now')
    WHERE id = ?
  `).run(existing.id);

  const updated = getRfqWithMedicine(existing.id);
  return res.json({
    message: `Quote accepted for ${updated.tracking_id}. Ready for pharmacist dispatch.`,
    rfq: updated,
  });
});

/**
 * PATCH /api/rfqs/:id/dispatch
 * Pharmacist marks a buyer-approved RFQ as Dispatched (Approved -> Dispatched).
 */
router.patch('/:id/dispatch', (req, res) => {
  const existing = getRfqWithMedicine(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'RFQ not found.' });
  }

  if (existing.status !== 'Approved') {
    return res.status(409).json({
      error: 'Only buyer-approved RFQs can be marked as Dispatched.',
    });
  }

  db.prepare(`
    UPDATE rfqs
    SET status = 'Dispatched',
        dispatched_at = datetime('now')
    WHERE id = ?
  `).run(existing.id);

  const updated = getRfqWithMedicine(existing.id);
  return res.json({
    message: `${updated.tracking_id} marked as Dispatched.`,
    rfq: updated,
  });
});

export default router;
