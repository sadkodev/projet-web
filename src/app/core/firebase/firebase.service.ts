import { Injectable, computed, isDevMode, signal } from '@angular/core';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

import { firebaseConfig, isFirebaseConfigured } from '../config/firebase.config';

@Injectable({ providedIn: 'root' })
export class FirebaseService {
  readonly configured = isFirebaseConfigured(firebaseConfig);
  readonly app = signal<FirebaseApp | null>(null);
  readonly auth = signal<Auth | null>(null);
  readonly firestore = signal<Firestore | null>(null);
  readonly error = signal('');
  readonly ready = computed(() => !!this.app() && !!this.auth() && !!this.firestore());
  readonly statusLabel = computed(() => {
    if (this.ready()) {
      return 'Firebase actif';
    }

    if (this.error()) {
      return 'Firebase a verifier';
    }

    return isDevMode() ? 'Mode local de développement' : 'Firebase indisponible';
  });

  constructor() {
    if (!this.configured) {
      return;
    }

    try {
      const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
      this.app.set(app);
      this.auth.set(getAuth(app));
      this.firestore.set(getFirestore(app));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Initialisation Firebase impossible.');
    }
  }
}
