import type Database from 'better-sqlite3';
import { Router } from 'express';
import { z } from 'zod';
import { createChallenge, consumeChallenge } from '../lib/challengeStore';
import { findOrCreateLandlord } from '../lib/landlords';
import { createSessionToken } from '../lib/sessionToken';
import { verifyStellarMessageSignature } from '../lib/stellarMessage';

const challengeSchema = z.object({
  walletAddress: z.string().min(1),
});

const verifySchema = z.object({
  walletAddress: z.string().min(1),
  signature: z.string().min(1),
});

export const createAuthRouter = (db: Database.Database): Router => {
  const router = Router();

  router.post('/challenge', (req, res) => {
    const parsed = challengeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    const message = createChallenge(parsed.data.walletAddress);
    res.json({ message });
  });

  router.post('/verify', (req, res) => {
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    const { walletAddress, signature } = parsed.data;
    const message = consumeChallenge(walletAddress);
    if (!message) {
      res.status(400).json({ error: 'No pending challenge for this wallet, or it expired. Request a new one.' });
      return;
    }

    let signatureBuffer: Buffer;
    try {
      signatureBuffer = Buffer.from(signature, 'base64');
    } catch {
      res.status(400).json({ error: 'signature must be base64-encoded' });
      return;
    }

    if (!verifyStellarMessageSignature(walletAddress, message, signatureBuffer)) {
      res.status(401).json({ error: 'Signature verification failed' });
      return;
    }

    const landlord = findOrCreateLandlord(db, walletAddress);
    const token = createSessionToken({ landlordId: landlord.id, walletAddress });

    res.json({ token, landlordId: landlord.id, walletAddress });
  });

  return router;
};
