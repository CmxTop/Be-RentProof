import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';

/** Idempotent by wallet address: a known wallet gets back its existing landlord row. */
export const findOrCreateLandlord = (db: Database.Database, walletAddress: string): { id: string } => {
  const existing = db.prepare('SELECT id FROM landlords WHERE wallet_address = ?').get(walletAddress) as
    | { id: string }
    | undefined;
  if (existing) return existing;

  const id = randomUUID();
  db.prepare('INSERT INTO landlords (id, wallet_address) VALUES (?, ?)').run(id, walletAddress);
  return { id };
};
