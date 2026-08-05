import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { CommunityService } from '../../core/community/community.service';
import { FirebaseService } from '../../core/firebase/firebase.service';
import { AdminPageComponent } from './admin-page.component';

describe('AdminPageComponent', () => {
  beforeEach(() => {
    const homepage = signal({
      title: 'Développeur Québec',
      subtitle: 'Construire ensemble',
      intro: 'Une communauté technologique.',
      primaryCtaLabel: 'Proposer',
      primaryCtaUrl: '/propositions/nouvelle',
      secondaryCtaLabel: 'Projets',
      secondaryCtaUrl: '/projets',
      featuredProjectIds: [],
      updatedAt: '2026-08-05T00:00:00.000Z',
    });
    const proposals = signal([
      {
        id: 'p1',
        title: 'Projet test',
        summary: 'Résumé',
        problem: 'Problème',
        audience: 'Public',
        projectType: 'communautaire' as const,
        technologies: [],
        skillsNeeded: [],
        authorId: 'u1',
        authorName: 'Membre',
        status: 'soumise' as const,
        interestCount: 0,
        createdAt: '2026-08-05T00:00:00.000Z',
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
    ]);
    const members = signal([
      {
        id: 'u1', displayName: 'Membre', headline: 'Développeur', region: 'Montréal', bio: '',
        skills: [], technologies: [], availability: 'disponible' as const, githubUrl: '',
        linkedinUrl: '', websiteUrl: '', projectIds: ['project-1'], isVisible: true,
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
    ]);
    const projects = signal([
      {
        id: 'project-1', slug: 'project-1', name: 'Projet communautaire', summary: 'Résumé projet',
        description: 'Description', status: 'développement' as const, type: 'communautaire' as const,
        technologies: [], leadMemberId: 'u1', teamMemberIds: ['u1'], teamSize: 1, needs: [],
        featured: true, repositoryUrl: '', demoUrl: '', updatedAt: '2026-08-05T00:00:00.000Z',
      },
    ]);

    const participationRequests = signal([
      {
        id: 'p1_u1',
        proposalId: 'p1',
        userId: 'u1',
        memberName: 'Membre',
        desiredRole: 'Développement',
        message: 'Je souhaite contribuer.',
        availability: 'occasionnel' as const,
        status: 'en attente' as const,
        createdAt: '2026-08-05T00:00:00.000Z',
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
    ]);

    const features = signal([
      {
        id: 'f1',
        title: 'Fonction test',
        description: 'Description',
        status: 'en développement' as const,
        priority: 'haute' as const,
        progress: 50,
        isPublic: true,
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
    ]);

    TestBed.configureTestingModule({
      imports: [AdminPageComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { currentUser: () => null },
        },
        {
          provide: FirebaseService,
          useValue: { ready: () => false },
        },
        {
          provide: CommunityService,
          useValue: {
            homepage,
            proposals,
            features,
            participationRequests,
            members,
            projects,
            isAdmin: computed(() => true),
            dataSource: () => 'demo',
            demoMode: true,
            loading: () => false,
            saveMessage: signal(''),
            stats: computed(() => ({
              members: 3,
              activeProjects: 2,
              openProposals: 1,
              contributorsNeeded: 4,
            })),
            saveHomepage: vi.fn(async () => undefined),
            proposalById: (id: string) => proposals().find((proposal) => proposal.id === id),
            updateProposalStatus: vi.fn(async () => undefined),
            updateParticipationStatus: vi.fn(async () => undefined),
            convertProposalToProject: vi.fn(async () => null),
            syncCurrentDataToFirestore: vi.fn(async () => undefined),
            updateProjectTeam: vi.fn(async () => undefined),
            updateFeature: vi.fn(async () => undefined),
          },
        },
      ],
    });
  });

  it('renders the administration dashboard', () => {
    const fixture = TestBed.createComponent(AdminPageComponent);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Gérer la communauté');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Projet test');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Fonction test');
  });
});
