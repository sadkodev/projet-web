import { Injectable, computed, inject, isDevMode, signal } from '@angular/core';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';

import { FirebaseService } from '../firebase/firebase.service';
import { isAuthorizedAdminEmail } from './admin-accounts';
import type { AppUser } from './auth.models';

const LOCAL_DEMO_USER_KEY = 'dev-quebec.demo-user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly firebase = inject(FirebaseService);
  private readonly firebaseAuth = this.firebase.auth();
  private resolveReady: (() => void) | null = null;
  private readonly readyPromise = new Promise<void>((resolve) => {
    this.resolveReady = resolve;
  });

  readonly currentUser = signal<AppUser | null>(
    this.firebaseAuth ? null : isDevMode() ? this.loadDemoUser() : null,
  );
  readonly authState = signal<'idle' | 'loading' | 'ready' | 'error'>(
    this.firebaseAuth ? 'loading' : isDevMode() ? 'ready' : 'error',
  );
  readonly authError = signal('');
  readonly verificationMessage = signal('');
  readonly isFirebaseAuthReady = !!this.firebaseAuth;
  readonly isSignedIn = computed(() => !!this.currentUser());
  readonly isAdmin = computed(() => {
    if (!this.firebaseAuth) {
      return false;
    }

    const user = this.currentUser();
    return !!user
      && !user.isDemo
      && !user.isAnonymous
      && user.isEmailVerified
      && isAuthorizedAdminEmail(user.email);
  });
  readonly accountLabel = computed(() => this.currentUser()?.email ?? 'Aucun compte');
  readonly storageOwnerId = computed(() => this.currentUser()?.uid ?? 'guest');
  readonly providerLabel = computed(() => {
    const user = this.currentUser();

    if (!user) {
      return 'Aucune session';
    }

    if (user.isDemo) {
      return user.isAnonymous ? 'Demo locale anonyme' : 'Demo locale';
    }

    return user.providerIds.map((provider) => this.providerDisplayName(provider)).join(', ');
  });
  readonly sessionLabel = computed(() => {
    const user = this.currentUser();

    if (!user) {
      return 'Aucun compte connecte';
    }

    if (user.isDemo) {
      return user.isAnonymous ? 'Compte demo anonyme' : 'Compte demo local';
    }

    return user.isAnonymous ? 'Session anonyme Firebase' : 'Compte Firebase';
  });
  readonly verificationLabel = computed(() => {
    const user = this.currentUser();

    if (!user) {
      return 'Email non disponible';
    }

    return user.isEmailVerified ? 'Email verifie' : 'Email non verifie';
  });

  constructor() {
    if (!this.firebaseAuth) {
      if (!isDevMode()) {
        this.authError.set('Firebase Authentication est indisponible. Aucune session locale n’est autorisée en production.');
      }
      this.markReady();
      return;
    }

    onAuthStateChanged(
      this.firebaseAuth,
      (user) => {
        this.currentUser.set(user ? this.toAppUser(user) : null);
        this.authState.set('ready');
        this.markReady();
      },
      () => {
        this.currentUser.set(null);
        this.authState.set('error');
        this.authError.set('Impossible de vérifier la session Firebase.');
        this.markReady();
      },
    );
  }

  async waitUntilReady(): Promise<void> {
    if (this.authState() !== 'loading') {
      return;
    }

    await this.readyPromise;
  }

  async signIn(email: string, password: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    this.authError.set('');
    this.verificationMessage.set('');
    this.authState.set('loading');

    try {
      if (this.firebaseAuth) {
        const credential = await signInWithEmailAndPassword(
          this.firebaseAuth,
          normalizedEmail,
          password,
        );
        this.clearDemoUser();
        this.currentUser.set(this.toAppUser(credential.user));
        this.authState.set('ready');
        this.setAdminVerificationReminder(credential.user);
        return;
      }

      if (!isDevMode()) {
        throw new Error('auth/firebase-unavailable');
      }

      this.setDemoUser(normalizedEmail || 'demo@local.test');
      this.authState.set('ready');
    } catch (error) {
      this.authError.set(this.toFriendlyError(error));
      this.authState.set('error');
    }
  }

  async createAccount(email: string, password: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    this.authError.set('');
    this.verificationMessage.set('');
    this.authState.set('loading');

    try {
      if (this.firebaseAuth) {
        const credential = await createUserWithEmailAndPassword(
          this.firebaseAuth,
          normalizedEmail,
          password,
        );
        this.clearDemoUser();
        this.currentUser.set(this.toAppUser(credential.user));
        this.authState.set('ready');

        if (credential.user.email && !credential.user.emailVerified) {
          try {
            await sendEmailVerification(credential.user);
            this.verificationMessage.set(
              'Compte créé. Un courriel de vérification a été envoyé. Vérifiez votre adresse avant d’utiliser un accès administrateur.',
            );
          } catch (error) {
            this.authError.set(this.toFriendlyError(error));
          }
        }
        return;
      }

      if (!isDevMode()) {
        throw new Error('auth/firebase-unavailable');
      }

      this.setDemoUser(normalizedEmail || 'demo@local.test');
      this.authState.set('ready');
    } catch (error) {
      this.authError.set(this.toFriendlyError(error));
      this.authState.set('error');
    }
  }

  async signInWithGoogle(): Promise<void> {
    this.authError.set('');
    this.verificationMessage.set('');

    if (!this.firebaseAuth) {
      this.authError.set('Ajoutez vos cles Firebase pour activer Google.');
      return;
    }

    this.authState.set('loading');

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const credential = await signInWithPopup(this.firebaseAuth, provider);
      this.clearDemoUser();
      this.currentUser.set(this.toAppUser(credential.user));
      this.authState.set('ready');
      this.setAdminVerificationReminder(credential.user);
    } catch (error) {
      this.authError.set(this.toFriendlyError(error));
      this.authState.set('error');
    }
  }

  async signInAnonymouslyForTests(): Promise<void> {
    this.authError.set('');
    this.verificationMessage.set('');
    this.authState.set('loading');

    try {
      if (this.firebaseAuth) {
        const credential = await signInAnonymously(this.firebaseAuth);
        this.clearDemoUser();
        this.currentUser.set(this.toAppUser(credential.user));
        this.authState.set('ready');
        return;
      }

      if (!isDevMode()) {
        throw new Error('auth/firebase-unavailable');
      }

      this.setDemoUser('Utilisateur anonyme', true);
      this.authState.set('ready');
    } catch (error) {
      this.authError.set(this.toFriendlyError(error));
      this.authState.set('error');
    }
  }

  async sendVerificationEmail(): Promise<void> {
    this.authError.set('');
    this.verificationMessage.set('');
    const user = this.firebaseAuth?.currentUser;

    if (!user || user.isAnonymous || !user.email) {
      this.authError.set('Aucun compte avec courriel ne peut être vérifié.');
      return;
    }

    if (user.emailVerified) {
      this.verificationMessage.set('Cette adresse courriel est déjà vérifiée.');
      return;
    }

    try {
      await sendEmailVerification(user);
      this.verificationMessage.set('Un nouveau courriel de vérification a été envoyé.');
    } catch (error) {
      this.authError.set(this.toFriendlyError(error));
    }
  }

  async refreshCurrentUser(): Promise<void> {
    this.authError.set('');
    this.verificationMessage.set('');
    const user = this.firebaseAuth?.currentUser;

    if (!user) {
      this.authError.set('Aucune session Firebase active.');
      return;
    }

    try {
      await reload(user);
      if (user.emailVerified) {
        await user.getIdToken(true);
      }
      this.currentUser.set(this.toAppUser(user));
      this.verificationMessage.set(
        user.emailVerified
          ? 'Adresse vérifiée. Les permissions du compte ont été actualisées.'
          : 'L’adresse n’est pas encore vérifiée.',
      );
    } catch (error) {
      this.authError.set(this.toFriendlyError(error));
    }
  }

  async signOut(): Promise<void> {
    this.authError.set('');
    this.verificationMessage.set('');
    this.authState.set('loading');

    if (this.firebaseAuth) {
      await signOut(this.firebaseAuth);
    } else {
      this.clearDemoUser();
      this.currentUser.set(null);
    }

    this.authState.set('ready');
  }

  private setDemoUser(email: string, isAnonymous = false): void {
    const user: AppUser = {
      uid: `demo-${email.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      email,
      isDemo: true,
      isAnonymous,
      isEmailVerified: false,
      providerIds: isAnonymous ? ['anonymous'] : ['local'],
    };

    this.writeStorage(LOCAL_DEMO_USER_KEY, JSON.stringify(user));
    this.currentUser.set(user);
  }

  private clearDemoUser(): void {
    this.removeStorage(LOCAL_DEMO_USER_KEY);
  }

  private loadDemoUser(): AppUser | null {
    const rawValue = this.readStorage(LOCAL_DEMO_USER_KEY);

    if (!rawValue) {
      return null;
    }

    try {
      const parsed = JSON.parse(rawValue) as Partial<AppUser>;
      return typeof parsed.uid === 'string' && typeof parsed.email === 'string'
        ? {
            uid: parsed.uid,
            email: parsed.email,
            isDemo: true,
            isAnonymous: parsed.isAnonymous === true,
            isEmailVerified: parsed.isEmailVerified === true,
            providerIds: Array.isArray(parsed.providerIds)
              ? parsed.providerIds.filter(
                  (provider): provider is string => typeof provider === 'string',
                )
              : parsed.isAnonymous === true
                ? ['anonymous']
                : ['local'],
          }
        : null;
    } catch {
      return null;
    }
  }

  private toAppUser(user: User): AppUser {
    const providerIds = Array.from(
      new Set(
        user.providerData
          .map((providerInfo) => providerInfo.providerId)
          .filter((providerId) => providerId && providerId.length > 0),
      ),
    );

    return {
      uid: user.uid,
      email: user.isAnonymous ? 'Utilisateur anonyme' : user.email ?? 'Compte Firebase',
      isDemo: false,
      isAnonymous: user.isAnonymous,
      isEmailVerified: user.emailVerified,
      providerIds: providerIds.length ? providerIds : [user.isAnonymous ? 'anonymous' : 'firebase'],
    };
  }

  private setAdminVerificationReminder(user: User): void {
    if (user.email && isAuthorizedAdminEmail(user.email) && !user.emailVerified) {
      this.verificationMessage.set(
        'Cette adresse est autorisée comme administrateur, mais elle doit être vérifiée avant que l’accès soit activé.',
      );
    }
  }

  private markReady(): void {
    this.resolveReady?.();
    this.resolveReady = null;
  }

  private providerDisplayName(providerId: string): string {
    switch (providerId) {
      case 'password':
        return 'Courriel';
      case 'google.com':
        return 'Google';
      case 'anonymous':
        return 'Anonyme';
      case 'firebase':
        return 'Firebase';
      case 'local':
        return 'Local';
      default:
        return providerId;
    }
  }

  private toFriendlyError(error: unknown): string {
    const message = error instanceof Error ? error.message : String(error);

    if (message.includes('auth/firebase-unavailable')) {
      return 'Firebase Authentication est indisponible. Réessayez plus tard.';
    }

    if (message.includes('auth/invalid-email')) {
      return 'Adresse courriel invalide.';
    }

    if (message.includes('auth/weak-password')) {
      return 'Le mot de passe doit contenir au moins 6 caracteres.';
    }

    if (message.includes('auth/invalid-credential') || message.includes('auth/user-not-found')) {
      return 'Courriel ou mot de passe incorrect.';
    }

    if (message.includes('auth/email-already-in-use')) {
      return 'Ce compte existe deja.';
    }

    if (message.includes('auth/popup-closed-by-user')) {
      return 'Connexion Google annulee.';
    }

    if (message.includes('auth/operation-not-allowed')) {
      return 'Activez ce fournisseur dans Firebase Authentication.';
    }

    if (message.includes('auth/too-many-requests')) {
      return 'Trop de demandes ont été envoyées. Réessayez plus tard.';
    }

    return 'Connexion impossible pour le moment.';
  }

  private readStorage(key: string): string | null {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      return;
    }
  }

  private removeStorage(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      return;
    }
  }
}
