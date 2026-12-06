import { isConnected, requestAccess, signMessage, signTransaction } from '@stellar/freighter-api';

export const isFreighterAvailable = async (): Promise<boolean> => {
  const result = await isConnected();
  return !result.error && result.isConnected;
};

export const connectFreighter = async (): Promise<string> => {
  const result = await requestAccess();
  if (result.error) {
    throw new Error(result.error.message ?? 'Freighter access was denied');
  }
  return result.address;
};

export const signWithFreighter = async (xdr: string, networkPassphrase: string): Promise<string> => {
  const result = await signTransaction(xdr, { networkPassphrase });
  if (result.error) {
    throw new Error(result.error.message ?? 'Freighter signing failed');
  }
  return result.signedTxXdr;
};

/**
 * Signs a plain text message with Freighter (SEP-0053) and returns the
 * signature as base64, normalizing Freighter's two response shapes: newer
 * versions return signedMessage as a base64 string already; older ones
 * return it as a Buffer-like object that still needs base64 encoding.
 */
export const signMessageWithFreighter = async (message: string, address: string): Promise<string> => {
  const result = await signMessage(message, { address });
  if (result.error) {
    throw new Error(result.error.message ?? 'Freighter message signing failed');
  }
  if (!result.signedMessage) {
    throw new Error('Freighter returned no signature');
  }
  return typeof result.signedMessage === 'string'
    ? result.signedMessage
    : result.signedMessage.toString('base64');
};
