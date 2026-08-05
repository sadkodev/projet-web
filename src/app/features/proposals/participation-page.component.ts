import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { AuthService } from '../../core/auth/auth.service';
import type { Availability } from '../../core/community/community.models';
import { CommunityService } from '../../core/community/community.service';
import { StatusPillComponent } from '../../shared/status-pill/status-pill.component';

@Component({
  selector: 'app-participation-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    StatusPillComponent,
  ],
  templateUrl: './participation-page.component.html',
  styleUrl: './participation-page.component.scss',
})
export class ParticipationPageComponent {
  private readonly route = inject(ActivatedRoute);
  protected readonly auth = inject(AuthService);
  protected readonly community = inject(CommunityService);

  protected readonly proposalId = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly proposal = computed(() => this.community.proposalById(this.proposalId));
  protected readonly existingRequest = computed(() => {
    const request = this.community.participationForCurrentUser(this.proposalId);
    return request?.status === 'retirée' ? undefined : request;
  });
  protected readonly desiredRole = signal('');
  protected readonly message = signal('');
  protected readonly availability = signal<Availability>('occasionnel');
  protected readonly error = signal('');
  protected readonly saving = signal(false);
  protected readonly sent = signal(false);

  protected setText(field: 'desiredRole' | 'message', value: string): void {
    this[field].set(value);
  }

  protected setAvailability(value: Availability): void {
    this.availability.set(value);
  }

  protected async submit(): Promise<void> {
    if (!this.desiredRole().trim()) {
      this.error.set('Indiquez le rôle ou la contribution qui vous intéresse.');
      return;
    }

    this.saving.set(true);
    this.error.set('');
    const saved = await this.community.submitParticipationRequest(this.proposalId, {
      desiredRole: this.desiredRole(),
      message: this.message(),
      availability: this.availability(),
    });
    this.saving.set(false);
    this.sent.set(saved);
    if (!saved) {
      this.error.set(this.community.saveMessage() || 'La candidature n’a pas pu être envoyée.');
    }
  }
}
