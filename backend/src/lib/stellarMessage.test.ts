import { describe, expect, it } from 'vitest';
import { verifyStellarMessageSignature } from './stellarMessage';

// Known-answer test vector published in SEP-0053 itself:
// https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0053.md
const SEP53_ADDRESS = 'GBXFXNDLV4LSWA4VB7YIL5GBD7BVNR22SGBTDKMO2SBZZHDXSKZYCP7L';
const SEP53_MESSAGE = 'Hello, World!';
const SEP53_SIGNATURE_BASE64 =
  'fO5dbYhXUhBMhe6kId/cuVq/AfEnHRHEvsP8vXh03M1uLpi5e46yO2Q8rEBzu3feXQewcQE5GArp88u6ePK6BA==';

describe('verifyStellarMessageSignature', () => {
  it('verifies the SEP-53 spec known-answer test vector', () => {
    const signature = Buffer.from(SEP53_SIGNATURE_BASE64, 'base64');
    expect(verifyStellarMessageSignature(SEP53_ADDRESS, SEP53_MESSAGE, signature)).toBe(true);
  });

  it('rejects the same signature against a different message', () => {
    const signature = Buffer.from(SEP53_SIGNATURE_BASE64, 'base64');
    expect(verifyStellarMessageSignature(SEP53_ADDRESS, 'Hello, World?', signature)).toBe(false);
  });

  it('rejects a tampered signature', () => {
    const signature = Buffer.from(SEP53_SIGNATURE_BASE64, 'base64');
    signature[0] ^= 0xff;
    expect(verifyStellarMessageSignature(SEP53_ADDRESS, SEP53_MESSAGE, signature)).toBe(false);
  });

  it('rejects an invalid wallet address without throwing', () => {
    const signature = Buffer.from(SEP53_SIGNATURE_BASE64, 'base64');
    expect(verifyStellarMessageSignature('not-a-valid-address', SEP53_MESSAGE, signature)).toBe(false);
  });
});
