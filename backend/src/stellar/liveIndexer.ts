import type Database from 'better-sqlite3';
import { indexPropertyPayments, insertMatchingPayments } from './history';
import { streamAccountPayments } from './horizon';

type PropertyRow = { id: string; landlord_id: string; property_code: string };
type LandlordRow = { id: string; wallet_address: string };

const DISCOVER_INTERVAL_MS = 15000;

/**
 * Replaces interval REST polling with a live Horizon SSE stream per
 * landlord wallet, so a payment shows up on the Rent History Profile in
 * roughly the time it takes Horizon to push the event - not up to one
 * poll interval later.
 *
 * Each landlord wallet gets exactly one stream (payments are received by
 * the landlord's account, not per-property), covering every property
 * under that landlord, including ones registered after the stream
 * opened. A stream only sees payments going forward from when it opens,
 * so a new landlord gets a one-time REST backfill first to catch
 * anything already on-chain.
 *
 * A lightweight periodic pass opens streams for any landlord wallet seen
 * for the first time since startup - cheap enough at MVP scale, avoids
 * needing to hook landlord creation directly into this module.
 */
export const startLiveIndexer = (db: Database.Database): (() => void) => {
  const streamedLandlordIds = new Set<string>();
  const closeFns: Array<() => void> = [];

  const propertiesForLandlord = (landlordId: string): PropertyRow[] =>
    db
      .prepare('SELECT id, landlord_id, property_code FROM properties WHERE landlord_id = ?')
      .all(landlordId) as PropertyRow[];

  const discoverNewLandlords = async () => {
    const landlords = db.prepare('SELECT id, wallet_address FROM landlords').all() as LandlordRow[];

    for (const landlord of landlords) {
      if (streamedLandlordIds.has(landlord.id)) continue;
      streamedLandlordIds.add(landlord.id);

      for (const property of propertiesForLandlord(landlord.id)) {
        try {
          await indexPropertyPayments(db, property);
        } catch (err) {
          console.error(`[liveIndexer] backfill failed for property ${property.property_code}:`, err);
        }
      }

      const close = streamAccountPayments(
        landlord.wallet_address,
        (payment) => {
          for (const property of propertiesForLandlord(landlord.id)) {
            insertMatchingPayments(db, property, [payment]);
          }
        },
        (err) => console.error(`[liveIndexer] stream error for landlord ${landlord.id}:`, err),
      );
      closeFns.push(close);
    }
  };

  discoverNewLandlords().catch((err) => console.error('[liveIndexer] initial discovery failed:', err));
  const discoverTimer = setInterval(() => {
    discoverNewLandlords().catch((err) => console.error('[liveIndexer] discovery run failed:', err));
  }, DISCOVER_INTERVAL_MS);

  return () => {
    clearInterval(discoverTimer);
    for (const close of closeFns) close();
  };
};
