import { describe, expect, it } from 'vitest';
import { createSessionToken, verifySessionToken } from './sessionToken';

describe('session tokens', () => {
  it('round-trips a valid token', () => {
    const token = createSessionToken({ landlordId: 'landlord-1', walletAddress: 'GWALLET' });
    expect(verifySessionToken(token)).toEqual({ landlordId: 'landlord-1', walletAddress: 'GWALLET' });
  });

  it('rejects a tampered payload', () => {
    const token = createSessionToken({ landlordId: 'landlord-1', walletAddress: 'GWALLET' });
    const [data, signature] = token.split('.');
    const tamperedData = Buffer.from(
      JSON.stringify({ landlordId: 'someone-elses-id', walletAddress: 'GWALLET', exp: Date.now() + 10000 }),
    ).toString('base64url');
    expect(verifySessionToken(`${tamperedData}.${signature}`)).toBeNull();
  });

  it('rejects a tampered signature', () => {
    const token = createSessionToken({ landlordId: 'landlord-1', walletAddress: 'GWALLET' });
    const [data] = token.split('.');
    expect(verifySessionToken(`${data}.not-the-real-signature`)).toBeNull();
  });

  it('rejects an expired token', () => {
    const token = createSessionToken({ landlordId: 'landlord-1', walletAddress: 'GWALLET' }, -1000);
    expect(verifySessionToken(token)).toBeNull();
  });

  it('rejects a malformed token', () => {
    expect(verifySessionToken('not-a-real-token')).toBeNull();
    expect(verifySessionToken('')).toBeNull();
  });
});
