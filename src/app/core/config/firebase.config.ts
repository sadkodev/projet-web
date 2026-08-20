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

const PLACEHOLDER_MARKERS = ['replace-with', 'YOUR_', 'YOUR-', 'xxxx', '00000000'];

function isPlaceholderValue(value: string): boolean {
  return PLACEHOLDER_MARKERS.some((marker) => value.includes(marker));
}

export function isFirebaseConfigured(config: FirebaseProjectConfig = firebaseConfig): boolean {
  return requiredFirebaseKeys.every((key) => {
    const value = config[key];
    return (
      typeof value === 'string' &&
      value.trim().length > 0 &&
      !isPlaceholderValue(value)
    );
  });
}

export function missingFirebaseKeys(config: FirebaseProjectConfig = firebaseConfig): string[] {
  return requiredFirebaseKeys.filter((key) => {
    const value = config[key];
    return (
      typeof value !== 'string' ||
      value.trim().length === 0 ||
      isPlaceholderValue(value)
    );
  });
}

export function firebaseConfigStatus(config: FirebaseProjectConfig = firebaseConfig): {
  configured: boolean;
  missing: string[];
  reason: string;
} {
  const missing = missingFirebaseKeys(config);
  if (!missing.length) {
    return { configured: true, missing: [], reason: '' };
  }
  return {
    configured: false,
    missing,
    reason:
      'Configuration Firebase incomplète. Exécutez `npm run sync-env` après avoir rempli .env à la racine du projet.',
  };
}
