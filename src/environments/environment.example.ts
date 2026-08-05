import type { FirebaseProjectConfig } from '../app/core/config/firebase.config';

export const environment = {
  production: false,
  firebase: {
    apiKey: 'YOUR_API_KEY',
    authDomain: 'dev-quebec.firebaseapp.com',
    projectId: 'dev-quebec',
    storageBucket: 'dev-quebec.firebasestorage.app',
    messagingSenderId: 'YOUR_MESSAGING_SENDER_ID',
    appId: 'YOUR_APP_ID',
    measurementId: 'YOUR_MEASUREMENT_ID',
  } satisfies FirebaseProjectConfig,
};
