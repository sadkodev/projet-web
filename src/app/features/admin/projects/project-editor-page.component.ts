import { Component, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import type {
  CommunityProject,
  ProjectStatus,
  ProjectWriteInput,
} from '../../../core/community/community.models';
import { CommunityService } from '../../../core/community/community.service';
import { StatusPillComponent } from '../../../shared/status-pill/status-pill.component';

@Component({
  selector: 'app-project-editor-page',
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
  templateUrl: './project-editor-page.component.html',
  styleUrl: './project-editor-page.component.scss',
})
export class ProjectEditorPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly community = inject(CommunityService);

  protected readonly projectId = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly isNew = this.projectId.length === 0;
  protected readonly initialized = signal(false);
  protected readonly saving = signal(false);

  protected readonly name = signal('');
  protected readonly slug = signal('');
  protected readonly summary = signal('');
  protected readonly description = signal('');
  protected readonly status = signal<ProjectStatus>('préparation');
  protected readonly type = signal<CommunityProject['type']>('communautaire');
  protected readonly technologies = signal('');
  protected readonly needs = signal('');
  protected readonly leadMemberId = signal('');
  protected readonly teamMemberIds = signal<string[]>([]);
  protected readonly repositoryUrl = signal('');
  protected readonly demoUrl = signal('');
  protected readonly featured = signal(false);

  protected readonly projectStatuses: ProjectStatus[] = [
    'préparation',
    'recrutement',
    'développement',
    'test',
    'production',
    'pause',
    'terminé',
    'archivé',
  ];

  protected readonly projectTypes: CommunityProject['type'][] = [
    'communautaire',
    'personnel',
    'commercial',
    'libre',
  ];

  constructor() {
    effect(() => {
      const projects = this.community.projects();
      const members = this.community.members();
      if (this.initialized()) {
        return;
      }

      if (this.isNew) {
        const defaultLead = this.community.currentMember()?.id ?? members[0]?.id ?? '';
        this.leadMemberId.set(defaultLead);
        this.teamMemberIds.set(defaultLead ? [defaultLead] : []);
        this.initialized.set(true);
        return;
      }

      const project = projects.find((item) => item.id === this.projectId);
      if (!project) {
        return;
      }

      this.loadProject(project);
      this.initialized.set(true);
    });
  }

  protected setText(
    field:
      | 'name'
      | 'slug'
      | 'summary'
      | 'description'
      | 'technologies'
      | 'needs'
      | 'repositoryUrl'
      | 'demoUrl',
    value: string,
  ): void {
    this[field].set(value);
  }

  protected setLead(memberId: string): void {
    this.leadMemberId.set(memberId);
    if (!this.teamMemberIds().includes(memberId)) {
      this.teamMemberIds.update((ids) => [memberId, ...ids]);
    }
  }

  protected setTeam(memberIds: string[]): void {
    const lead = this.leadMemberId();
    this.teamMemberIds.set(
      Array.from(new Set([lead, ...memberIds].filter((memberId) => memberId.length > 0))),
    );
  }

  protected async save(): Promise<void> {
    if (this.saving()) {
      return;
    }

    this.saving.set(true);
    const input: ProjectWriteInput = {
      id: this.isNew ? undefined : this.projectId,
      name: this.name(),
      slug: this.slug(),
      summary: this.summary(),
      description: this.description(),
      status: this.status(),
      type: this.type(),
      technologies: this.splitList(this.technologies()),
      leadMemberId: this.leadMemberId(),
      teamMemberIds: this.teamMemberIds(),
      needs: this.splitList(this.needs()),
      featured: this.featured(),
      repositoryUrl: this.repositoryUrl(),
      demoUrl: this.demoUrl(),
    };

    const saved = await this.community.saveProject(input);
    this.saving.set(false);

    if (saved && this.isNew) {
      await this.router.navigate(['/admin/projets', saved.id], { replaceUrl: true });
    }
  }

  protected async archive(): Promise<void> {
    if (this.isNew || this.status() === 'archivé') {
      return;
    }

    if (typeof window !== 'undefined') {
      const confirmed = window.confirm(
        'Archiver ce projet? Il ne sera plus affiché dans les pages publiques.',
      );
      if (!confirmed) {
        return;
      }
    }

    this.status.set('archivé');
    this.featured.set(false);
    await this.save();
  }

  private loadProject(project: CommunityProject): void {
    this.name.set(project.name);
    this.slug.set(project.slug);
    this.summary.set(project.summary);
    this.description.set(project.description);
    this.status.set(project.status);
    this.type.set(project.type);
    this.technologies.set(project.technologies.join(', '));
    this.needs.set(project.needs.join(', '));
    this.leadMemberId.set(project.leadMemberId);
    this.teamMemberIds.set(project.teamMemberIds);
    this.repositoryUrl.set(project.repositoryUrl);
    this.demoUrl.set(project.demoUrl);
    this.featured.set(project.featured);
  }

  private splitList(value: string): string[] {
    return value
      .split(/[,\n]/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }
}
