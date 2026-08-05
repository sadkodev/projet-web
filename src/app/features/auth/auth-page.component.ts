import { Component, inject, isDevMode, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { AuthService } from '../../core/auth/auth.service';
import { FirebaseService } from '../../core/firebase/firebase.service';

@Component({
  selector: 'app-auth-page',
  imports: [
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatDividerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    RouterLink,
  ],
  templateUrl: './auth-page.component.html',
  styleUrl: './auth-page.component.scss',
})
export class AuthPageComponent {
  protected readonly auth = inject(AuthService);
  protected readonly firebase = inject(FirebaseService);
  protected readonly demoMode = isDevMode();
  protected readonly emailInput = signal(this.demoMode ? 'demo@local.test' : '');
  protected readonly passwordInput = signal(this.demoMode ? 'demopass' : '');
  protected readonly isCreatingAccount = signal(false);

  protected updateEmail(value: string): void {
    this.emailInput.set(value);
  }

  protected updatePassword(value: string): void {
    this.passwordInput.set(value);
  }

  protected toggleAuthMode(): void {
    this.auth.authError.set('');
    this.isCreatingAccount.update((value) => !value);
  }

  protected async submitAuth(): Promise<void> {
    if (this.isCreatingAccount()) {
      await this.auth.createAccount(this.emailInput(), this.passwordInput());
    } else {
      await this.auth.signIn(this.emailInput(), this.passwordInput());
    }

    if (this.auth.isSignedIn()) {
      this.passwordInput.set('');
    }
  }

  protected async signInWithGoogle(): Promise<void> {
    await this.auth.signInWithGoogle();
  }

  protected async signInAnonymouslyForTests(): Promise<void> {
    await this.auth.signInAnonymouslyForTests();
  }


  protected async sendVerificationEmail(): Promise<void> {
    await this.auth.sendVerificationEmail();
  }

  protected async refreshVerification(): Promise<void> {
    await this.auth.refreshCurrentUser();
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
  }
}
