declare namespace Express {
  export interface Request {
    landlord?: { id: string; walletAddress: string };
  }
}
