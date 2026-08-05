import { Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { AuthService } from '../../core/auth/auth.service';
import type { ProjectProposal, ProposalWriteInput } from '../../core/community/community.models';
import { CommunityService } from '../../core/community/community.service';
import { StatusPillComponent } from '../../shared/status-pill/status-pill.component';

@Component({
  selector: 'app-new-proposal-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    StatusPillComponent,
  ],
  templateUrl: './new-proposal-page.component.html',
  styleUrl: './new-proposal-page.component.scss',
})
export class NewProposalPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly community = inject(CommunityService);

  protected readonly proposalId = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly isEditing = this.proposalId.length > 0;
  protected readonly proposal = computed(() =>
    this.proposalId ? this.community.proposalById(this.proposalId) : undefined,
  );
  protected readonly editable = computed(() => {
    const proposal = this.proposal();
    return proposal ? this.community.canEditProposal(proposal) : !this.isEditing;
  });

  protected readonly title = signal('');
  protected readonly summary = signal('');
  protected readonly problem = signal('');
  protected readonly audience = signal('');
  protected readonly projectType = signal<ProjectProposal['projectType']>('communautaire');
  protected readonly technologies = signal('');
  protected readonly skills = signal('');
  protected readonly error = signal('');
  protected readonly saving = signal(false);
  private readonly initialized = signal(false);

  constructor() {
    effect(() => {
      if (!this.isEditing || this.initialized()) {
        return;
      }

      const proposal = this.proposal();
      if (!proposal) {
        return;
      }

      this.title.set(proposal.title);
      this.summary.set(proposal.summary);
      this.problem.set(proposal.problem);
      this.audience.set(proposal.audience);
      this.projectType.set(proposal.projectType);
      this.technologies.set(proposal.technologies.join(', '));
      this.skills.set(proposal.skillsNeeded.join(', '));
      this.initialized.set(true);
    });
  }

  protected setText(
    field: 'title' | 'summary' | 'problem' | 'audience' | 'technologies' | 'skills',
    value: string,
  ): void {
    this[field].set(value);
  }

  protected setProjectType(value: ProjectProposal['projectType']): void {
    this.projectType.set(value);
  }

  protected async submit(): Promise<void> {
    if (!this.title().trim() || !this.summary().trim() || !this.problem().trim()) {
      this.error.set('Le titre, le résumé et le problème à résoudre sont obligatoires.');
      return;
    }

    const input: ProposalWriteInput = {
      title: this.title(),
      summary: this.summary(),
      problem: this.problem(),
      audience: this.audience(),
      projectType: this.projectType(),
      technologies: this.technologies().split(','),
      skillsNeeded: this.skills().split(','),
    };

    this.saving.set(true);
    this.error.set('');

    const saved = this.isEditing
      ? await this.community.updateOwnProposal(this.proposalId, input)
      : !!(await this.community.submitProposal(input));

    this.saving.set(false);
    if (!saved) {
      this.error.set(this.community.saveMessage() || 'La proposition n’a pas pu être enregistrée.');
      return;
    }

    await this.router.navigate(['/mon-espace']);
  }
}
