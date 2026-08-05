import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

import { CommunityService } from '../../core/community/community.service';
import { StatusPillComponent } from '../../shared/status-pill/status-pill.component';

@Component({
  selector: 'app-members-page',
  imports: [RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, StatusPillComponent],
  templateUrl: './members-page.component.html',
  styleUrl: './members-page.component.scss',
})
export class MembersPageComponent {
  protected readonly community = inject(CommunityService);
  protected readonly search = signal('');

  protected readonly filteredMembers = computed(() => {
    const query = this.search().trim().toLowerCase();
    const members = this.community.publicMembers();
    if (!query) {
      return members;
    }

    return members.filter((member) =>
      [
        member.displayName,
        member.headline,
        member.region,
        member.bio,
        ...member.skills,
        ...member.technologies,
      ]
        .join(' ')
        .toLowerCase()
        .includes(query),
    );
  });

  protected updateSearch(value: string): void {
    this.search.set(value);
  }

  protected availabilityTone(
    value: 'disponible' | 'occasionnel' | 'indisponible',
  ): 'good' | 'warning' | 'neutral' {
    return value === 'disponible' ? 'good' : value === 'occasionnel' ? 'warning' : 'neutral';
  }
}
