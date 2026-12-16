import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const env = {
  PORT: Number(process.env.PORT ?? 4000),
  JWT_SECRET: process.env.JWT_SECRET ?? 'geotwin-3dg-dev-secret-change-in-prod',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? '7d',
  DATA_DIR: path.resolve(__dirname, '../../data'),
  UPLOADS_DIR: path.resolve(__dirname, '../../uploads'),
};
