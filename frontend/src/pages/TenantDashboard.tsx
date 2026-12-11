import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, LinkedProperty } from '../lib/api';
import { connectFreighter, signWithFreighter } from '../lib/stellar';
import { getTenantIdentity, setTenantIdentity, TenantIdentity } from '../lib/tenantIdentity';

export function TenantDashboard() {
  const [identity, setIdentityState] = useState<TenantIdentity | null>(() => getTenantIdentity());
  const [properties, setProperties] = useState<LinkedProperty[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [propertyCode, setPropertyCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [newPropertyCode, setNewPropertyCode] = useState('');
  const [linking, setLinking] = useState(false);

  const [payingCode, setPayingCode] = useState<string | null>(null);
  const [paymentResults, setPaymentResults] = useState<Record<string, string>>({});

  const refreshProperties = async (tenantId: string) => {
    setLoading(true);
    try {
      const details = await api.getTenant(tenantId);
      setProperties(details.properties);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (identity) refreshProperties(identity.tenantId);
  }, [identity?.tenantId]);

  const handleInitialLink = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const tenant = await api.createTenant(displayName);
      await api.linkTenantToProperty(tenant.id, propertyCode);
      const newIdentity: TenantIdentity = { tenantId: tenant.id, tenantCode: tenant.tenantCode, displayName };
      setTenantIdentity(newIdentity);
      setIdentityState(newIdentity);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLinkAnother = async (event: FormEvent) => {
    event.preventDefault();
    if (!identity) return;
    setError(null);
    setLinking(true);
    try {
      await api.linkTenantToProperty(identity.tenantId, newPropertyCode);
      setNewPropertyCode('');
      await refreshProperties(identity.tenantId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLinking(false);
    }
  };

  const payWithFreighter = async (code: string) => {
    setError(null);
    setPayingCode(code);
    try {
      const address = await connectFreighter();
      const { xdr, networkPassphrase } = await api.buildPayment(address, code);
      const signedXdr = await signWithFreighter(xdr, networkPassphrase);
      const { transactionHash } = await api.submitPayment(signedXdr);
      setPaymentResults((prev) => ({ ...prev, [code]: transactionHash }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setPayingCode(null);
    }
  };

  const payWithDemoAccount = async (code: string) => {
    setError(null);
    setPayingCode(code);
    try {
      const { transactionHash } = await api.demoPay(code);
      setPaymentResults((prev) => ({ ...prev, [code]: transactionHash }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo payment failed');
    } finally {
      setPayingCode(null);
    }
  };

  if (!identity) {
    return (
      <section>
        <h1>Tenant Dashboard</h1>
        <form onSubmit={handleInitialLink}>
          <label>
            Your name
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
          </label>
          <label>
            Property code
            <input value={propertyCode} onChange={(e) => setPropertyCode(e.target.value)} required />
          </label>
          <button type="submit" disabled={submitting}>
            {submitting ? 'Linking…' : 'Link to property'}
          </button>
        </form>
        {error && <p role="alert">{error}</p>}
      </section>
    );
  }

  return (
    <section>
      <h1>Tenant Dashboard</h1>
      <p>
        Your Rent History Profile (share this with a future landlord):{' '}
        <Link to={`/profile/tenant/${identity.tenantCode}`}>/profile/tenant/{identity.tenantCode}</Link>
      </p>

      {loading && <p>Loading…</p>}
      {error && <p role="alert">{error}</p>}

      {properties && properties.length > 0 && (
        <ul>
          {properties.map((property) => (
            <li key={property.property_code}>
              <p>
                {property.address} — {property.rent_amount} {property.currency}
              </p>
              {paymentResults[property.property_code] ? (
                <p>
                  Payment submitted.{' '}
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${paymentResults[property.property_code]}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View transaction
                  </a>{' '}
                  · <Link to={`/profile/${property.property_code}`}>Property profile</Link>
                </p>
              ) : (
                <p>
                  <button
                    type="button"
                    onClick={() => payWithFreighter(property.property_code)}
                    disabled={payingCode === property.property_code}
                  >
                    {payingCode === property.property_code ? 'Paying…' : 'Pay rent with Freighter'}
                  </button>{' '}
                  <button
                    type="button"
                    onClick={() => payWithDemoAccount(property.property_code)}
                    disabled={payingCode === property.property_code}
                  >
                    {payingCode === property.property_code ? 'Paying…' : 'Pay with a demo Testnet account'}
                  </button>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleLinkAnother}>
        <label>
          Link another property
          <input value={newPropertyCode} onChange={(e) => setNewPropertyCode(e.target.value)} required />
        </label>
        <button type="submit" disabled={linking}>
          {linking ? 'Linking…' : 'Link property'}
        </button>
      </form>
    </section>
  );
}
