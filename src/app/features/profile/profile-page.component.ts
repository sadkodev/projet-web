import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { AuthService } from '../../core/auth/auth.service';
import type { Availability } from '../../core/community/community.models';
import { CommunityService } from '../../core/community/community.service';
import { FirebaseService } from '../../core/firebase/firebase.service';
import { StatusPillComponent } from '../../shared/status-pill/status-pill.component';

@Component({
  selector: 'app-profile-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    StatusPillComponent,
  ],
  templateUrl: './profile-page.component.html',
  styleUrl: './profile-page.component.scss',
})
export class ProfilePageComponent {
  protected readonly auth = inject(AuthService);
  protected readonly community = inject(CommunityService);
  protected readonly firebase = inject(FirebaseService);

  protected readonly displayName = signal('');
  protected readonly headline = signal('');
  protected readonly region = signal('Montréal');
  protected readonly bio = signal('');
  protected readonly skills = signal('');
  protected readonly technologies = signal('');
  protected readonly availability = signal<Availability>('disponible');
  protected readonly githubUrl = signal('');
  protected readonly linkedinUrl = signal('');
  protected readonly websiteUrl = signal('');
  protected readonly isVisible = signal(true);
  protected readonly saving = signal(false);
  private readonly initialized = signal(false);

  constructor() {
    effect(() => {
      const member = this.community.currentMember();
      const user = this.auth.currentUser();
      if (this.initialized() || (!member && !user)) {
        return;
      }

      this.displayName.set(member?.displayName ?? user?.email.split('@')[0] ?? '');
      this.headline.set(member?.headline ?? '');
      this.region.set(member?.region ?? 'Montréal');
      this.bio.set(member?.bio ?? '');
      this.skills.set(member?.skills.join(', ') ?? '');
      this.technologies.set(member?.technologies.join(', ') ?? '');
      this.availability.set(member?.availability ?? 'disponible');
      this.githubUrl.set(member?.githubUrl ?? '');
      this.linkedinUrl.set(member?.linkedinUrl ?? '');
      this.websiteUrl.set(member?.websiteUrl ?? '');
      this.isVisible.set(member?.isVisible ?? true);
      this.initialized.set(true);
    });
  }

  protected setText(
    field:
      | 'displayName'
      | 'headline'
      | 'region'
      | 'bio'
      | 'skills'
      | 'technologies'
      | 'githubUrl'
      | 'linkedinUrl'
      | 'websiteUrl',
    value: string,
  ): void {
    this[field].set(value);
  }

  protected setAvailability(value: Availability): void {
    this.availability.set(value);
  }

  protected setVisible(value: boolean): void {
    this.isVisible.set(value);
  }

  protected async save(): Promise<void> {
    this.saving.set(true);
    await this.community.saveMemberProfile({
      displayName: this.displayName().trim() || this.auth.accountLabel(),
      headline: this.headline().trim(),
      region: this.region().trim(),
      bio: this.bio().trim(),
      skills: this.skills().split(',').map((value) => value.trim()).filter(Boolean),
      technologies: this.technologies().split(',').map((value) => value.trim()).filter(Boolean),
      availability: this.availability(),
      githubUrl: this.githubUrl().trim(),
      linkedinUrl: this.linkedinUrl().trim(),
      websiteUrl: this.websiteUrl().trim(),
      isVisible: this.isVisible(),
    });
    this.saving.set(false);
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
  }
}
