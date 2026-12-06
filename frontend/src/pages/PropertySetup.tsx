import { FormEvent, useState } from 'react';
import { useLandlordSession } from '../hooks/useLandlordSession';
import { api } from '../lib/api';

export function PropertySetup() {
  const { session, connecting, error: connectError, connect, disconnect } = useLandlordSession();
  const [address, setAddress] = useState('');
  const [rentAmount, setRentAmount] = useState('');
  const [currency, setCurrency] = useState<'USDC' | 'XLM'>('USDC');
  const [dueDay, setDueDay] = useState(1);
  const [propertyCode, setPropertyCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const property = await api.createProperty({ address, rentAmount, currency, dueDay });
      setPropertyCode(property.propertyCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  if (!session) {
    return (
      <section>
        <h1>Property Setup</h1>
        <p>Connect your Stellar wallet to register a property. You'll sign a message with Freighter to prove you own it - no transaction, no funds involved.</p>
        <button type="button" onClick={connect} disabled={connecting}>
          {connecting ? 'Connecting…' : 'Connect Wallet'}
        </button>
        {connectError && <p role="alert">{connectError}</p>}
      </section>
    );
  }

  if (propertyCode) {
    return (
      <section>
        <h1>Property registered</h1>
        <p>Share this code with your tenant so they can link to this property:</p>
        <p>
          <strong style={{ fontSize: '1.5rem' }}>{propertyCode}</strong>
        </p>
      </section>
    );
  }

  return (
    <section>
      <h1>Property Setup</h1>
      <p>
        Connected as <code>{session.walletAddress}</code>.{' '}
        <button type="button" onClick={disconnect}>
          Disconnect
        </button>
      </p>
      <form onSubmit={handleSubmit}>
        <label>
          Property address
          <input value={address} onChange={(e) => setAddress(e.target.value)} required />
        </label>
        <label>
          Monthly rent amount
          <input value={rentAmount} onChange={(e) => setRentAmount(e.target.value)} required />
        </label>
        <label>
          Currency
          <select value={currency} onChange={(e) => setCurrency(e.target.value as 'USDC' | 'XLM')}>
            <option value="USDC">USDC</option>
            <option value="XLM">XLM</option>
          </select>
        </label>
        <label>
          Due day of month
          <input
            type="number"
            min={1}
            max={28}
            value={dueDay}
            onChange={(e) => setDueDay(Number(e.target.value))}
            required
          />
        </label>
        <button type="submit" disabled={submitting}>
          {submitting ? 'Registering…' : 'Register property'}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
