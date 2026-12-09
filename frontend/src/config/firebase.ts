import { initializeApp, getApps } from 'firebase/app';
import {
  connectFirestoreEmulator,
  getFirestore,
  Firestore,
} from 'firebase/firestore';

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || 'resqflow-ai-demo';
const useEmulator = import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true';

let firestoreInstance: Firestore | null = null;
let emulatorConnected = false;

export function isFirebaseRealtimeEnabled(): boolean {
  return Boolean(apiKey) || useEmulator;
}

export function getFirebaseDb(): Firestore | null {
  if (!isFirebaseRealtimeEnabled()) return null;

  if (!firestoreInstance) {
    const app =
      getApps()[0] ??
      initializeApp({
        apiKey: apiKey || 'demo-emulator-key',
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
        projectId,
        storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
        messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
        appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:000000000000:web:resqflow',
      });

    firestoreInstance = getFirestore(app);
    if (useEmulator && !emulatorConnected) {
      connectFirestoreEmulator(firestoreInstance, '127.0.0.1', 8080);
      emulatorConnected = true;
    }
  }

  return firestoreInstance;
}
