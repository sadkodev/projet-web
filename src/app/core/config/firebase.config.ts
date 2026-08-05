import { environment } from '../../../environments/environment';

export interface FirebaseProjectConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

export const firebaseConfig: FirebaseProjectConfig = environment.firebase;

const requiredFirebaseKeys: Array<keyof FirebaseProjectConfig> = [
  'apiKey',
  'authDomain',
  'projectId',
  'storageBucket',
  'messagingSenderId',
  'appId',
];

export function isFirebaseConfigured(config: FirebaseProjectConfig = firebaseConfig): boolean {
  return requiredFirebaseKeys.every((key) => {
    const value = config[key];
    return (
      typeof value === 'string' &&
      value.trim().length > 0 &&
      !value.includes('replace-with') &&
      !value.includes('YOUR_')
    );
  });
}
