import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer } from './server';

const TEST_DATA_DIR = 'data/test';
const dbPath = `${TEST_DATA_DIR}/${randomUUID()}.db`;

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  if (!existsSync(TEST_DATA_DIR)) mkdirSync(TEST_DATA_DIR, { recursive: true });

  const app = createServer({ dbPath, startPoller: false });
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  baseUrl = `http://localhost:${port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  // better-sqlite3 keeps the file handle open past server.close() on Windows;
  // best-effort cleanup only, not worth failing the suite over.
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      rmSync(`${dbPath}${suffix}`, { force: true });
    } catch {
      // ignore
    }
  }
});

const postJson = (path: string, body: unknown) =>
  fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const json = (res: Response): Promise<any> => res.json();

describe('GET /health', () => {
  it('reports ok', async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });
});

describe('landlord lookup is idempotent by wallet', () => {
  it('returns the same landlord id for the same wallet address across calls', async () => {
    const first = await postJson('/api/landlords', { walletAddress: 'GSAME_WALLET' });
    const second = await postJson('/api/landlords', { walletAddress: 'GSAME_WALLET' });

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);

    const firstBody = await json(first);
    const secondBody = await json(second);
    expect(secondBody.id).toBe(firstBody.id);
  });
});

describe('invalid property codes', () => {
  it('404s when linking a tenant to an unknown property code', async () => {
    const tenant = await postJson('/api/tenants', { displayName: 'Demo Tenant' });
    const { id: tenantId } = await json(tenant);

    const link = await postJson(`/api/tenants/${tenantId}/link`, { propertyCode: 'NOPE99' });
    expect(link.status).toBe(404);
  });

  it('404s on the public profile for an unknown property code', async () => {
    const res = await fetch(`${baseUrl}/api/profile/NOPE99`);
    expect(res.status).toBe(404);
  });

  it('404s building a payment for an unknown property code', async () => {
    const res = await postJson('/api/payments/build', {
      sourceAccount: 'GANYACCOUNT',
      propertyCode: 'NOPE99',
    });
    expect(res.status).toBe(404);
  });
});

describe('property registration end-to-end', () => {
  it('creates a landlord, registers a property, and lists it with a zero payment count', async () => {
    const landlordRes = await postJson('/api/landlords', { walletAddress: `GWALLET_${randomUUID()}` });
    const { id: landlordId } = await json(landlordRes);

    const propertyRes = await postJson('/api/properties', {
      landlordId,
      address: '1 Test St',
      rentAmount: '100',
      currency: 'XLM',
      dueDay: 1,
    });
    expect(propertyRes.status).toBe(201);
    const property = await json(propertyRes);
    expect(property.propertyCode).toHaveLength(6);

    const listRes = await fetch(`${baseUrl}/api/properties?landlordId=${landlordId}`);
    const list = await json(listRes);
    expect(list).toHaveLength(1);
    expect(list[0].payment_count).toBe(0);

    const profileRes = await fetch(`${baseUrl}/api/profile/${property.propertyCode}`);
    expect(profileRes.status).toBe(200);
    const profile = await json(profileRes);
    expect(profile.payments).toEqual([]);
  });

  it('rejects a property creation for a landlord that does not exist', async () => {
    const res = await postJson('/api/properties', {
      landlordId: randomUUID(),
      address: '2 Test St',
      rentAmount: '100',
      currency: 'XLM',
      dueDay: 1,
    });
    expect(res.status).toBe(500);
  });
});
