import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PaymentsTable } from '../components/PaymentsTable';
import { api, ProfileResponse } from '../lib/api';

export function RentHistoryProfile() {
  const { propertyCode } = useParams<{ propertyCode: string }>();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!propertyCode) return;
    api
      .getProfile(propertyCode)
      .then(setProfile)
      .catch((err) => setError(err instanceof Error ? err.message : 'Something went wrong'));
  }, [propertyCode]);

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
      <p>Property code: {propertyCode}</p>
      <PaymentsTable payments={profile.payments} />
    </section>
  );
}
