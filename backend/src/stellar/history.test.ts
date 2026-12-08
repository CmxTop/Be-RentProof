import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db/schema';
import type { HorizonPayment } from './horizon';
import { insertMatchingPayments, reconstructHistory } from './history';

const basePayment = (overrides: Partial<HorizonPayment>): HorizonPayment => ({
  id: '1',
  transactionHash: 'tx-1',
  type: 'payment',
  assetType: 'credit_alphanum4',
  assetCode: 'USDC',
  amount: '500.0000000',
  createdAt: '2026-01-01T00:00:00Z',
  memo: 'RP:7K3QXN',
  ...overrides,
});

describe('reconstructHistory', () => {
  it('keeps payments matching the property memo', () => {
    const payments = [basePayment({})];
    const result = reconstructHistory(payments, '7K3QXN');
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      transactionHash: 'tx-1',
      amount: '500.0000000',
      asset: 'USDC',
      paidAt: '2026-01-01T00:00:00Z',
    });
  });

  it('excludes payments with a different property memo', () => {
    const payments = [basePayment({ memo: 'RP:OTHER1' })];
    expect(reconstructHistory(payments, '7K3QXN')).toHaveLength(0);
  });

  it('excludes non-payment operation types (e.g. create_account)', () => {
    const payments = [basePayment({ type: 'create_account' })];
    expect(reconstructHistory(payments, '7K3QXN')).toHaveLength(0);
  });

  it('excludes payments with no memo at all', () => {
    const payments = [basePayment({ memo: undefined })];
    expect(reconstructHistory(payments, '7K3QXN')).toHaveLength(0);
  });

  it('maps a native XLM payment to the XLM asset', () => {
    const payments = [basePayment({ assetType: 'native', assetCode: undefined })];
    const result = reconstructHistory(payments, '7K3QXN');
    expect(result[0].asset).toBe('XLM');
  });
});

describe('insertMatchingPayments', () => {
  let db: Database.Database;
  let property: { id: string; landlord_id: string; property_code: string };

  beforeEach(() => {
    db = new Database(':memory:');
    runMigrations(db);

    const landlordId = randomUUID();
    db.prepare('INSERT INTO landlords (id, wallet_address) VALUES (?, ?)').run(landlordId, 'GLANDLORD');

    const propertyId = randomUUID();
    db.prepare(
      `INSERT INTO properties (id, landlord_id, property_code, address, rent_amount, currency, due_day)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(propertyId, landlordId, '7K3QXN', '1 Test St', '100', 'XLM', 1);

    property = { id: propertyId, landlord_id: landlordId, property_code: '7K3QXN' };
  });

  it('inserts a matching payment', () => {
    const inserted = insertMatchingPayments(db, property, [basePayment({})]);
    expect(inserted).toBe(1);

    const rows = db.prepare('SELECT * FROM rent_payments WHERE property_id = ?').all(property.id);
    expect(rows).toHaveLength(1);
  });

  it('is idempotent when the same payment is delivered twice (e.g. backfill then stream)', () => {
    insertMatchingPayments(db, property, [basePayment({})]);
    const secondInsert = insertMatchingPayments(db, property, [basePayment({})]);

    expect(secondInsert).toBe(0);
    const rows = db.prepare('SELECT * FROM rent_payments WHERE property_id = ?').all(property.id);
    expect(rows).toHaveLength(1);
  });

  it('does not insert a payment for a different property code', () => {
    const inserted = insertMatchingPayments(db, property, [basePayment({ memo: 'RP:OTHER1' })]);
    expect(inserted).toBe(0);
  });
});
