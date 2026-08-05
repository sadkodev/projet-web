import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { ADMIN_ACCOUNTS } from '../../core/auth/admin-accounts';
import { AuthService } from '../../core/auth/auth.service';
import type {
  FeatureStatus,
  HomepageConfig,
  ParticipationStatus,
  ProposalStatus,
} from '../../core/community/community.models';
import { CommunityService } from '../../core/community/community.service';
import { FirebaseService } from '../../core/firebase/firebase.service';
import { StatusPillComponent } from '../../shared/status-pill/status-pill.component';

@Component({
  selector: 'app-admin-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSlideToggleModule,
    StatusPillComponent,
  ],
  templateUrl: './admin-page.component.html',
  styleUrl: './admin-page.component.scss',
})
export class AdminPageComponent {
  protected readonly auth = inject(AuthService);
  protected readonly community = inject(CommunityService);
  protected readonly firebase = inject(FirebaseService);
  protected readonly adminAccounts = ADMIN_ACCOUNTS;

  protected readonly homeTitle = signal(this.community.homepage().title);
  protected readonly homeSubtitle = signal(this.community.homepage().subtitle);
  protected readonly homeIntro = signal(this.community.homepage().intro);
  protected readonly savingHome = signal(false);

  protected readonly proposalStatuses: ProposalStatus[] = [
    'soumise',
    'à analyser',
    'informations demandées',
    'acceptée',
    'recrutement',
    'équipe en formation',
    'prête à démarrer',
    'convertie en projet',
    'refusée',
    'archivée',
  ];

  protected readonly participationStatuses: ParticipationStatus[] = [
    'en attente',
    'acceptée',
    'refusée',
    'retirée',
  ];

  protected readonly featureStatuses: FeatureStatus[] = [
    'idée',
    'à analyser',
    'prévue',
    'en conception',
    'en développement',
    'en test',
    'livrée',
    'reportée',
  ];

  protected setHomeField(field: 'homeTitle' | 'homeSubtitle' | 'homeIntro', value: string): void {
    this[field].set(value);
  }

  protected async saveHome(): Promise<void> {
    this.savingHome.set(true);
    const patch: Partial<HomepageConfig> = {
      title: this.homeTitle().trim(),
      subtitle: this.homeSubtitle().trim(),
      intro: this.homeIntro().trim(),
    };
    await this.community.saveHomepage(patch);
    this.savingHome.set(false);
  }

  protected async setProjectLead(projectId: string, leadMemberId: string): Promise<void> {
    const project = this.community.projects().find((item) => item.id === projectId);
    if (!project) {
      return;
    }
    await this.community.updateProjectTeam(projectId, project.teamMemberIds, leadMemberId);
  }

  protected async setProjectMembers(projectId: string, memberIds: string[]): Promise<void> {
    const project = this.community.projects().find((item) => item.id === projectId);
    if (!project) {
      return;
    }
    await this.community.updateProjectTeam(projectId, memberIds, project.leadMemberId);
  }

  protected async setParticipationStatus(
    requestId: string,
    status: ParticipationStatus,
  ): Promise<void> {
    await this.community.updateParticipationStatus(requestId, status);
  }

  protected canConvertProposal(status: ProposalStatus): boolean {
    return ['acceptée', 'recrutement', 'équipe en formation', 'prête à démarrer'].includes(status);
  }

  protected async convertProposal(proposalId: string): Promise<void> {
    await this.community.convertProposalToProject(proposalId);
  }

  protected async syncFirestore(): Promise<void> {
    if (typeof window !== 'undefined') {
      const confirmed = window.confirm(
        'Synchroniser les données actuelles avec Firestore? Les documents portant les mêmes identifiants seront mis à jour.',
      );
      if (!confirmed) {
        return;
      }
    }
    await this.community.syncCurrentDataToFirestore();
  }

  protected async setProposalStatus(id: string, status: ProposalStatus): Promise<void> {
    await this.community.updateProposalStatus(id, status);
  }

  protected async setFeatureStatus(id: string, status: FeatureStatus): Promise<void> {
    await this.community.updateFeature(id, { status });
  }

  protected async setFeatureProgress(id: string, value: string): Promise<void> {
    const progress = Number(value);
    if (Number.isFinite(progress)) {
      await this.community.updateFeature(id, { progress });
    }
  }

  protected async setFeaturePublic(id: string, isPublic: boolean): Promise<void> {
    await this.community.updateFeature(id, { isPublic });
  }
}
