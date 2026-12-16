import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { apiRouter } from './presentation/routes/apiRouter.js';
import { adminRouter } from './presentation/routes/adminRouter.js';
import { checkPgReady } from './infrastructure/pgPool.js';
import { initRealtimeHub } from './infrastructure/realtimeHub.js';

const app = express();
const server = http.createServer(app);
initRealtimeHub(server);

app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use('/uploads', express.static(env.UPLOADS_DIR));

app.get('/api/health', async (_req, res) => {
  res.json({
    status: 'ok',
    service: 'geotwin-3dg-backend',
    postgres: await checkPgReady(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/v1/admin', adminRouter);
app.use('/api/v1', apiRouter);

server.listen(env.PORT, () => {
  console.log(`[GeoTwin 3DG Backend] listening on http://localhost:${env.PORT}`);
});
