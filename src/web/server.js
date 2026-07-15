import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiRouter } from './api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '..', '..', 'public');

export function createWebApp(bot) {
  const app = express();
  app.use(express.json());
  app.use(express.static(publicDir));
  app.use('/api', createApiRouter(bot));
  return app;
}
