import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PaymentsTable } from '../components/PaymentsTable';
import { api, TenantProfileResponse } from '../lib/api';

export function TenantRentHistoryProfile() {
  const { tenantCode } = useParams<{ tenantCode: string }>();
  const [profile, setProfile] = useState<TenantProfileResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tenantCode) return;
    api
      .getTenantProfile(tenantCode)
      .then(setProfile)
      .catch((err) => setError(err instanceof Error ? err.message : 'Something went wrong'));
  }, [tenantCode]);

  if (error) {
    return (
      <section>
        <h1>Rent History Profile</h1>
        <p role="alert">{error}</p>
      </section>
    );
  }

  if (!profile) {
    return (
      <section>
        <h1>Rent History Profile</h1>
        <p>Loading…</p>
      </section>
    );
  }

  return (
    <section>
      <h1>Rent History Profile</h1>
      <p>Tenant: {profile.tenant.displayName}</p>
      {profile.properties.length === 0 ? (
        <p>No properties linked yet.</p>
      ) : (
        profile.properties.map(({ property, payments }) => (
          <div key={String(property.id)}>
            <h2>{String(property.address)}</h2>
            <PaymentsTable payments={payments} />
          </div>
        ))
      )}
    </section>
  );
}
