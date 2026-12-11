import { Router } from 'express';
import type Database from 'better-sqlite3';
import { getTenantAggregateProfile } from '../lib/tenantProfile';

const paymentsForProperty = (db: Database.Database, propertyId: string) =>
  db
    .prepare(
      `SELECT transaction_hash, amount, asset, paid_at, status
       FROM rent_payments
       WHERE property_id = ?
       ORDER BY paid_at DESC`,
    )
    .all(propertyId);

export const createProfileRouter = (db: Database.Database): Router => {
  const router = Router();

  // Aggregated, cross-property view: everything a tenant has linked to,
  // identified by their own shareable tenant_code. Registered before the
  // single-segment :propertyCode route below for clarity, though the two
  // don't actually collide (different path shapes).
  router.get('/tenant/:tenantCode', (req, res) => {
    const profile = getTenantAggregateProfile(db, req.params.tenantCode);
    if (!profile) {
      res.status(404).json({ error: 'Tenant not found' });
      return;
    }
    res.json(profile);
  });

  router.get('/:propertyCode', (req, res) => {
    const property = db
      .prepare('SELECT * FROM properties WHERE property_code = ?')
      .get(req.params.propertyCode) as { id: string } | undefined;

    if (!property) {
      res.status(404).json({ error: 'Property not found' });
      return;
    }

    res.json({ property, payments: paymentsForProperty(db, property.id) });
  });

  return router;
};
