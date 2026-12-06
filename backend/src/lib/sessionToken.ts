import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Stateless, HMAC-signed session tokens - no session table. Restarting the
 * backend invalidates every session (SESSION_SECRET resets), which is an
 * acceptable MVP tradeoff: reconnecting a wallet is a two-click action and
 * nothing durable depends on an active session.
 */
const SESSION_SECRET = process.env.SESSION_SECRET ?? randomBytes(32).toString('hex');
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export type SessionPayload = {
  landlordId: string;
  walletAddress: string;
};

type SignedPayload = SessionPayload & { exp: number };

const base64url = (input: Buffer) => input.toString('base64url');

const sign = (data: string): string => base64url(createHmac('sha256', SESSION_SECRET).update(data).digest());

export const createSessionToken = (payload: SessionPayload, ttlMs = SESSION_TTL_MS): string => {
  const signed: SignedPayload = { ...payload, exp: Date.now() + ttlMs };
  const data = base64url(Buffer.from(JSON.stringify(signed), 'utf8'));
  return `${data}.${sign(data)}`;
};

export const verifySessionToken = (token: string): SessionPayload | null => {
  const [data, signature] = token.split('.');
  if (!data || !signature) return null;

  const expected = sign(data);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SignedPayload;
    if (typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    return { landlordId: payload.landlordId, walletAddress: payload.walletAddress };
  } catch {
    return null;
  }
};
