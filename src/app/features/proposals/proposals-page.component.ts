import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '../../core/auth/auth.service';
import { CommunityService } from '../../core/community/community.service';
import { StatusPillComponent } from '../../shared/status-pill/status-pill.component';

@Component({
  selector: 'app-proposals-page',
  imports: [RouterLink, MatButtonModule, MatIconModule, StatusPillComponent],
  templateUrl: './proposals-page.component.html',
  styleUrl: './proposals-page.component.scss',
})
export class ProposalsPageComponent {
  protected readonly auth = inject(AuthService);
  protected readonly community = inject(CommunityService);

  protected canReceiveApplications(status: string): boolean {
    return !['convertie en projet', 'refusée', 'archivée'].includes(status);
  }
}
