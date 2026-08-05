import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '../../core/auth/auth.service';
import type {
  CommunityProject,
  ParticipationRequest,
  ParticipationStatus,
  ProjectProposal,
  ProposalStatus,
} from '../../core/community/community.models';
import { CommunityService } from '../../core/community/community.service';
import { StatusPillComponent } from '../../shared/status-pill/status-pill.component';

type StatusTone = 'good' | 'warning' | 'danger' | 'info' | 'neutral';

interface MemberActivity {
  id: string;
  icon: string;
  title: string;
  detail: string;
  date: string;
  tone: StatusTone;
  link?: string;
}

@Component({
  selector: 'app-member-space-page',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, StatusPillComponent],
  templateUrl: './member-space-page.component.html',
  styleUrl: './member-space-page.component.scss',
})
export class MemberSpacePageComponent {
  protected readonly community = inject(CommunityService);
  private readonly auth = inject(AuthService);
  protected readonly profile = this.community.currentMember;
  protected readonly proposals = this.community.currentUserProposals;
  protected readonly requests = this.community.currentUserParticipationRequests;
  protected readonly projects = this.community.currentUserProjects;
  protected readonly withdrawingId = signal('');

  protected readonly activities = computed<MemberActivity[]>(() => {
    const proposalActivities = this.proposals()
      .filter((proposal) =>
        [
          'informations demandées',
          'acceptée',
          'recrutement',
          'équipe en formation',
          'prête à démarrer',
          'convertie en projet',
          'refusée',
        ].includes(proposal.status),
      )
      .map((proposal): MemberActivity => ({
        id: `proposal-${proposal.id}-${proposal.status}`,
        icon: this.proposalIcon(proposal.status),
        title: proposal.title,
        detail: this.proposalActivityText(proposal.status),
        date: proposal.updatedAt,
        tone: this.proposalTone(proposal.status),
        link:
          proposal.status === 'convertie en projet'
            ? this.projectLink(proposal.id)
            : undefined,
      }));

    const requestActivities = this.requests()
      .filter((request) => ['acceptée', 'refusée'].includes(request.status))
      .map((request): MemberActivity => ({
        id: `request-${request.id}-${request.status}`,
        icon: request.status === 'acceptée' ? 'group_add' : 'person_remove',
        title: this.requestTitle(request),
        detail:
          request.status === 'acceptée'
            ? `Votre candidature comme « ${request.desiredRole} » a été acceptée.`
            : `Votre candidature comme « ${request.desiredRole} » n’a pas été retenue.`,
        date: request.updatedAt,
        tone: this.participationTone(request.status),
        link: request.status === 'acceptée' ? this.projectLink(request.proposalId) : undefined,
      }));

    return [...proposalActivities, ...requestActivities]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8);
  });

  protected proposalTone(status: ProposalStatus): StatusTone {
    if (['acceptée', 'prête à démarrer', 'convertie en projet'].includes(status)) {
      return 'good';
    }
    if (status === 'informations demandées') {
      return 'warning';
    }
    if (['refusée', 'archivée'].includes(status)) {
      return 'danger';
    }
    if (['recrutement', 'équipe en formation'].includes(status)) {
      return 'info';
    }
    return 'neutral';
  }

  protected participationTone(status: ParticipationStatus): StatusTone {
    if (status === 'acceptée') {
      return 'good';
    }
    if (status === 'refusée') {
      return 'danger';
    }
    if (status === 'en attente') {
      return 'warning';
    }
    return 'neutral';
  }

  protected requestTitle(request: ParticipationRequest): string {
    return (
      this.community.projectById(request.proposalId)?.name
      ?? this.community.proposalById(request.proposalId)?.title
      ?? request.proposalTitle
      ?? 'Proposition non publique'
    );
  }

  protected projectRole(project: CommunityProject): string {
    const userId = this.auth.currentUser()?.uid;
    if (userId && project.leadMemberId === userId) {
      return 'Responsable du projet';
    }

    const request = this.requests().find(
      (item) => item.proposalId === project.id && item.status === 'acceptée',
    );
    return request?.desiredRole || 'Membre de l’équipe';
  }

  protected projectLink(projectId: string): string | undefined {
    const project = this.community.projectById(projectId);
    return project ? `/projets/${project.slug}` : undefined;
  }

  protected convertedProject(proposal: ProjectProposal): CommunityProject | undefined {
    return proposal.status === 'convertie en projet'
      ? this.community.projectById(proposal.id)
      : undefined;
  }

  protected async withdraw(request: ParticipationRequest): Promise<void> {
    this.withdrawingId.set(request.id);
    await this.community.withdrawParticipationRequest(request.id);
    this.withdrawingId.set('');
  }

  protected async refresh(): Promise<void> {
    await this.community.refreshFromFirestore();
  }

  private proposalActivityText(status: ProposalStatus): string {
    const messages: Partial<Record<ProposalStatus, string>> = {
      'informations demandées': 'Les administrateurs demandent des précisions avant de poursuivre.',
      acceptée: 'La proposition a été acceptée par les administrateurs.',
      recrutement: 'La proposition cherche maintenant des collaborateurs.',
      'équipe en formation': 'Une équipe est en cours de formation.',
      'prête à démarrer': 'La proposition est prête à devenir un projet.',
      'convertie en projet': 'La proposition est maintenant un projet officiel.',
      refusée: 'La proposition n’a pas été retenue dans sa forme actuelle.',
    };
    return messages[status] ?? `Le statut est maintenant « ${status} ».`;
  }

  private proposalIcon(status: ProposalStatus): string {
    if (status === 'informations demandées') {
      return 'help';
    }
    if (status === 'refusée') {
      return 'cancel';
    }
    if (status === 'convertie en projet') {
      return 'rocket_launch';
    }
    return 'task_alt';
  }
}
