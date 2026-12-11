import { getSession } from './session';

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(body.error ? JSON.stringify(body.error) : response.statusText, response.status);
  }

  return response.json();
}

const authHeaders = (): HeadersInit => {
  const session = getSession();
  if (!session) throw new ApiError('Not signed in - connect a wallet first', 401);
  return { Authorization: `Bearer ${session.token}` };
};

export type Property = {
  id: string;
  propertyCode: string;
  address: string;
  rentAmount: string;
  currency: 'USDC' | 'XLM';
  dueDay: number;
};
export type PropertyWithPaymentCount = {
  id: string;
  property_code: string;
  address: string;
  rent_amount: string;
  currency: 'USDC' | 'XLM';
  due_day: number;
  payment_count: number;
};
export type Tenant = { id: string; displayName: string; tenantCode: string };
export type LinkedProperty = {
  property_code: string;
  address: string;
  rent_amount: string;
  currency: 'USDC' | 'XLM';
};
export type TenantDetails = {
  id: string;
  display_name: string;
  tenant_code: string;
  properties: LinkedProperty[];
};
export type RentPayment = {
  transaction_hash: string;
  amount: string;
  asset: string;
  paid_at: string;
  status: string;
};
export type ProfileResponse = { property: Record<string, unknown>; payments: RentPayment[] };
export type TenantProfileResponse = {
  tenant: { displayName: string; tenantCode: string };
  properties: Array<{ property: Record<string, unknown>; payments: RentPayment[] }>;
};

export const api = {
  getAuthChallenge: (walletAddress: string) =>
    request<{ message: string }>('/api/auth/challenge', {
      method: 'POST',
      body: JSON.stringify({ walletAddress }),
    }),

  verifyAuthChallenge: (walletAddress: string, signature: string) =>
    request<{ token: string; landlordId: string; walletAddress: string }>('/api/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ walletAddress, signature }),
    }),

  createProperty: (input: { address: string; rentAmount: string; currency: 'USDC' | 'XLM'; dueDay: number }) =>
    request<Property>('/api/properties', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(input),
    }),

  listMyProperties: () =>
    request<PropertyWithPaymentCount[]>('/api/properties', { headers: authHeaders() }),

  createTenant: (displayName: string) =>
    request<Tenant>('/api/tenants', { method: 'POST', body: JSON.stringify({ displayName }) }),

  linkTenantToProperty: (tenantId: string, propertyCode: string) =>
    request<{ tenantId: string; propertyId: string }>(`/api/tenants/${tenantId}/link`, {
      method: 'POST',
      body: JSON.stringify({ propertyCode }),
    }),

  getTenant: (tenantId: string) => request<TenantDetails>(`/api/tenants/${tenantId}`),

  getProfile: (propertyCode: string) => request<ProfileResponse>(`/api/profile/${propertyCode}`),

  getTenantProfile: (tenantCode: string) =>
    request<TenantProfileResponse>(`/api/profile/tenant/${tenantCode}`),

  buildPayment: (sourceAccount: string, propertyCode: string) =>
    request<{ xdr: string; networkPassphrase: string }>('/api/payments/build', {
      method: 'POST',
      body: JSON.stringify({ sourceAccount, propertyCode }),
    }),

  submitPayment: (signedXdr: string) =>
    request<{ transactionHash: string }>('/api/payments/submit', {
      method: 'POST',
      body: JSON.stringify({ signedXdr }),
    }),

  demoPay: (propertyCode: string) =>
    request<{ transactionHash: string; demoAccount: string }>('/api/payments/demo-pay', {
      method: 'POST',
      body: JSON.stringify({ propertyCode }),
    }),
};
