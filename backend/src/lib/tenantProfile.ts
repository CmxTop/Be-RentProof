import type Database from 'better-sqlite3';

type PropertyRow = Record<string, unknown> & { id: string };
type PaymentRow = {
  transaction_hash: string;
  amount: string;
  asset: string;
  paid_at: string;
  status: string;
};

export type TenantAggregateProfile = {
  tenant: { displayName: string; tenantCode: string };
  properties: Array<{ property: PropertyRow; payments: PaymentRow[] }>;
};

/**
 * Aggregates every property a tenant has linked (in link order) with that
 * property's indexed on-chain payments. Kept separate from the HTTP route
 * so it can be unit tested against a seeded in-memory db, not just
 * end-to-end over HTTP.
 */
export const getTenantAggregateProfile = (
  db: Database.Database,
  tenantCode: string,
): TenantAggregateProfile | null => {
  const tenant = db
    .prepare('SELECT id, display_name, tenant_code FROM tenants WHERE tenant_code = ?')
    .get(tenantCode) as { id: string; display_name: string; tenant_code: string } | undefined;

  if (!tenant) return null;

  const properties = db
    .prepare(
      `SELECT p.* FROM properties p
       JOIN tenant_property_links l ON l.property_id = p.id
       WHERE l.tenant_id = ?
       ORDER BY l.linked_at ASC`,
    )
    .all(tenant.id) as PropertyRow[];

  const paymentsFor = (propertyId: string): PaymentRow[] =>
    db
      .prepare(
        `SELECT transaction_hash, amount, asset, paid_at, status
         FROM rent_payments
         WHERE property_id = ?
         ORDER BY paid_at DESC`,
      )
      .all(propertyId) as PaymentRow[];

  return {
    tenant: { displayName: tenant.display_name, tenantCode: tenant.tenant_code },
    properties: properties.map((property) => ({ property, payments: paymentsFor(property.id) })),
  };
};
