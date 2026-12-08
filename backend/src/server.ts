import cors from 'cors';
import express from 'express';
import { createDatabaseClient } from './db/client';
import { createAuthRouter } from './routes/auth';
import { createPaymentsRouter } from './routes/payments';
import { createProfileRouter } from './routes/profile';
import { createPropertiesRouter } from './routes/properties';
import { createTenantsRouter } from './routes/tenants';
import { startLiveIndexer } from './stellar/liveIndexer';

export type CreateServerOptions = {
  dbPath?: string;
  /** Disabled in tests: the live indexer opens real Horizon connections, which tests shouldn't depend on. */
  startIndexer?: boolean;
};

export const createServer = (options: CreateServerOptions = {}) => {
  const db = createDatabaseClient({ filePath: options.dbPath });

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/properties', createPropertiesRouter(db));
  app.use('/api/tenants', createTenantsRouter(db));
  app.use('/api/profile', createProfileRouter(db));
  app.use('/api/payments', createPaymentsRouter(db));

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  if (options.startIndexer ?? true) {
    startLiveIndexer(db);
  }

  return app;
};
