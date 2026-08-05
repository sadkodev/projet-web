import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '../../core/auth/auth.service';
import { CURRENT_CHARTER_VERSION } from '../../core/community/community.models';
import { CommunityService } from '../../core/community/community.service';
import { StatusPillComponent } from '../../shared/status-pill/status-pill.component';

@Component({
  selector: 'app-charter-page',
  imports: [RouterLink, MatButtonModule, MatIconModule, StatusPillComponent],
  templateUrl: './charter-page.component.html',
  styleUrl: './charter-page.component.scss',
})
export class CharterPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly community = inject(CommunityService);
  protected readonly version = CURRENT_CHARTER_VERSION;
  protected readonly sections = [
    {
      title: 'Respect et comportement',
      text: 'Les échanges doivent rester respectueux. Le harcèlement, les attaques personnelles, la discrimination et l’intimidation ne sont pas tolérés.',
    },
    {
      title: 'Collaboration et responsabilités',
      text: 'Un membre doit annoncer clairement sa disponibilité, respecter ses engagements ou signaler rapidement qu’il ne peut plus les tenir.',
    },
    {
      title: 'Propriété intellectuelle',
      text: 'Chaque projet doit préciser sa licence, la propriété du code, l’utilisation des contributions et les éventuels intérêts commerciaux avant le début du développement.',
    },
    {
      title: 'Transparence commerciale',
      text: 'Une publicité, une commission, un partenariat ou un produit appartenant à un membre doit être identifié clairement. Un comparateur ne doit pas masquer ses conflits d’intérêts.',
    },
    {
      title: 'Protection des données',
      text: 'La collecte doit être limitée au nécessaire. Les membres ne doivent jamais publier de secrets, de données personnelles ou d’accès privés dans un dépôt public.',
    },
    {
      title: 'Décisions et conflits',
      text: 'Les désaccords sont d’abord discutés dans l’équipe. Les administrateurs peuvent intervenir, suspendre une publication ou archiver un projet qui contrevient à la charte.',
    },
  ];
  protected readonly saving = signal(false);
  protected readonly acceptanceRequired =
    this.route.snapshot.queryParamMap.get('acceptation') === 'requise';
  private readonly returnUrl = this.safeReturnUrl(
    this.route.snapshot.queryParamMap.get('retour'),
  );

  protected async accept(): Promise<void> {
    this.saving.set(true);
    const accepted = await this.community.acceptCharter();
    this.saving.set(false);

    if (accepted) {
      await this.router.navigateByUrl(this.returnUrl);
    }
  }

  private safeReturnUrl(value: string | null): string {
    return value?.startsWith('/') && !value.startsWith('//') ? value : '/mon-espace';
  }
}
