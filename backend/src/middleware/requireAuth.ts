import type { NextFunction, Request, Response } from 'express';
import { verifySessionToken } from '../lib/sessionToken';

export const requireAuth = (req: Request, res: Response, next: NextFunction): void => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;
  const payload = token ? verifySessionToken(token) : null;

  if (!payload) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  req.landlord = { id: payload.landlordId, walletAddress: payload.walletAddress };
  next();
};
