import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import type { MemberProfile } from '../../core/community/community.models';
import { CommunityService } from '../../core/community/community.service';
import { StatusPillComponent } from '../../shared/status-pill/status-pill.component';

@Component({
  selector: 'app-project-detail-page',
  imports: [DatePipe, RouterLink, MatButtonModule, MatIconModule, StatusPillComponent],
  templateUrl: './project-detail-page.component.html',
  styleUrl: './project-detail-page.component.scss',
})
export class ProjectDetailPageComponent {
  private readonly route = inject(ActivatedRoute);
  protected readonly community = inject(CommunityService);
  protected readonly slug = this.route.snapshot.paramMap.get('slug') ?? '';
  protected readonly project = computed(() => this.community.projectBySlug(this.slug));
  protected readonly lead = computed(() => {
    const project = this.project();
    return project ? this.community.memberById(project.leadMemberId) : undefined;
  });
  protected readonly team = computed(() => {
    const project = this.project();
    return project
      ? project.teamMemberIds
          .map((memberId) => this.community.memberById(memberId))
          .filter((member): member is MemberProfile => !!member && member.isVisible)
      : [];
  });
}
