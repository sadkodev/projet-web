import { Routes } from '@angular/router';

import { adminGuard, authGuard } from './core/auth/auth.guards';
import { charterGuard } from './core/community/charter.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/dashboard/dashboard-page.component').then((m) => m.DashboardPageComponent),
  },
  {
    path: 'communaute',
    loadComponent: () =>
      import('./features/community/community-page.component').then((m) => m.CommunityPageComponent),
  },
  {
    path: 'membres',
    loadComponent: () =>
      import('./features/members/members-page.component').then((m) => m.MembersPageComponent),
  },
  {
    path: 'membres/:id',
    loadComponent: () =>
      import('./features/members/member-detail-page.component').then(
        (m) => m.MemberDetailPageComponent,
      ),
  },
  {
    path: 'projets',
    loadComponent: () =>
      import('./features/projects/projects-page.component').then((m) => m.ProjectsPageComponent),
  },
  {
    path: 'projets/:slug',
    loadComponent: () =>
      import('./features/projects/project-detail-page.component').then(
        (m) => m.ProjectDetailPageComponent,
      ),
  },
  {
    path: 'propositions',
    loadComponent: () =>
      import('./features/proposals/proposals-page.component').then((m) => m.ProposalsPageComponent),
  },
  {
    path: 'propositions/nouvelle',
    canActivate: [authGuard, charterGuard],
    loadComponent: () =>
      import('./features/proposals/new-proposal-page.component').then(
        (m) => m.NewProposalPageComponent,
      ),
  },
  {
    path: 'propositions/:id/participer',
    canActivate: [authGuard, charterGuard],
    loadComponent: () =>
      import('./features/proposals/participation-page.component').then(
        (m) => m.ParticipationPageComponent,
      ),
  },
  {
    path: 'charte',
    loadComponent: () =>
      import('./features/charter/charter-page.component').then((m) => m.CharterPageComponent),
  },
  {
    path: 'evolutions',
    loadComponent: () =>
      import('./features/roadmap/roadmap-page.component').then((m) => m.RoadmapPageComponent),
  },
  {
    path: 'connexion',
    loadComponent: () =>
      import('./features/auth/auth-page.component').then((m) => m.AuthPageComponent),
  },
  {
    path: 'mon-espace',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/member-space/member-space-page.component').then(
        (m) => m.MemberSpacePageComponent,
      ),
  },
  {
    path: 'mon-espace/propositions/:id/modifier',
    canActivate: [authGuard, charterGuard],
    loadComponent: () =>
      import('./features/proposals/new-proposal-page.component').then(
        (m) => m.NewProposalPageComponent,
      ),
  },
  {
    path: 'profil',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/profile/profile-page.component').then((m) => m.ProfilePageComponent),
  },
  {
    path: 'admin/projets/nouveau',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/projects/project-editor-page.component').then(
        (m) => m.ProjectEditorPageComponent,
      ),
  },
  {
    path: 'admin/projets/:id',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/projects/project-editor-page.component').then(
        (m) => m.ProjectEditorPageComponent,
      ),
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/admin-page.component').then((m) => m.AdminPageComponent),
  },
  { path: 'auth', redirectTo: 'connexion', pathMatch: 'full' },
  { path: 'profile', redirectTo: 'profil', pathMatch: 'full' },
  { path: '**', redirectTo: '' },
];
