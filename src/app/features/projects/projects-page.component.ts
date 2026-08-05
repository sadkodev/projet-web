import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';

import { CommunityService } from '../../core/community/community.service';
import type { ProjectStatus } from '../../core/community/community.models';
import { StatusPillComponent } from '../../shared/status-pill/status-pill.component';

@Component({
  selector: 'app-projects-page',
  imports: [RouterLink, MatButtonModule, MatButtonToggleModule, MatIconModule, StatusPillComponent],
  templateUrl: './projects-page.component.html',
  styleUrl: './projects-page.component.scss',
})
export class ProjectsPageComponent {
  protected readonly community = inject(CommunityService);
  protected readonly filter = signal<ProjectStatus | 'tous'>('tous');

  protected readonly filteredProjects = computed(() => {
    const value = this.filter();
    return value === 'tous'
      ? this.community.publicProjects()
      : this.community.publicProjects().filter((project) => project.status === value);
  });

  protected setFilter(value: ProjectStatus | 'tous'): void {
    this.filter.set(value);
  }

  protected projectTone(status: ProjectStatus): 'good' | 'warning' | 'info' | 'neutral' {
    if (status === 'production' || status === 'terminé') {
      return 'good';
    }
    if (status === 'développement' || status === 'test') {
      return 'info';
    }
    if (status === 'recrutement' || status === 'préparation') {
      return 'warning';
    }
    return 'neutral';
  }
}
