import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/schema';
import { getTenantAggregateProfile } from './tenantProfile';

let db: Database.Database;

const makeLandlord = () => {
  const id = randomUUID();
  db.prepare('INSERT INTO landlords (id, wallet_address) VALUES (?, ?)').run(id, `GWALLET_${id}`);
  return id;
};

const makeProperty = (landlordId: string, code: string) => {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO properties (id, landlord_id, property_code, address, rent_amount, currency, due_day)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, landlordId, code, `Address for ${code}`, '100', 'XLM', 1);
  return id;
};

const makeTenant = (code: string) => {
  const id = randomUUID();
  db.prepare('INSERT INTO tenants (id, display_name, tenant_code) VALUES (?, ?, ?)').run(id, 'J. Rivera', code);
  return id;
};

const linkTenant = (tenantId: string, propertyId: string) => {
  db.prepare('INSERT INTO tenant_property_links (id, tenant_id, property_id) VALUES (?, ?, ?)').run(
    randomUUID(),
    tenantId,
    propertyId,
  );
};

const makePayment = (propertyId: string, txHash: string) => {
  db.prepare(
    `INSERT INTO rent_payments (id, property_id, transaction_hash, amount, asset, memo, paid_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(randomUUID(), propertyId, txHash, '500', 'USDC', 'RP:TEST', '2026-01-01T00:00:00Z');
};

beforeEach(() => {
  db = new Database(':memory:');
  runMigrations(db);
});

describe('getTenantAggregateProfile', () => {
  it('returns null for an unknown tenant code', () => {
    expect(getTenantAggregateProfile(db, 'NOPE99')).toBeNull();
  });

  it('aggregates payments across every property a tenant has linked', () => {
    const landlord = makeLandlord();
    const propertyA = makeProperty(landlord, 'AAAAAA');
    const propertyB = makeProperty(landlord, 'BBBBBB');
    const tenant = makeTenant('TENANT1');

    linkTenant(tenant, propertyA);
    linkTenant(tenant, propertyB);
    makePayment(propertyA, 'tx-a-1');
    makePayment(propertyB, 'tx-b-1');
    makePayment(propertyB, 'tx-b-2');

    const profile = getTenantAggregateProfile(db, 'TENANT1')!;

    expect(profile.tenant).toEqual({ displayName: 'J. Rivera', tenantCode: 'TENANT1' });
    expect(profile.properties).toHaveLength(2);

    const byCode = Object.fromEntries(profile.properties.map((p) => [p.property.property_code, p.payments]));
    expect(byCode.AAAAAA).toHaveLength(1);
    expect(byCode.BBBBBB).toHaveLength(2);
  });

  it('does not include a property the tenant never linked', () => {
    const landlord = makeLandlord();
    makeProperty(landlord, 'UNLINKED');
    makeTenant('TENANT2');

    const profile = getTenantAggregateProfile(db, 'TENANT2')!;
    expect(profile.properties).toHaveLength(0);
  });
});
