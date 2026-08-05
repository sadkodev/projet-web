import { Injectable, computed, effect, inject, isDevMode, signal } from '@angular/core';
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
  type DocumentData,
  type Firestore,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';

import { AuthService } from '../auth/auth.service';
import { FirebaseService } from '../firebase/firebase.service';
import { CURRENT_CHARTER_VERSION } from './community.models';
import type {
  Availability,
  CharterAcceptance,
  CommunityProject,
  CommunityStats,
  DataSource,
  FeatureStatus,
  HomepageConfig,
  MemberProfile,
  ParticipationRequest,
  ParticipationStatus,
  PlatformFeature,
  ProjectProposal,
  ProposalWriteInput,
  ProjectWriteInput,
  ProposalStatus,
} from './community.models';

const STORAGE_PREFIX = 'dev-quebec';

@Injectable({ providedIn: 'root' })
export class CommunityService {
  private readonly auth = inject(AuthService);
  private readonly firebase = inject(FirebaseService);

  readonly demoMode = isDevMode();
  readonly members = signal<MemberProfile[]>(
    this.initialData('members', this.seedMembers(), []),
  );
  readonly projects = signal<CommunityProject[]>(
    this.initialData('projects', this.seedProjects(), []),
  );
  readonly proposals = signal<ProjectProposal[]>(
    this.initialData('proposals', this.seedProposals(), []),
  );
  readonly participationRequests = signal<ParticipationRequest[]>(
    this.initialData('participation-requests', this.seedParticipationRequests(), []),
  );
  readonly features = signal<PlatformFeature[]>(
    this.initialData('features', this.seedFeatures(), []),
  );
  readonly homepage = signal<HomepageConfig>(
    this.initialData('homepage', this.seedHomepage(), this.emptyHomepage()),
  );
  readonly dataSource = signal<DataSource>(this.demoMode ? 'demo' : 'unavailable');
  readonly saveMessage = signal('');
  readonly loading = signal(false);
  readonly charterAcceptance = signal<CharterAcceptance | null>(
    this.demoMode ? this.loadLocal<CharterAcceptance | null>('charter-acceptance', null) : null,
  );

  readonly isAdmin = this.auth.isAdmin;

  readonly publicMembers = computed(() =>
    this.members().filter((member) => member.isVisible),
  );

  readonly publicProposals = computed(() =>
    this.proposals().filter((proposal) =>
      ['acceptée', 'recrutement', 'équipe en formation', 'prête à démarrer'].includes(
        proposal.status,
      ),
    ),
  );

  readonly stats = computed<CommunityStats>(() => ({
    members: this.publicMembers().length,
    activeProjects: this.projects().filter((project) =>
      ['préparation', 'recrutement', 'développement', 'test', 'production'].includes(project.status),
    ).length,
    openProposals: this.publicProposals().length,
    contributorsNeeded: this.projects()
      .filter((project) => project.status !== 'archivé')
      .reduce((total, project) => total + project.needs.length, 0),
  }));

  readonly publicProjects = computed(() =>
    this.projects().filter((project) => project.status !== 'archivé'),
  );

  readonly featuredProjects = computed(() => {
    const selectedIds = this.homepage().featuredProjectIds;
    const publicProjects = this.publicProjects();
    const selected = selectedIds
      .map((id) => publicProjects.find((project) => project.id === id))
      .filter((project): project is CommunityProject => !!project);
    return selected.length ? selected : publicProjects.filter((project) => project.featured);
  });

  readonly publicFeatures = computed(() =>
    this.features().filter((feature) => feature.isPublic),
  );

  readonly currentMember = computed(() => {
    const user = this.auth.currentUser();
    if (!user) {
      return null;
    }

    return this.members().find((member) => member.id === user.uid) ?? null;
  });

  readonly hasAcceptedCharter = computed(() => {
    const userId = this.auth.currentUser()?.uid;
    const acceptance = this.charterAcceptance();
    return !!userId
      && acceptance?.userId === userId
      && acceptance.version === CURRENT_CHARTER_VERSION;
  });

  readonly currentUserProposals = computed(() => {
    const userId = this.auth.currentUser()?.uid;
    return userId
      ? this.proposals()
          .filter((proposal) => proposal.authorId === userId)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      : [];
  });

  readonly currentUserParticipationRequests = computed(() => {
    const userId = this.auth.currentUser()?.uid;
    return userId
      ? this.participationRequests()
          .filter((request) => request.userId === userId)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      : [];
  });

  readonly currentUserProjects = computed(() => {
    const userId = this.auth.currentUser()?.uid;
    return userId
      ? this.projects()
          .filter((project) => project.teamMemberIds.includes(userId))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      : [];
  });

  private lastRefreshAccount = '';

  constructor() {
    if (!this.firebase.firestore() && !this.demoMode) {
      this.saveMessage.set('Firebase est indisponible. Les modifications sont bloquées pour éviter de perdre des données.');
    }

    effect(() => {
      const db = this.firebase.firestore();
      const authState = this.auth.authState();
      const account = this.auth.currentUser()?.uid ?? 'guest';

      if (!db) {
        this.dataSource.set(this.demoMode ? 'demo' : 'unavailable');
        return;
      }

      if (authState === 'loading' || this.lastRefreshAccount === account) {
        return;
      }

      this.lastRefreshAccount = account;
      void this.refreshFromFirestore();
    });
  }

  async refreshFromFirestore(): Promise<void> {
    const db = this.firebase.firestore();
    if (!db) {
      this.dataSource.set(this.demoMode ? 'demo' : 'unavailable');
      return;
    }

    this.loading.set(true);
    this.saveMessage.set('');

    try {
      const user = this.auth.currentUser();
      const admin = this.isAdmin();
      const publicProposalStatuses: ProposalStatus[] = [
        'acceptée',
        'recrutement',
        'équipe en formation',
        'prête à démarrer',
      ];

      const membersPromise = admin
        ? getDocs(collection(db, 'members'))
        : getDocs(query(collection(db, 'members'), where('isVisible', '==', true)));
      const projectsPromise = admin
        ? getDocs(collection(db, 'projects'))
        : getDocs(query(collection(db, 'projects'), where('status', '!=', 'archivé')));
      const proposalsPromise = admin
        ? getDocs(collection(db, 'projectProposals'))
        : getDocs(
            query(
              collection(db, 'projectProposals'),
              where('status', 'in', publicProposalStatuses),
            ),
          );
      const featuresPromise = admin
        ? getDocs(collection(db, 'platformFeatures'))
        : getDocs(query(collection(db, 'platformFeatures'), where('isPublic', '==', true)));

      const [membersSnapshot, projectsSnapshot, proposalsSnapshot, featuresSnapshot, homepageDoc] =
        await Promise.all([
          membersPromise,
          projectsPromise,
          proposalsPromise,
          featuresPromise,
          getDoc(doc(db, 'homepage', 'current')),
        ]);

      let members = membersSnapshot.docs.map((item) => this.memberFromSnapshot(item));
      let proposals = proposalsSnapshot.docs.map((item) => this.proposalFromSnapshot(item));

      if (user && !admin) {
        const [ownMemberDoc, ownProposalSnapshot] = await Promise.all([
          getDoc(doc(db, 'members', user.uid)),
          getDocs(query(collection(db, 'projectProposals'), where('authorId', '==', user.uid))),
        ]);

        if (ownMemberDoc.exists()) {
          members = this.mergeById(members, [this.memberFromSnapshot(ownMemberDoc)]);
        }
        proposals = this.mergeById(
          proposals,
          ownProposalSnapshot.docs.map((item) => this.proposalFromSnapshot(item)),
        );
      }

      this.members.set(members);
      this.projects.set(
        projectsSnapshot.docs.map((item) => this.projectFromSnapshot(item)),
      );
      this.proposals.set(proposals);
      this.features.set(
        featuresSnapshot.docs.map((item) => ({
          ...(item.data() as Omit<PlatformFeature, 'id'>),
          id: item.id,
        })),
      );
      this.homepage.set(
        homepageDoc.exists() ? (homepageDoc.data() as HomepageConfig) : this.emptyHomepage(),
      );

      await this.refreshParticipationRequests(db);
      await this.refreshCharterAcceptance(db);
      this.persistAllLocally();
      this.dataSource.set('firestore');
      this.saveMessage.set('Données chargées depuis Firestore.');
    } catch (error) {
      this.dataSource.set(this.demoMode ? 'demo' : 'unavailable');
      this.saveMessage.set(
        this.demoMode
          ? 'Firestore est inaccessible; les données locales de développement restent actives.'
          : 'Firestore est inaccessible. Les données locales ne sont pas utilisées en production.',
      );
      if (!this.demoMode) {
        this.clearProductionData();
      }
      console.error('Chargement Firestore impossible', error);
    } finally {
      this.loading.set(false);
    }
  }

  async submitProposal(input: ProposalWriteInput): Promise<ProjectProposal | null> {
    const user = this.auth.currentUser();
    if (!user) {
      this.saveMessage.set('Connectez-vous pour soumettre une proposition.');
      return null;
    }
    if (!this.hasAcceptedCharter()) {
      this.saveMessage.set('Acceptez la version actuelle de la charte avant de proposer un projet.');
      return null;
    }

    const now = new Date().toISOString();
    const proposal: ProjectProposal = {
      id: crypto.randomUUID(),
      title: input.title.trim(),
      summary: input.summary.trim(),
      problem: input.problem.trim(),
      audience: input.audience.trim(),
      projectType: input.projectType,
      technologies: this.cleanList(input.technologies),
      skillsNeeded: this.cleanList(input.skillsNeeded),
      authorId: user.uid,
      authorName: this.currentMember()?.displayName ?? 'Membre de la communauté',
      status: 'soumise',
      interestCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    const saved = await this.persistDocument('projectProposals', proposal.id, proposal);
    if (!saved) {
      return null;
    }

    this.proposals.update((items) => [proposal, ...items]);
    this.saveLocal('proposals', this.proposals());
    this.saveMessage.set('Proposition enregistrée dans Firestore.');
    return proposal;
  }

  canEditProposal(proposal: ProjectProposal): boolean {
    const userId = this.auth.currentUser()?.uid;
    return !!userId
      && proposal.authorId === userId
      && ['brouillon', 'soumise', 'à analyser', 'informations demandées'].includes(
        proposal.status,
      );
  }

  async updateOwnProposal(id: string, input: ProposalWriteInput): Promise<boolean> {
    const current = this.proposalById(id);
    if (!current || !this.canEditProposal(current)) {
      this.saveMessage.set('Cette proposition ne peut plus être modifiée avec votre compte.');
      return false;
    }
    if (!this.hasAcceptedCharter()) {
      this.saveMessage.set('Acceptez la version actuelle de la charte avant de modifier la proposition.');
      return false;
    }

    const updated: ProjectProposal = {
      ...current,
      title: input.title.trim(),
      summary: input.summary.trim(),
      problem: input.problem.trim(),
      audience: input.audience.trim(),
      projectType: input.projectType,
      technologies: this.cleanList(input.technologies),
      skillsNeeded: this.cleanList(input.skillsNeeded),
      authorName: this.currentMember()?.displayName ?? current.authorName,
      updatedAt: new Date().toISOString(),
    };

    const saved = await this.persistDocument('projectProposals', id, updated);
    if (!saved) {
      return false;
    }

    this.proposals.update((items) =>
      items.map((proposal) => (proposal.id === id ? updated : proposal)),
    );
    this.saveLocal('proposals', this.proposals());
    this.saveMessage.set('Proposition mise à jour dans Firestore.');
    return true;
  }

  async updateProposalStatus(id: string, status: ProposalStatus): Promise<boolean> {
    const current = this.proposalById(id);
    if (!current) {
      return false;
    }

    const updated: ProjectProposal = {
      ...current,
      status,
      updatedAt: new Date().toISOString(),
    };
    const saved = await this.persistDocument('projectProposals', id, updated);
    if (!saved) {
      return false;
    }

    this.proposals.update((items) =>
      items.map((proposal) => (proposal.id === id ? updated : proposal)),
    );
    this.saveLocal('proposals', this.proposals());
    this.saveMessage.set('Statut de la proposition enregistré.');
    return true;
  }

  participationForCurrentUser(proposalId: string): ParticipationRequest | undefined {
    const userId = this.auth.currentUser()?.uid;
    return userId
      ? this.participationRequests().find(
          (request) => request.proposalId === proposalId && request.userId === userId,
        )
      : undefined;
  }

  async submitParticipationRequest(
    proposalId: string,
    input: { desiredRole: string; message: string; availability: Availability },
  ): Promise<boolean> {
    const user = this.auth.currentUser();
    const proposal = this.proposalById(proposalId);
    if (!user || !proposal) {
      this.saveMessage.set('Connectez-vous et choisissez une proposition valide.');
      return false;
    }
    if (!this.hasAcceptedCharter()) {
      this.saveMessage.set('Acceptez la version actuelle de la charte avant de candidater.');
      return false;
    }
    if (['convertie en projet', 'refusée', 'archivée'].includes(proposal.status)) {
      this.saveMessage.set('Cette proposition ne reçoit plus de candidatures.');
      return false;
    }

    const existing = this.participationForCurrentUser(proposalId);
    if (existing && existing.status !== 'retirée') {
      this.saveMessage.set('Votre candidature est déjà enregistrée.');
      return false;
    }

    const now = new Date().toISOString();
    const member = this.currentMember();
    const request: ParticipationRequest = {
      id: `${proposalId}_${user.uid}`,
      proposalId,
      proposalTitle: proposal.title,
      userId: user.uid,
      memberName: member?.displayName ?? user.email,
      desiredRole: input.desiredRole.trim(),
      message: input.message.trim(),
      availability: input.availability,
      status: 'en attente',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    this.participationRequests.update((requests) => [
      request,
      ...requests.filter((item) => item.id !== request.id),
    ]);
    this.proposals.update((items) =>
      items.map((item) =>
        item.id === proposalId
          ? {
              ...item,
              interestCount:
                item.interestCount + (!existing || existing.status === 'retirée' ? 1 : 0),
              updatedAt: now,
            }
          : item,
      ),
    );
    this.saveLocal('participation-requests', this.participationRequests());
    this.saveLocal('proposals', this.proposals());

    const saved = await this.persistDocument(
      `projectProposals/${proposalId}/interests`,
      user.uid,
      request,
    );
    if (!saved) {
      this.participationRequests.update((requests) =>
        existing
          ? [existing, ...requests.filter((item) => item.id !== request.id)]
          : requests.filter((item) => item.id !== request.id),
      );
      this.proposals.update((items) =>
        items.map((item) =>
          item.id === proposalId
            ? {
                ...item,
                interestCount: Math.max(
                  0,
                  item.interestCount - (!existing || existing.status === 'retirée' ? 1 : 0),
                ),
              }
            : item,
        ),
      );
      this.saveLocal('participation-requests', this.participationRequests());
      this.saveLocal('proposals', this.proposals());
      this.saveMessage.set('Firestore a refusé la candidature. Vérifiez les règles et la connexion.');
      return false;
    }

    this.saveMessage.set('Votre candidature a été envoyée aux administrateurs.');
    return true;
  }

  async updateParticipationStatus(
    requestId: string,
    status: ParticipationStatus,
  ): Promise<boolean> {
    const current = this.participationRequests().find((request) => request.id === requestId);
    if (!current) {
      return false;
    }

    const updated: ParticipationRequest = {
      ...current,
      status,
      updatedAt: new Date().toISOString(),
    };
    const saved = await this.persistDocument(
      `projectProposals/${updated.proposalId}/interests`,
      updated.userId,
      updated,
    );
    if (!saved) {
      return false;
    }

    this.participationRequests.update((requests) =>
      requests.map((request) => (request.id === requestId ? updated : request)),
    );
    this.saveLocal('participation-requests', this.participationRequests());
    this.saveMessage.set('Candidature mise à jour.');
    return true;
  }

  async withdrawParticipationRequest(requestId: string): Promise<boolean> {
    const user = this.auth.currentUser();
    const current = this.participationRequests().find((request) => request.id === requestId);
    if (!user || !current || current.userId !== user.uid) {
      this.saveMessage.set('Cette candidature ne peut pas être retirée avec votre compte.');
      return false;
    }
    if (current.status !== 'en attente') {
      this.saveMessage.set('Seule une candidature en attente peut être retirée.');
      return false;
    }

    const updated: ParticipationRequest = {
      ...current,
      status: 'retirée',
      updatedAt: new Date().toISOString(),
    };
    const saved = await this.persistDocument(
      `projectProposals/${updated.proposalId}/interests`,
      updated.userId,
      updated,
    );
    if (!saved) {
      return false;
    }

    this.participationRequests.update((requests) =>
      requests.map((request) => (request.id === requestId ? updated : request)),
    );
    this.proposals.update((proposals) =>
      proposals.map((proposal) =>
        proposal.id === updated.proposalId
          ? { ...proposal, interestCount: Math.max(0, proposal.interestCount - 1) }
          : proposal,
      ),
    );
    this.saveLocal('participation-requests', this.participationRequests());
    this.saveLocal('proposals', this.proposals());
    this.saveMessage.set('Candidature retirée.');
    return true;
  }

  async saveMemberProfile(
    input: Omit<MemberProfile, 'id' | 'updatedAt' | 'projectIds'>,
  ): Promise<boolean> {
    const user = this.auth.currentUser();
    if (!user) {
      this.saveMessage.set('Connectez-vous pour enregistrer votre profil.');
      return false;
    }

    const existing = this.members().find((member) => member.id === user.uid);
    const profile: MemberProfile = {
      ...input,
      id: user.uid,
      projectIds: existing?.projectIds ?? [],
      updatedAt: new Date().toISOString(),
    };
    const saved = await this.persistDocument('members', profile.id, profile);
    if (!saved) {
      return false;
    }

    this.members.update((members) => [profile, ...members.filter((member) => member.id !== user.uid)]);
    this.saveLocal('members', this.members());
    this.saveMessage.set('Profil enregistré dans Firestore.');
    return true;
  }

  async saveProject(input: ProjectWriteInput): Promise<CommunityProject | null> {
    if (!this.isAdmin()) {
      this.saveMessage.set('Un compte administrateur est requis pour gérer les projets.');
      return null;
    }

    const existing = input.id
      ? this.projects().find((project) => project.id === input.id)
      : undefined;
    const id = existing?.id ?? crypto.randomUUID();
    const baseSlug = this.slugify(input.slug || input.name) || `projet-${id.slice(0, 8)}`;
    const slug = this.uniqueProjectSlug(baseSlug, id);
    const leadMemberId = input.leadMemberId.trim();
    const teamMemberIds = Array.from(
      new Set([leadMemberId, ...input.teamMemberIds].filter((memberId) => memberId.length > 0)),
    );

    if (!input.name.trim() || !input.summary.trim() || !leadMemberId) {
      this.saveMessage.set('Le nom, le résumé et le responsable sont obligatoires.');
      return null;
    }

    const project: CommunityProject = {
      id,
      slug,
      name: input.name.trim(),
      summary: input.summary.trim(),
      description: input.description.trim(),
      status: input.status,
      type: input.type,
      technologies: this.cleanList(input.technologies),
      leadMemberId,
      teamMemberIds,
      teamSize: teamMemberIds.length,
      needs: this.cleanList(input.needs),
      featured: input.status === 'archivé' ? false : input.featured,
      repositoryUrl: input.repositoryUrl.trim(),
      demoUrl: input.demoUrl.trim(),
      updatedAt: new Date().toISOString(),
    };

    const saved = await this.persistDocument('projects', project.id, project);
    if (!saved) {
      return null;
    }

    this.projects.update((projects) => [
      project,
      ...projects.filter((item) => item.id !== project.id),
    ]);
    this.saveLocal('projects', this.projects());
    await this.syncMemberProjectIds(project.id, teamMemberIds);
    this.saveMessage.set(existing ? 'Projet mis à jour dans Firestore.' : 'Projet créé dans Firestore.');
    return project;
  }

  async updateProjectTeam(
    projectId: string,
    teamMemberIds: string[],
    leadMemberId?: string,
  ): Promise<boolean> {
    if (!this.isAdmin()) {
      this.saveMessage.set('Un compte administrateur est requis pour modifier une équipe.');
      return false;
    }

    const current = this.projects().find((project) => project.id === projectId);
    if (!current) {
      return false;
    }

    const nextLead = leadMemberId ?? current.leadMemberId;
    const nextMembers = Array.from(
      new Set([nextLead, ...teamMemberIds].filter((memberId) => memberId.length > 0)),
    );
    const updated: CommunityProject = {
      ...current,
      leadMemberId: nextLead,
      teamMemberIds: nextMembers,
      teamSize: nextMembers.length,
      updatedAt: new Date().toISOString(),
    };

    const saved = await this.persistDocument('projects', projectId, updated);
    if (!saved) {
      return false;
    }

    this.projects.update((projects) =>
      projects.map((project) => (project.id === projectId ? updated : project)),
    );
    this.saveLocal('projects', this.projects());
    await this.syncMemberProjectIds(projectId, nextMembers);
    this.saveMessage.set('Équipe du projet enregistrée.');
    return true;
  }

  async convertProposalToProject(proposalId: string): Promise<CommunityProject | null> {
    const proposal = this.proposalById(proposalId);
    if (!proposal || !this.isAdmin()) {
      this.saveMessage.set('Conversion impossible avec ce compte.');
      return null;
    }
    if (
      !['acceptée', 'recrutement', 'équipe en formation', 'prête à démarrer'].includes(
        proposal.status,
      )
    ) {
      this.saveMessage.set('Acceptez d’abord la proposition avant de créer le projet.');
      return null;
    }

    const existingProject = this.projects().find((project) => project.id === proposal.id);
    if (existingProject) {
      if (proposal.status !== 'convertie en projet') {
        await this.updateProposalStatus(proposalId, 'convertie en projet');
      }
      this.saveMessage.set('Le projet existe déjà.');
      return existingProject;
    }

    const acceptedIds = this.participationRequests()
      .filter((request) => request.proposalId === proposalId && request.status === 'acceptée')
      .map((request) => request.userId);
    const leadMemberId = this.memberById(proposal.authorId)
      ? proposal.authorId
      : acceptedIds[0] ?? proposal.authorId;
    const teamMemberIds = Array.from(new Set([leadMemberId, ...acceptedIds]));
    const baseSlug = this.slugify(proposal.title) || `projet-${proposal.id.slice(0, 8)}`;
    const slug = this.uniqueProjectSlug(baseSlug);
    const project: CommunityProject = {
      id: proposal.id,
      slug,
      name: proposal.title,
      summary: proposal.summary,
      description: `${proposal.problem}

Public visé : ${proposal.audience}`,
      status: proposal.skillsNeeded.length ? 'recrutement' : 'préparation',
      type: proposal.projectType,
      technologies: proposal.technologies,
      leadMemberId,
      teamMemberIds,
      teamSize: teamMemberIds.length,
      needs: proposal.skillsNeeded,
      featured: false,
      repositoryUrl: '',
      demoUrl: '',
      updatedAt: new Date().toISOString(),
    };

    const saved = await this.persistDocument('projects', project.id, project);
    if (!saved) {
      return null;
    }

    this.projects.update((projects) => [project, ...projects]);
    this.saveLocal('projects', this.projects());
    await this.syncMemberProjectIds(project.id, teamMemberIds);
    const proposalUpdated = await this.updateProposalStatus(proposalId, 'convertie en projet');
    this.saveMessage.set(
      proposalUpdated
        ? 'La proposition a été transformée en projet.'
        : 'Le projet a été créé, mais le statut de la proposition doit être vérifié.',
    );
    return project;
  }

  async syncCurrentDataToFirestore(): Promise<void> {
    if (!this.demoMode) {
      this.saveMessage.set('La synchronisation initiale est désactivée en production.');
      return;
    }

    const db = this.firebase.firestore();
    if (!db || !this.isAdmin()) {
      this.saveMessage.set('Un compte administrateur Firebase est requis.');
      return;
    }

    this.loading.set(true);
    try {
      const writes: Promise<void>[] = [
        ...this.members().map((member) =>
          setDoc(doc(db, 'members', member.id), this.toDocumentData(member), { merge: true }),
        ),
        ...this.projects().map((project) =>
          setDoc(doc(db, 'projects', project.id), this.toDocumentData(project), { merge: true }),
        ),
        ...this.proposals().map((proposal) =>
          setDoc(doc(db, 'projectProposals', proposal.id), this.toDocumentData(proposal), { merge: true }),
        ),
        ...this.features().map((feature) =>
          setDoc(doc(db, 'platformFeatures', feature.id), this.toDocumentData(feature), { merge: true }),
        ),
        ...this.participationRequests().map((request) =>
          setDoc(
            doc(db, 'projectProposals', request.proposalId, 'interests', request.userId),
            request as DocumentData,
            { merge: true },
          ),
        ),
        setDoc(doc(db, 'homepage', 'current'), this.homepage() as DocumentData, { merge: true }),
      ];
      await Promise.all(writes);
      this.dataSource.set('firestore');
      this.saveMessage.set('Les données de développement ont été synchronisées avec Firestore.');
    } catch {
      this.saveMessage.set('La synchronisation Firestore a échoué. Vérifiez le compte et les règles.');
    } finally {
      this.loading.set(false);
    }
  }

  async saveHomepage(patch: Partial<HomepageConfig>): Promise<boolean> {
    const updated = { ...this.homepage(), ...patch, updatedAt: new Date().toISOString() };
    const saved = await this.persistDocument('homepage', 'current', updated);
    if (!saved) {
      return false;
    }

    this.homepage.set(updated);
    this.saveLocal('homepage', updated);
    this.saveMessage.set('Page d’accueil enregistrée dans Firestore.');
    return true;
  }

  async updateFeature(
    id: string,
    patch: Partial<Pick<PlatformFeature, 'status' | 'progress' | 'priority' | 'isPublic'>>,
  ): Promise<boolean> {
    const current = this.features().find((feature) => feature.id === id);
    if (!current) {
      return false;
    }

    const updated: PlatformFeature = {
      ...current,
      ...patch,
      progress: Math.min(100, Math.max(0, patch.progress ?? current.progress)),
      updatedAt: new Date().toISOString(),
    };
    const saved = await this.persistDocument('platformFeatures', id, updated);
    if (!saved) {
      return false;
    }

    this.features.update((features) =>
      features.map((feature) => (feature.id === id ? updated : feature)),
    );
    this.saveLocal('features', this.features());
    this.saveMessage.set('Fonctionnalité mise à jour.');
    return true;
  }

  async acceptCharter(): Promise<boolean> {
    const user = this.auth.currentUser();
    if (!user) {
      this.saveMessage.set('Connectez-vous pour accepter la charte.');
      return false;
    }
    if (this.hasAcceptedCharter()) {
      return true;
    }

    const acceptance: CharterAcceptance = {
      userId: user.uid,
      version: CURRENT_CHARTER_VERSION,
      acceptedAt: new Date().toISOString(),
    };
    const saved = await this.persistDocument('charterAcceptances', user.uid, acceptance);
    if (!saved) {
      return false;
    }

    this.charterAcceptance.set(acceptance);
    this.saveLocal('charter-acceptance', acceptance);
    this.saveMessage.set('Charte acceptée.');
    return true;
  }

  async ensureCurrentCharterAcceptance(): Promise<boolean> {
    await this.auth.waitUntilReady();
    const user = this.auth.currentUser();
    if (!user) {
      return false;
    }
    if (this.hasAcceptedCharter()) {
      return true;
    }

    const db = this.firebase.firestore();
    if (!db) {
      return this.demoMode && this.hasAcceptedCharter();
    }

    await this.refreshCharterAcceptance(db);
    return this.hasAcceptedCharter();
  }

  projectById(id: string): CommunityProject | undefined {
    return this.projects().find((project) => project.id === id);
  }

  projectBySlug(slug: string): CommunityProject | undefined {
    return this.projects().find(
      (project) => project.slug === slug && (project.status !== 'archivé' || this.isAdmin()),
    );
  }

  proposalById(id: string): ProjectProposal | undefined {
    return this.proposals().find((proposal) => proposal.id === id);
  }

  memberById(id: string): MemberProfile | undefined {
    return this.members().find((member) => member.id === id);
  }

  featureTone(status: FeatureStatus): 'good' | 'warning' | 'danger' | 'info' | 'neutral' {
    if (status === 'livrée') {
      return 'good';
    }
    if (status === 'en développement' || status === 'en test') {
      return 'info';
    }
    if (status === 'reportée') {
      return 'danger';
    }
    if (status === 'prévue' || status === 'en conception') {
      return 'warning';
    }
    return 'neutral';
  }

  private async persistDocument(
    collectionName: string,
    id: string,
    value: object,
  ): Promise<boolean> {
    const db = this.firebase.firestore();
    if (!db) {
      this.dataSource.set(this.demoMode ? 'demo' : 'unavailable');
      this.saveMessage.set(
        this.demoMode
          ? 'Modification enregistrée uniquement dans le mode local de développement.'
          : 'Firebase est indisponible. La modification n’a pas été enregistrée.',
      );
      return this.demoMode;
    }

    try {
      await setDoc(
        doc(db, collectionName, id),
        this.toDocumentData(value, collectionName.includes('/interests')),
      );
      this.dataSource.set('firestore');
      return true;
    } catch (error) {
      this.saveMessage.set('Firestore a refusé la modification. Aucune copie locale n’a été conservée.');
      console.error(`Écriture Firestore refusée dans ${collectionName}/${id}`, error);
      return false;
    }
  }

  private persistAllLocally(): void {
    this.saveLocal('members', this.members());
    this.saveLocal('projects', this.projects());
    this.saveLocal('proposals', this.proposals());
    this.saveLocal('participation-requests', this.participationRequests());
    this.saveLocal('features', this.features());
    this.saveLocal('homepage', this.homepage());
  }

  private async refreshParticipationRequests(db: Firestore): Promise<void> {
    const user = this.auth.currentUser();
    if (!user) {
      this.participationRequests.set([]);
      this.saveLocal('participation-requests', []);
      return;
    }

    let requests: ParticipationRequest[] = [];
    if (this.isAdmin()) {
      for (const proposal of this.proposals()) {
        const snapshot = await getDocs(
          collection(db, 'projectProposals', proposal.id, 'interests'),
        );
        requests.push(...snapshot.docs.map((item) => item.data() as ParticipationRequest));
      }
      await this.reconcileInterestCounts(db, requests);
    } else {
      const snapshot = await getDocs(
        query(collectionGroup(db, 'interests'), where('userId', '==', user.uid)),
      );
      requests = snapshot.docs.map((item) => item.data() as ParticipationRequest);
    }

    this.participationRequests.set(requests);
    this.saveLocal('participation-requests', requests);
  }

  private async reconcileInterestCounts(
    db: Firestore,
    requests: ParticipationRequest[],
  ): Promise<void> {
    const counts = new Map<string, number>();
    for (const request of requests) {
      if (request.status !== 'retirée') {
        counts.set(request.proposalId, (counts.get(request.proposalId) ?? 0) + 1);
      }
    }

    const changed = this.proposals()
      .map((proposal) => {
        const interestCount = counts.get(proposal.id) ?? 0;
        return interestCount === proposal.interestCount
          ? null
          : { ...proposal, interestCount, updatedAt: new Date().toISOString() };
      })
      .filter((proposal): proposal is ProjectProposal => !!proposal);

    if (!changed.length) {
      return;
    }

    try {
      await Promise.all(
        changed.map((proposal) =>
          setDoc(doc(db, 'projectProposals', proposal.id), this.toDocumentData(proposal), { merge: true }),
        ),
      );
      const changedById = new Map(changed.map((proposal) => [proposal.id, proposal]));
      this.proposals.update((proposals) =>
        proposals.map((proposal) => changedById.get(proposal.id) ?? proposal),
      );
      this.saveLocal('proposals', this.proposals());
    } catch (error) {
      console.error('Réconciliation des candidatures impossible', error);
    }
  }

  private slugify(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72);
  }

  private uniqueProjectSlug(baseSlug: string, exceptProjectId = ''): string {
    let slug = baseSlug;
    let suffix = 2;
    while (
      this.projects().some(
        (project) => project.id !== exceptProjectId && project.slug === slug,
      )
    ) {
      slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
    return slug;
  }

  private async syncMemberProjectIds(
    projectId: string,
    nextMemberIds: string[],
  ): Promise<void> {
    const next = new Set(nextMemberIds);
    const changedProfiles = this.members()
      .map((member) => {
        const hasProject = member.projectIds.includes(projectId);
        const shouldHaveProject = next.has(member.id);
        if (hasProject === shouldHaveProject) {
          return null;
        }

        const projectIds = shouldHaveProject
          ? Array.from(new Set([...member.projectIds, projectId]))
          : member.projectIds.filter((id) => id !== projectId);
        return { ...member, projectIds, updatedAt: new Date().toISOString() };
      })
      .filter((member): member is MemberProfile => !!member);

    if (!changedProfiles.length) {
      return;
    }

    const results = await Promise.all(
      changedProfiles.map((member) => this.persistDocument('members', member.id, member)),
    );
    const savedProfiles = changedProfiles.filter((_member, index) => results[index]);
    if (!savedProfiles.length) {
      return;
    }

    const savedById = new Map(savedProfiles.map((member) => [member.id, member]));
    this.members.update((members) =>
      members.map((member) => savedById.get(member.id) ?? member),
    );
    this.saveLocal('members', this.members());
  }

  private toDocumentData(value: object, keepId = false): DocumentData {
    const data = { ...value } as Record<string, unknown>;
    if (!keepId) {
      delete data['id'];
    }
    return data as DocumentData;
  }

  private async refreshCharterAcceptance(db: Firestore): Promise<void> {
    const user = this.auth.currentUser();
    if (!user) {
      this.charterAcceptance.set(null);
      this.saveLocal('charter-acceptance', null);
      return;
    }

    const snapshot = await getDoc(doc(db, 'charterAcceptances', user.uid));
    const acceptance = snapshot.exists()
      ? (snapshot.data() as CharterAcceptance)
      : null;
    this.charterAcceptance.set(acceptance);
    this.saveLocal('charter-acceptance', acceptance);
  }

  private memberFromSnapshot(
    snapshot: QueryDocumentSnapshot<DocumentData> | DocumentSnapshot<DocumentData>,
  ): MemberProfile {
    return { ...(snapshot.data() as Omit<MemberProfile, 'id'>), id: snapshot.id };
  }

  private proposalFromSnapshot(
    snapshot: QueryDocumentSnapshot<DocumentData> | DocumentSnapshot<DocumentData>,
  ): ProjectProposal {
    return { ...(snapshot.data() as Omit<ProjectProposal, 'id'>), id: snapshot.id };
  }

  private projectFromSnapshot(
    snapshot: QueryDocumentSnapshot<DocumentData> | DocumentSnapshot<DocumentData>,
  ): CommunityProject {
    const data = snapshot.data() as Omit<CommunityProject, 'id'>;
    const teamMemberIds = Array.isArray(data.teamMemberIds)
      ? data.teamMemberIds
      : [data.leadMemberId];
    return {
      ...data,
      id: snapshot.id,
      teamMemberIds,
      teamSize: teamMemberIds.length,
    };
  }

  private mergeById<T extends { id: string }>(first: T[], second: T[]): T[] {
    return Array.from(new Map([...first, ...second].map((item) => [item.id, item])).values());
  }

  private initialData<T>(key: string, developmentFallback: T, productionFallback: T): T {
    return this.demoMode ? this.loadLocal(key, developmentFallback) : productionFallback;
  }

  private clearProductionData(): void {
    this.members.set([]);
    this.projects.set([]);
    this.proposals.set([]);
    this.participationRequests.set([]);
    this.features.set([]);
    this.homepage.set(this.emptyHomepage());
    this.charterAcceptance.set(null);
  }

  private emptyHomepage(): HomepageConfig {
    return {
      title: 'Développeur Québec',
      subtitle: 'Des développeuses et développeurs d’ici qui construisent ensemble.',
      intro: 'La communauté est en cours d’initialisation. Revenez bientôt pour découvrir les membres et les projets.',
      primaryCtaLabel: 'Créer mon profil',
      primaryCtaUrl: '/profil',
      secondaryCtaLabel: 'Découvrir la communauté',
      secondaryCtaUrl: '/communaute',
      featuredProjectIds: [],
      updatedAt: '',
    };
  }

  private cleanList(values: string[]): string[] {
    return values.map((value) => value.trim()).filter((value) => value.length > 0);
  }

  private loadLocal<T>(key: string, fallback: T): T {
    if (!this.demoMode) {
      return fallback;
    }

    try {
      if (typeof localStorage === 'undefined') {
        return fallback;
      }
      const raw = localStorage.getItem(`${STORAGE_PREFIX}.${key}`);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private saveLocal(key: string, value: unknown): void {
    if (!this.demoMode) {
      return;
    }

    try {
      if (typeof localStorage === 'undefined') {
        return;
      }
      localStorage.setItem(`${STORAGE_PREFIX}.${key}`, JSON.stringify(value));
    } catch {
      return;
    }
  }

  private seedHomepage(): HomepageConfig {
    return {
      title: 'Développeur Québec',
      subtitle: 'Des développeuses et développeurs d’ici qui construisent ensemble.',
      intro:
        'Présentez vos réalisations, proposez des projets et formez des équipes pour créer des outils utiles au Québec.',
      primaryCtaLabel: 'Proposer un projet',
      primaryCtaUrl: '/propositions/nouvelle',
      secondaryCtaLabel: 'Découvrir les projets',
      secondaryCtaUrl: '/projets',
      featuredProjectIds: ['dev-quebec', 'copie-plus'],
      updatedAt: '2026-08-05T00:00:00.000Z',
    };
  }

  private seedMembers(): MemberProfile[] {
    return [
      {
        id: 'philippe-malric',
        displayName: 'Philippe Malric',
        headline: 'Développeur full-stack, données et technologies éducatives',
        region: 'Montréal',
        bio: 'Je conçois des applications web et des outils interactifs orientés données, IA appliquée et apprentissage.',
        skills: ['Développement web', 'Science des données', 'Vulgarisation'],
        technologies: ['Angular', 'Firebase', 'TypeScript', 'Python'],
        availability: 'disponible',
        githubUrl: '',
        linkedinUrl: 'https://www.linkedin.com/in/philippe-malric',
        websiteUrl: '',
        projectIds: ['dev-quebec'],
        isVisible: true,
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
      {
        id: 'richard-demo',
        displayName: 'Richard',
        headline: 'Produits numériques et développement logiciel',
        region: 'Québec',
        bio: 'Intéressé par les produits grand public utiles qui peuvent aussi donner de la visibilité aux solutions locales.',
        skills: ['Idéation produit', 'Architecture', 'Développement'],
        technologies: ['Web', 'API', 'Cloud'],
        availability: 'occasionnel',
        githubUrl: '',
        linkedinUrl: '',
        websiteUrl: '',
        projectIds: ['copie-plus'],
        isVisible: true,
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
      {
        id: 'amelie-demo',
        displayName: 'Amélie',
        headline: 'Designer UX/UI et développeuse front-end',
        region: 'Laval',
        bio: 'Je transforme des besoins complexes en interfaces claires, accessibles et agréables à utiliser.',
        skills: ['UX', 'Design d’interface', 'Accessibilité'],
        technologies: ['Figma', 'Angular', 'CSS'],
        availability: 'disponible',
        githubUrl: '',
        linkedinUrl: '',
        websiteUrl: '',
        projectIds: [],
        isVisible: true,
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
    ];
  }

  private seedProjects(): CommunityProject[] {
    return [
      {
        id: 'dev-quebec',
        slug: 'dev-quebec',
        name: 'Développeur Québec',
        summary: 'La plateforme collaborative de la communauté.',
        description:
          'Un lieu pour présenter les membres et leurs projets, recueillir des propositions, former des équipes et suivre l’évolution de la communauté.',
        status: 'développement',
        type: 'communautaire',
        technologies: ['Angular', 'Firebase', 'TypeScript'],
        leadMemberId: 'philippe-malric',
        teamMemberIds: ['philippe-malric'],
        teamSize: 1,
        needs: ['Développement front-end', 'UX/UI', 'Règles de gouvernance'],
        featured: true,
        repositoryUrl: '',
        demoUrl: '',
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
      {
        id: 'copie-plus',
        slug: 'copie-plus',
        name: 'Copie+ — presse-papiers évolué',
        summary: 'Un outil simple pour organiser, retrouver et réutiliser ses contenus.',
        description:
          'Une proposition d’outil grand public capable de gérer des modèles, des favoris et un historique de contenus, avec une approche respectueuse de la vie privée.',
        status: 'recrutement',
        type: 'communautaire',
        technologies: ['Web', 'PWA', 'TypeScript'],
        leadMemberId: 'richard-demo',
        teamMemberIds: ['richard-demo'],
        teamSize: 1,
        needs: ['Validation du besoin', 'Développement PWA', 'Sécurité'],
        featured: true,
        repositoryUrl: '',
        demoUrl: '',
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
      {
        id: 'comparateur-local',
        slug: 'comparateur-local',
        name: 'Comparateur local',
        summary: 'Comparer des solutions québécoises avec le reste du marché.',
        description:
          'Un comparateur transparent où les critères, les méthodes de classement et les liens commerciaux sont clairement identifiés.',
        status: 'préparation',
        type: 'commercial',
        technologies: ['Angular', 'API', 'Données'],
        leadMemberId: 'richard-demo',
        teamMemberIds: ['richard-demo'],
        teamSize: 1,
        needs: ['Modèle d’affaires', 'Collecte de données', 'Cadre éthique'],
        featured: false,
        repositoryUrl: '',
        demoUrl: '',
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
    ];
  }

  private seedProposals(): ProjectProposal[] {
    return [
      {
        id: 'proposal-copie-plus',
        title: 'Presse-papiers évolué multiplateforme',
        summary: 'Centraliser des extraits, modèles et contenus souvent réutilisés.',
        problem: 'Le copier-coller natif est limité et les contenus utiles se perdent rapidement.',
        audience: 'Professionnels, développeurs et personnes qui réutilisent souvent les mêmes contenus.',
        projectType: 'communautaire',
        technologies: ['PWA', 'TypeScript'],
        skillsNeeded: ['Produit', 'Sécurité', 'Développement web'],
        authorId: 'richard-demo',
        authorName: 'Richard',
        status: 'recrutement',
        interestCount: 2,
        createdAt: '2026-08-04T15:00:00.000Z',
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
      {
        id: 'proposal-comparator',
        title: 'Comparateur de produits et services québécois',
        summary: 'Comparer clairement les offres locales avec les alternatives du marché.',
        problem: 'Il est difficile de repérer les solutions locales et de comprendre leurs différences réelles.',
        audience: 'Grand public et petites organisations québécoises.',
        projectType: 'commercial',
        technologies: ['Angular', 'API', 'Données'],
        skillsNeeded: ['Données', 'Marketing', 'UX'],
        authorId: 'richard-demo',
        authorName: 'Richard',
        status: 'à analyser',
        interestCount: 1,
        createdAt: '2026-08-04T16:00:00.000Z',
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
    ];
  }

  private seedParticipationRequests(): ParticipationRequest[] {
    return [
      {
        id: 'proposal-copie-plus_amelie-demo',
        proposalId: 'proposal-copie-plus',
        proposalTitle: 'Presse-papiers évolué multiplateforme',
        userId: 'amelie-demo',
        memberName: 'Amélie',
        desiredRole: 'UX/UI et développement front-end',
        message: 'Je peux aider à valider les parcours et construire une première interface accessible.',
        availability: 'occasionnel',
        status: 'acceptée',
        createdAt: '2026-08-05T00:00:00.000Z',
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
    ];
  }

  private seedFeatures(): PlatformFeature[] {
    return [
      {
        id: 'member-directory',
        title: 'Répertoire des membres',
        description: 'Profils publics, compétences, technologies et disponibilité.',
        status: 'livrée',
        priority: 'haute',
        progress: 100,
        isPublic: true,
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
      {
        id: 'proposal-workflow',
        title: 'Gestion des propositions',
        description: 'Soumission, analyse, recrutement et transformation en projet.',
        status: 'en développement',
        priority: 'haute',
        progress: 65,
        isPublic: true,
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
      {
        id: 'named-participation',
        title: 'Candidatures nominatives',
        description: 'Une candidature par membre, avec rôle, disponibilité et décision administrative.',
        status: 'livrée',
        priority: 'haute',
        progress: 100,
        isPublic: true,
        updatedAt: '2026-08-05T12:30:00.000Z',
      },
      {
        id: 'member-space',
        title: 'Espace membre et suivi',
        description: 'Tableau de bord personnel, suivi des propositions, candidatures, équipes et charte obligatoire.',
        status: 'livrée',
        priority: 'haute',
        progress: 100,
        isPublic: true,
        updatedAt: '2026-08-05T14:00:00.000Z',
      },
      {
        id: 'github-integration',
        title: 'Intégration GitHub',
        description: 'Afficher les dépôts, enjeux et contributions sans recréer un outil de tickets.',
        status: 'prévue',
        priority: 'normale',
        progress: 10,
        isPublic: true,
        updatedAt: '2026-08-05T00:00:00.000Z',
      },
    ];
  }
}
