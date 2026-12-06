import { createHash } from 'node:crypto';
import { Keypair } from '@stellar/stellar-sdk';

/**
 * SEP-0053 ("Expedited Message Signing/Verification using a Keypair"):
 * https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0053.md
 * Freighter's signMessage implements this. The signed payload is the fixed
 * prefix + the raw message, SHA-256 hashed once; the 32-byte digest (not
 * the raw message) is what gets ed25519-signed/verified.
 */
const SEP53_PREFIX = 'Stellar Signed Message:\n';

export const hashStellarMessage = (message: string): Buffer =>
  createHash('sha256').update(Buffer.concat([Buffer.from(SEP53_PREFIX, 'utf8'), Buffer.from(message, 'utf8')])).digest();

export const verifyStellarMessageSignature = (
  walletAddress: string,
  message: string,
  signature: Buffer,
): boolean => {
  try {
    return Keypair.fromPublicKey(walletAddress).verify(hashStellarMessage(message), signature);
  } catch {
    return false;
  }
};
