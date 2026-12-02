import cors from 'cors';
import express from 'express';
import { createDatabaseClient } from './db/client';
import { createLandlordsRouter } from './routes/landlords';
import { createPaymentsRouter } from './routes/payments';
import { createProfileRouter } from './routes/profile';
import { createPropertiesRouter } from './routes/properties';
import { createTenantsRouter } from './routes/tenants';
import { startPaymentPoller } from './stellar/poller';

export type CreateServerOptions = {
  dbPath?: string;
  /** Disabled in tests: polling hits live Horizon on an interval, which tests shouldn't depend on. */
  startPoller?: boolean;
};

export const createServer = (options: CreateServerOptions = {}) => {
  const db = createDatabaseClient({ filePath: options.dbPath });

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.use('/api/landlords', createLandlordsRouter(db));
  app.use('/api/properties', createPropertiesRouter(db));
  app.use('/api/tenants', createTenantsRouter(db));
  app.use('/api/profile', createProfileRouter(db));
  app.use('/api/payments', createPaymentsRouter(db));

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  if (options.startPoller ?? true) {
    startPaymentPoller(db);
  }

  return app;
};
