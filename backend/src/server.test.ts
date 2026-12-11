import { Keypair } from '@stellar/stellar-sdk';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashStellarMessage } from './lib/stellarMessage';
import { createServer } from './server';

const TEST_DATA_DIR = 'data/test';
const dbPath = `${TEST_DATA_DIR}/${randomUUID()}.db`;

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  if (!existsSync(TEST_DATA_DIR)) mkdirSync(TEST_DATA_DIR, { recursive: true });

  const app = createServer({ dbPath, startIndexer: false });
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

/** Simulates a real wallet signing in: challenge -> SEP-53 sign -> verify. */
const signInAsLandlord = async (
  keypair: Keypair,
): Promise<{ token: string; landlordId: string; walletAddress: string }> => {
  const challengeRes = await postJson('/api/auth/challenge', { walletAddress: keypair.publicKey() });
  const { message } = await json(challengeRes);
  const signature = Buffer.from(keypair.sign(hashStellarMessage(message))).toString('base64');
  const verifyRes = await postJson('/api/auth/verify', { walletAddress: keypair.publicKey(), signature });
  return json(verifyRes);
};

const authHeader = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('GET /health', () => {
  it('reports ok', async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });
});

describe('wallet-signature auth', () => {
  it('signs in a wallet via challenge/verify and returns a usable session', async () => {
    const keypair = Keypair.random();
    const session = await signInAsLandlord(keypair);

    expect(session.walletAddress).toBe(keypair.publicKey());
    expect(session.token).toBeTruthy();
  });

  it('returns the same landlord id for the same wallet across separate sign-ins', async () => {
    const keypair = Keypair.random();
    const first = await signInAsLandlord(keypair);
    const second = await signInAsLandlord(keypair);

    expect(second.landlordId).toBe(first.landlordId);
  });

  it('rejects verify with a signature from the wrong keypair', async () => {
    const keypair = Keypair.random();
    const impostor = Keypair.random();

    const challengeRes = await postJson('/api/auth/challenge', { walletAddress: keypair.publicKey() });
    const { message } = await json(challengeRes);
    const signature = Buffer.from(impostor.sign(hashStellarMessage(message))).toString('base64');

    const verifyRes = await postJson('/api/auth/verify', { walletAddress: keypair.publicKey(), signature });
    expect(verifyRes.status).toBe(401);
  });

  it('rejects verify with no pending challenge', async () => {
    const keypair = Keypair.random();
    const signature = Buffer.from(keypair.sign(hashStellarMessage('never requested'))).toString('base64');

    const verifyRes = await postJson('/api/auth/verify', { walletAddress: keypair.publicKey(), signature });
    expect(verifyRes.status).toBe(400);
  });

  it('rejects a challenge replayed a second time', async () => {
    const keypair = Keypair.random();
    const challengeRes = await postJson('/api/auth/challenge', { walletAddress: keypair.publicKey() });
    const { message } = await json(challengeRes);
    const signature = Buffer.from(keypair.sign(hashStellarMessage(message))).toString('base64');

    const first = await postJson('/api/auth/verify', { walletAddress: keypair.publicKey(), signature });
    const second = await postJson('/api/auth/verify', { walletAddress: keypair.publicKey(), signature });

    expect(first.status).toBe(200);
    expect(second.status).toBe(400);
  });
});

describe('multi-property tenant linking + aggregated profile', () => {
  it('creates a tenant with a 6-character tenant code', async () => {
    const res = await postJson('/api/tenants', { displayName: 'Demo Tenant' });
    const tenant = await json(res);
    expect(tenant.tenantCode).toHaveLength(6);
  });

  it('links a tenant to two different properties and lists both', async () => {
    const landlord = await signInAsLandlord(Keypair.random());
    const makeProperty = async (address: string) => {
      const res = await fetch(`${baseUrl}/api/properties`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader(landlord.token) },
        body: JSON.stringify({ address, rentAmount: '100', currency: 'XLM', dueDay: 1 }),
      });
      return json(res);
    };

    const propertyA = await makeProperty('Property A');
    const propertyB = await makeProperty('Property B');

    const tenant = await json(await postJson('/api/tenants', { displayName: 'Demo Tenant' }));
    await postJson(`/api/tenants/${tenant.id}/link`, { propertyCode: propertyA.propertyCode });
    await postJson(`/api/tenants/${tenant.id}/link`, { propertyCode: propertyB.propertyCode });

    const tenantRes = await fetch(`${baseUrl}/api/tenants/${tenant.id}`);
    const tenantBody = await json(tenantRes);
    expect(tenantBody.properties).toHaveLength(2);

    const aggregateRes = await fetch(`${baseUrl}/api/profile/tenant/${tenant.tenantCode}`);
    expect(aggregateRes.status).toBe(200);
    const aggregate = await json(aggregateRes);
    expect(aggregate.properties).toHaveLength(2);
  });

  it('is idempotent when relinking the same property twice', async () => {
    const landlord = await signInAsLandlord(Keypair.random());
    const propertyRes = await fetch(`${baseUrl}/api/properties`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader(landlord.token) },
      body: JSON.stringify({ address: 'Relink Test', rentAmount: '100', currency: 'XLM', dueDay: 1 }),
    });
    const property = await json(propertyRes);

    const tenant = await json(await postJson('/api/tenants', { displayName: 'Demo Tenant' }));
    const first = await postJson(`/api/tenants/${tenant.id}/link`, { propertyCode: property.propertyCode });
    const second = await postJson(`/api/tenants/${tenant.id}/link`, { propertyCode: property.propertyCode });

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    const tenantBody = await json(await fetch(`${baseUrl}/api/tenants/${tenant.id}`));
    expect(tenantBody.properties).toHaveLength(1);
  });

  it('404s linking a property to a tenant that does not exist', async () => {
    const landlord = await signInAsLandlord(Keypair.random());
    const propertyRes = await fetch(`${baseUrl}/api/properties`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader(landlord.token) },
      body: JSON.stringify({ address: 'Ghost Tenant Test', rentAmount: '100', currency: 'XLM', dueDay: 1 }),
    });
    const property = await json(propertyRes);

    const res = await postJson(`/api/tenants/${randomUUID()}/link`, { propertyCode: property.propertyCode });
    expect(res.status).toBe(404);
  });

  it('404s the aggregated profile for an unknown tenant code', async () => {
    const res = await fetch(`${baseUrl}/api/profile/tenant/NOPE99`);
    expect(res.status).toBe(404);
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

describe('property registration end-to-end (auth-gated)', () => {
  it('registers a property for the signed-in wallet and lists it with a zero payment count', async () => {
    const landlord = await signInAsLandlord(Keypair.random());

    const propertyRes = await fetch(`${baseUrl}/api/properties`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader(landlord.token) },
      body: JSON.stringify({ address: '1 Test St', rentAmount: '100', currency: 'XLM', dueDay: 1 }),
    });
    expect(propertyRes.status).toBe(201);
    const property = await json(propertyRes);
    expect(property.propertyCode).toHaveLength(6);

    const listRes = await fetch(`${baseUrl}/api/properties`, { headers: authHeader(landlord.token) });
    const list = await json(listRes);
    expect(list).toHaveLength(1);
    expect(list[0].payment_count).toBe(0);

    const profileRes = await fetch(`${baseUrl}/api/profile/${property.propertyCode}`);
    expect(profileRes.status).toBe(200);
    const profile = await json(profileRes);
    expect(profile.payments).toEqual([]);
  });

  it('ignores a landlordId supplied in the body - the session always wins', async () => {
    const real = await signInAsLandlord(Keypair.random());
    const someoneElse = await signInAsLandlord(Keypair.random());

    const propertyRes = await fetch(`${baseUrl}/api/properties`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader(real.token) },
      body: JSON.stringify({
        landlordId: someoneElse.landlordId,
        address: '2 Test St',
        rentAmount: '100',
        currency: 'XLM',
        dueDay: 1,
      }),
    });
    expect(propertyRes.status).toBe(201);

    const myList = await json(await fetch(`${baseUrl}/api/properties`, { headers: authHeader(real.token) }));
    const theirList = await json(
      await fetch(`${baseUrl}/api/properties`, { headers: authHeader(someoneElse.token) }),
    );
    expect(myList).toHaveLength(1);
    expect(theirList).toHaveLength(0);
  });

  it('401s creating or listing properties without a session', async () => {
    const createRes = await postJson('/api/properties', {
      address: '3 Test St',
      rentAmount: '100',
      currency: 'XLM',
      dueDay: 1,
    });
    expect(createRes.status).toBe(401);

    const listRes = await fetch(`${baseUrl}/api/properties`);
    expect(listRes.status).toBe(401);
  });

  it('401s with a garbage bearer token', async () => {
    const res = await fetch(`${baseUrl}/api/properties`, { headers: authHeader('not-a-real-token') });
    expect(res.status).toBe(401);
  });
});
