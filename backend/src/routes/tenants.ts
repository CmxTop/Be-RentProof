import { Router } from 'express';
import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { generateShortCode } from '../lib/propertyCode';

const createTenantSchema = z.object({
  displayName: z.string().min(1),
  walletAddress: z.string().min(1).optional(),
});

const linkPropertySchema = z.object({
  propertyCode: z.string().min(1),
});

export const createTenantsRouter = (db: Database.Database): Router => {
  const router = Router();

  router.post('/', (req, res) => {
    const parsed = createTenantSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    let tenantCode = generateShortCode();
    const existing = db.prepare('SELECT 1 FROM tenants WHERE tenant_code = ?');
    while (existing.get(tenantCode)) {
      tenantCode = generateShortCode();
    }

    const id = randomUUID();
    db.prepare('INSERT INTO tenants (id, display_name, tenant_code, wallet_address) VALUES (?, ?, ?, ?)').run(
      id,
      parsed.data.displayName,
      tenantCode,
      parsed.data.walletAddress ?? null,
    );

    res.status(201).json({ id, displayName: parsed.data.displayName, tenantCode });
  });

  router.post('/:tenantId/link', (req, res) => {
    const parsed = linkPropertySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    const tenant = db.prepare('SELECT id FROM tenants WHERE id = ?').get(req.params.tenantId) as
      | { id: string }
      | undefined;
    if (!tenant) {
      res.status(404).json({ error: 'Tenant not found' });
      return;
    }

    const property = db
      .prepare('SELECT id FROM properties WHERE property_code = ?')
      .get(parsed.data.propertyCode) as { id: string } | undefined;

    if (!property) {
      res.status(404).json({ error: 'No property found with that code' });
      return;
    }

    db.prepare(
      'INSERT OR IGNORE INTO tenant_property_links (id, tenant_id, property_id) VALUES (?, ?, ?)',
    ).run(randomUUID(), tenant.id, property.id);

    res.json({ tenantId: tenant.id, propertyId: property.id });
  });

  router.get('/:tenantId', (req, res) => {
    const tenant = db
      .prepare('SELECT id, display_name, tenant_code, created_at FROM tenants WHERE id = ?')
      .get(req.params.tenantId) as
      | { id: string; display_name: string; tenant_code: string; created_at: string }
      | undefined;

    if (!tenant) {
      res.status(404).json({ error: 'Tenant not found' });
      return;
    }

    const properties = db
      .prepare(
        `SELECT p.property_code, p.address, p.rent_amount, p.currency
         FROM properties p
         JOIN tenant_property_links l ON l.property_id = p.id
         WHERE l.tenant_id = ?
         ORDER BY l.linked_at ASC`,
      )
      .all(tenant.id);

    res.json({ ...tenant, properties });
  });

  return router;
};
