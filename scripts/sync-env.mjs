#!/usr/bin/env node
// Génère src/environments/environment.ts à partir du fichier .env à la racine.
// À exécuter avant `ng serve` et `ng build` (via `prestart` / `prebuild`).
// Aucune dépendance externe : parser .env minimaliste intégré.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exit } from 'node:process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = resolve(root, '.env');
const envExamplePath = resolve(root, '.env-example');
const targetPath = resolve(root, 'src/environments/environment.ts');

const REQUIRED = [
  'FIREBASE_API_KEY',
  'FIREBASE_AUTH_DOMAIN',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_STORAGE_BUCKET',
  'FIREBASE_MESSAGING_SENDER_ID',
  'FIREBASE_APP_ID',
];

const PLACEHOLDER_MARKERS = ['YOUR_', 'replace-with'];

function isPlaceholder(value) {
  return PLACEHOLDER_MARKERS.some((marker) => value.includes(marker));
}

function parseEnv(content) {
  const vars = {};
  for (const lineRaw of content.split(/\r?\n/)) {
    const line = lineRaw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    vars[key] = value;
  }
  return vars;
}

function fail(message) {
  console.error(`[sync-env] ${message}`);
  exit(1);
}

if (!existsSync(envPath)) {
  fail(
    `Aucun fichier .env trouvé à la racine.\n` +
      `Copier .env-example sous .env puis remplir les valeurs Firebase :\n` +
      `  cp .env-example .env`,
  );
}

const env = parseEnv(readFileSync(envPath, 'utf8'));

const missing = REQUIRED.filter((key) => !env[key] || isPlaceholder(env[key]));
if (missing.length) {
  fail(
    `Variables manquantes ou non remplies dans .env :\n  - ${missing.join('\n  - ')}\n` +
      `Voir .env-example pour la liste complète.`,
  );
}

const production = String(env.APP_PRODUCTION ?? 'false').trim().toLowerCase() === 'true';
const measurementId = env.FIREBASE_MEASUREMENT_ID?.trim() ?? '';

const firebaseBlock = [
  `    apiKey: ${JSON.stringify(env.FIREBASE_API_KEY)},`,
  `    authDomain: ${JSON.stringify(env.FIREBASE_AUTH_DOMAIN)},`,
  `    projectId: ${JSON.stringify(env.FIREBASE_PROJECT_ID)},`,
  `    storageBucket: ${JSON.stringify(env.FIREBASE_STORAGE_BUCKET)},`,
  `    messagingSenderId: ${JSON.stringify(env.FIREBASE_MESSAGING_SENDER_ID)},`,
  `    appId: ${JSON.stringify(env.FIREBASE_APP_ID)},`,
  measurementId ? `    measurementId: ${JSON.stringify(measurementId)},` : '',
]
  .filter(Boolean)
  .join('\n');

const content = `// FICHIER GÉNÉRÉ — ne pas éditer manuellement.
// Source : .env à la racine du projet. Script : scripts/sync-env.mjs.
import type { FirebaseProjectConfig } from '../app/core/config/firebase.config';

export const environment = {
  production: ${production},
  firebase: {
${firebaseBlock}
  } satisfies FirebaseProjectConfig,
};
`;

mkdirSync(dirname(targetPath), { recursive: true });
writeFileSync(targetPath, content, 'utf8');
console.log('[sync-env] src/environments/environment.ts généré.');
console.log(`[sync-env] production=${production} projectId=${env.FIREBASE_PROJECT_ID}`);
