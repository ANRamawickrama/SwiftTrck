import dotenv from 'dotenv';

dotenv.config();

export const config = {
  appPort: Number(process.env.APP_PORT || 4000),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'swiftlogistics-dev-secret',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017',
  mongoDbName: process.env.MONGO_DB_NAME || 'swiftTrack',
  cmsUrl: process.env.CMS_URL || 'http://localhost:4101/soap',
  rosUrl: process.env.ROS_URL || 'http://localhost:4102',
  wmsHost: process.env.WMS_HOST || '127.0.0.1',
  wmsPort: Number(process.env.WMS_PORT || 4103),
  queuePollMs: Number(process.env.QUEUE_POLL_MS || 800),
  maxRetries: Number(process.env.MAX_RETRIES || 5),
};
