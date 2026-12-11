export type TenantIdentity = {
  tenantId: string;
  tenantCode: string;
  displayName: string;
};

const STORAGE_KEY = 'rentproof_tenant_identity';

/**
 * Lighter than lib/session.ts - no token, no auth, since the tenant side
 * stays unauthenticated by design. This just remembers which tenant record
 * is "you" across page reloads, so linking a second property doesn't
 * silently create a duplicate tenant.
 */
export const getTenantIdentity = (): TenantIdentity | null => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as TenantIdentity;
  } catch {
    return null;
  }
};

export const setTenantIdentity = (identity: TenantIdentity): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(identity));
};

export const clearTenantIdentity = (): void => {
  localStorage.removeItem(STORAGE_KEY);
};
