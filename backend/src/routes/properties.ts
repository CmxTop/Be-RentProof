import { Router } from 'express';
import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { requireAuth } from '../middleware/requireAuth';
import { generatePropertyCode } from '../lib/propertyCode';

const createPropertySchema = z.object({
  address: z.string().min(1),
  rentAmount: z.string().min(1),
  currency: z.enum(['USDC', 'XLM']),
  dueDay: z.number().int().min(1).max(28),
});

export const createPropertiesRouter = (db: Database.Database): Router => {
  const router = Router();

  // Auth-gated: landlordId always comes from the verified session, never
  // from the request body, so a property can only ever be registered
  // under the wallet that actually signed in.
  router.post('/', requireAuth, (req, res) => {
    const parsed = createPropertySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    const { address, rentAmount, currency, dueDay } = parsed.data;
    const landlordId = req.landlord!.id;

    let propertyCode = generatePropertyCode();
    const existing = db.prepare('SELECT 1 FROM properties WHERE property_code = ?');
    while (existing.get(propertyCode)) {
      propertyCode = generatePropertyCode();
    }

    const id = randomUUID();
    db.prepare(
      `INSERT INTO properties (id, landlord_id, property_code, address, rent_amount, currency, due_day)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, landlordId, propertyCode, address, rentAmount, currency, dueDay);

    res.status(201).json({ id, propertyCode, address, rentAmount, currency, dueDay });
  });

  // Auth-gated: always "my properties" - there is no legitimate case for
  // listing another landlord's properties/payment counts by id.
  router.get('/', requireAuth, (req, res) => {
    const rows = db
      .prepare(
        `SELECT p.*, COUNT(rp.id) AS payment_count
         FROM properties p
         LEFT JOIN rent_payments rp ON rp.property_id = p.id
         WHERE p.landlord_id = ?
         GROUP BY p.id
         ORDER BY p.created_at DESC`,
      )
      .all(req.landlord!.id);

    res.json(rows);
  });

  // Public: the whole point of a property code is that anyone holding it
  // can look up the property to link as a tenant.
  router.get('/:propertyCode', (req, res) => {
    const row = db.prepare('SELECT * FROM properties WHERE property_code = ?').get(req.params.propertyCode);
    if (!row) {
      res.status(404).json({ error: 'Property not found' });
      return;
    }
    res.json(row);
  });

  return router;
};
