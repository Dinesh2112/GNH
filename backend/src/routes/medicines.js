import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

/**
 * GET /api/medicines
 * Supports optional query filters:
 * - q: search term matching brand_name, generic_name, strength_pack, therapeutic_area, or sku
 * - storage: "Cold Chain 2–8°C" | "Ambient"
 * - supplyType: "Named Patient" | "Orphan Drug" | "Standard"
 */
router.get('/', (req, res) => {
  const { q = '', storage = '', supplyType = '' } = req.query;
  const conditions = [];
  const params = [];

  if (typeof q === 'string' && q.trim()) {
    const term = `%${q.trim()}%`;
    conditions.push(
      '(brand_name LIKE ? OR generic_name LIKE ? OR strength_pack LIKE ? OR therapeutic_area LIKE ? OR manufacturer LIKE ? OR sku LIKE ?)'
    );
    params.push(term, term, term, term, term, term);
  }

  if (typeof storage === 'string' && storage.trim() && storage !== 'All') {
    conditions.push('storage_condition = ?');
    params.push(storage.trim());
  }

  if (typeof supplyType === 'string' && supplyType.trim() && supplyType !== 'All') {
    conditions.push('supply_type = ?');
    params.push(supplyType.trim());
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const stmt = db.prepare(`SELECT * FROM medicines ${whereClause} ORDER BY id ASC`);
  const medicines = stmt.all(...params);

  res.json({ medicines, total: medicines.length });
});

/**
 * GET /api/medicines/:id
 * Fetch a single medicine by numeric ID or SKU.
 */
router.get('/:id', (req, res) => {
  const { id } = req.params;
  const isNumeric = /^\d+$/.test(id);
  const stmt = isNumeric
    ? db.prepare('SELECT * FROM medicines WHERE id = ?')
    : db.prepare('SELECT * FROM medicines WHERE sku = ?');
  const medicine = stmt.get(isNumeric ? Number(id) : id);

  if (!medicine) {
    return res.status(404).json({ error: 'Medicine not found.' });
  }

  return res.json({ medicine });
});

export default router;
