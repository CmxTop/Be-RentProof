import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLandlordSession } from '../hooks/useLandlordSession';
import { api, PropertyWithPaymentCount } from '../lib/api';

export function LandlordDashboard() {
  const { session, connecting, error: connectError, connect, disconnect } = useLandlordSession();
  const [properties, setProperties] = useState<PropertyWithPaymentCount[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!session) {
      setProperties(null);
      return;
    }
    setError(null);
    setLoading(true);
    api
      .listMyProperties()
      .then(setProperties)
      .catch((err) => setError(err instanceof Error ? err.message : 'Something went wrong'))
      .finally(() => setLoading(false));
  }, [session]);

  if (!session) {
    return (
      <section>
        <h1>Landlord Dashboard</h1>
        <p>Connect your Stellar wallet to see your properties and the payments they've received.</p>
        <button type="button" onClick={connect} disabled={connecting}>
          {connecting ? 'Connecting…' : 'Connect Wallet'}
        </button>
        {connectError && <p role="alert">{connectError}</p>}
      </section>
    );
  }

  return (
    <section>
      <h1>Landlord Dashboard</h1>
      <p>
        Connected as <code>{session.walletAddress}</code>.{' '}
        <button type="button" onClick={disconnect}>
          Disconnect
        </button>
      </p>
      {loading && <p>Loading…</p>}
      {error && <p role="alert">{error}</p>}

      {properties && (
        <div>
          {properties.length === 0 ? (
            <p>
              No properties yet. <Link to="/property/setup">Register one</Link>.
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Address</th>
                  <th>Rent</th>
                  <th>Payments received</th>
                  <th>Profile</th>
                </tr>
              </thead>
              <tbody>
                {properties.map((property) => (
                  <tr key={property.id}>
                    <td>{property.property_code}</td>
                    <td>{property.address}</td>
                    <td>
                      {property.rent_amount} {property.currency}
                    </td>
                    <td>{property.payment_count}</td>
                    <td>
                      <Link to={`/profile/${property.property_code}`}>View</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}
