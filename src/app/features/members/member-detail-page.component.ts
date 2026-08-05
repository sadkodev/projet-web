import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { CommunityService } from '../../core/community/community.service';
import { StatusPillComponent } from '../../shared/status-pill/status-pill.component';

@Component({
  selector: 'app-member-detail-page',
  imports: [RouterLink, MatButtonModule, MatIconModule, StatusPillComponent],
  templateUrl: './member-detail-page.component.html',
  styleUrl: './member-detail-page.component.scss',
})
export class MemberDetailPageComponent {
  private readonly route = inject(ActivatedRoute);
  protected readonly community = inject(CommunityService);
  protected readonly memberId = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly member = computed(() => {
    const member = this.community.memberById(this.memberId);
    return member?.isVisible ? member : undefined;
  });
  protected readonly projects = computed(() => {
    const member = this.member();
    if (!member) {
      return [];
    }
    return this.community.publicProjects().filter(
      (project) =>
        member.projectIds.includes(project.id) || project.teamMemberIds.includes(member.id),
    );
  });

  protected availabilityTone(
    value: 'disponible' | 'occasionnel' | 'indisponible',
  ): 'good' | 'warning' | 'neutral' {
    return value === 'disponible' ? 'good' : value === 'occasionnel' ? 'warning' : 'neutral';
  }
}
