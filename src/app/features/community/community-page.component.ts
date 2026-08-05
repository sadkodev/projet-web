import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-community-page',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './community-page.component.html',
  styleUrl: './community-page.component.scss',
})
export class CommunityPageComponent {
  protected readonly values = [
    {
      icon: 'handshake',
      title: 'Collaboration réelle',
      text: 'Les idées sont accompagnées de rôles, de responsabilités et d’un état d’avancement clair.',
    },
    {
      icon: 'visibility',
      title: 'Transparence',
      text: 'Les décisions, licences, intérêts commerciaux et règles de contribution doivent être compréhensibles.',
    },
    {
      icon: 'diversity_3',
      title: 'Ouverture',
      text: 'La communauté accueille plusieurs technologies, niveaux d’expérience et régions du Québec.',
    },
    {
      icon: 'verified',
      title: 'Qualité',
      text: 'On privilégie des solutions fiables, maintenables, accessibles et respectueuses des utilisateurs.',
    },
  ];

  protected readonly steps = [
    'Créer un profil et présenter ses compétences.',
    'Proposer une idée ou manifester son intérêt pour un projet.',
    'Clarifier le besoin, le modèle de propriété et les responsabilités.',
    'Former une équipe minimale avant de commencer le développement.',
    'Publier les avancées et documenter les décisions importantes.',
  ];
}
