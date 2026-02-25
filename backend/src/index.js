import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import http from 'http';
import { Server } from 'socket.io';
import { config } from './config.js';
import { apiRouter } from './api/routes.js';
import { eventBus } from './core/eventBus.js';
import { startWorker } from './core/worker.js';
import { store } from './core/store.js';
import { startCmsMockServer } from './mock/cmsMockSoapServer.js';
import { startRosMockServer } from './mock/rosMockRestServer.js';
import { startWmsMockServer } from './mock/wmsMockTcpServer.js';

await store.init();

const cmsServer = startCmsMockServer();
const rosServer = startRosMockServer();
const wmsServer = startWmsMockServer();

const app = express();
app.use(helmet());
app.use(
  cors({
    origin: config.corsOrigin,
    methods: ['GET', 'POST'],
  })
);
app.use(express.json({ limit: '2mb' }));
app.use('/api', apiRouter);

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: config.corsOrigin },
});

eventBus.on('order.status', (event) => {
  io.emit('order.status', event);
});

const stopWorker = startWorker();

server.listen(config.appPort, () => {
  console.log(`Middleware API listening on :${config.appPort}`);
});

process.on('SIGINT', () => {
  stopWorker();
  cmsServer.close();
  rosServer.close();
  wmsServer.close();
  server.close(async () => {
    await store.close();
    process.exit(0);
  });
});
