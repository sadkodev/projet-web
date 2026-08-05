import { Component, inject } from '@angular/core';

import { CommunityService } from '../../core/community/community.service';
import { StatusPillComponent } from '../../shared/status-pill/status-pill.component';

@Component({
  selector: 'app-roadmap-page',
  imports: [StatusPillComponent],
  templateUrl: './roadmap-page.component.html',
  styleUrl: './roadmap-page.component.scss',
})
export class RoadmapPageComponent {
  protected readonly community = inject(CommunityService);
}
