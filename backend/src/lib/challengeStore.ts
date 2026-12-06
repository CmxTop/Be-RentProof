import { randomBytes } from 'node:crypto';

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

type Challenge = {
  message: string;
  expiresAt: number;
};

/**
 * In-memory, one-time-use login challenges keyed by wallet address.
 * A backend restart just means an in-flight login has to restart - nothing
 * durable lives here, same tradeoff already made for the Horizon poller.
 */
const challenges = new Map<string, Challenge>();

export const createChallenge = (walletAddress: string): string => {
  const nonce = randomBytes(16).toString('hex');
  const message = `RentProof login\nWallet: ${walletAddress}\nNonce: ${nonce}\nIssued: ${new Date().toISOString()}`;
  challenges.set(walletAddress, { message, expiresAt: Date.now() + CHALLENGE_TTL_MS });
  return message;
};

/** Returns the pending challenge message for a wallet if unexpired, and consumes it either way. */
export const consumeChallenge = (walletAddress: string): string | null => {
  const challenge = challenges.get(walletAddress);
  challenges.delete(walletAddress);
  if (!challenge || challenge.expiresAt < Date.now()) return null;
  return challenge.message;
};
