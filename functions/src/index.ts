import { onRequest } from 'firebase-functions/v2/https';
import { createApp } from './app';

const expressApp = createApp();

export const api = onRequest(
  {
    region: 'us-central1',
    cors: true,
  },
  expressApp
);
