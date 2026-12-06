export type LandlordSession = {
  token: string;
  landlordId: string;
  walletAddress: string;
};

const STORAGE_KEY = 'rentproof_landlord_session';

export const getSession = (): LandlordSession | null => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as LandlordSession;
  } catch {
    return null;
  }
};

export const setSession = (session: LandlordSession): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
};

export const clearSession = (): void => {
  localStorage.removeItem(STORAGE_KEY);
};
