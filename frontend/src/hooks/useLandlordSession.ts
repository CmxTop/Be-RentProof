import { useState } from 'react';
import { api } from '../lib/api';
import { clearSession, getSession, LandlordSession, setSession as persistSession } from '../lib/session';
import { connectFreighter, signMessageWithFreighter } from '../lib/stellar';

/**
 * Drives the "Connect Wallet" flow shared by PropertySetup and
 * LandlordDashboard: connect Freighter, request a challenge, sign it
 * (SEP-0053), verify it server-side, and persist the resulting session.
 */
export function useLandlordSession() {
  const [session, setSessionState] = useState<LandlordSession | null>(() => getSession());
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = async () => {
    setError(null);
    setConnecting(true);
    try {
      const address = await connectFreighter();
      const { message } = await api.getAuthChallenge(address);
      const signature = await signMessageWithFreighter(message, address);
      const result = await api.verifyAuthChallenge(address, signature);
      const session: LandlordSession = {
        token: result.token,
        landlordId: result.landlordId,
        walletAddress: result.walletAddress,
      };
      persistSession(session);
      setSessionState(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect wallet');
    } finally {
      setConnecting(false);
    }
  };

  const disconnect = () => {
    clearSession();
    setSessionState(null);
  };

  return { session, connecting, error, connect, disconnect };
}
