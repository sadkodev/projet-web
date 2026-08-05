import { TestBed } from '@angular/core/testing';

import { AuthService } from './auth.service';
import { FirebaseService } from '../firebase/firebase.service';

describe('AuthService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  function buildService(): AuthService {
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        {
          provide: FirebaseService,
          useValue: {
            auth: () => null,
          },
        },
      ],
    });

    return TestBed.inject(AuthService);
  }

  it('should create a local demo user when signing in without Firebase', async () => {
    const auth = buildService();

    await auth.signIn('Demo@Example.com', 'any-password');

    expect(auth.isFirebaseAuthReady).toBe(false);
    expect(auth.isSignedIn()).toBe(true);
    expect(auth.currentUser()?.email).toBe('demo@example.com');
    expect(auth.currentUser()?.isDemo).toBe(true);
    expect(auth.providerLabel()).toBe('Demo locale');
    expect(auth.sessionLabel()).toBe('Compte demo local');
    expect(auth.verificationLabel()).toBe('Email non verifie');
    expect(auth.accountLabel()).toBe('demo@example.com');
  });

  it('should support anonymous demo sign-in and sign-out', async () => {
    const auth = buildService();

    await auth.signInAnonymouslyForTests();

    expect(auth.isSignedIn()).toBe(true);
    expect(auth.currentUser()?.isAnonymous).toBe(true);
    expect(auth.sessionLabel()).toBe('Compte demo anonyme');
    expect(auth.providerLabel()).toBe('Demo locale anonyme');

    await auth.signOut();

    expect(auth.isSignedIn()).toBe(false);
    expect(auth.currentUser()).toBeNull();
  });
});
