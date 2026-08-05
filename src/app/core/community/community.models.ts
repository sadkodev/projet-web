export const CURRENT_CHARTER_VERSION = '1.0';

export type DataSource = 'demo' | 'firestore' | 'unavailable';
export type Availability = 'disponible' | 'occasionnel' | 'indisponible';
export type ProjectStatus =
  | 'préparation'
  | 'recrutement'
  | 'développement'
  | 'test'
  | 'production'
  | 'pause'
  | 'terminé'
  | 'archivé';
export type ProposalStatus =
  | 'brouillon'
  | 'soumise'
  | 'à analyser'
  | 'informations demandées'
  | 'acceptée'
  | 'recrutement'
  | 'équipe en formation'
  | 'prête à démarrer'
  | 'convertie en projet'
  | 'refusée'
  | 'archivée';
export type ParticipationStatus = 'en attente' | 'acceptée' | 'refusée' | 'retirée';
export type FeatureStatus =
  | 'idée'
  | 'à analyser'
  | 'prévue'
  | 'en conception'
  | 'en développement'
  | 'en test'
  | 'livrée'
  | 'reportée';

export interface MemberProfile {
  id: string;
  displayName: string;
  headline: string;
  region: string;
  bio: string;
  skills: string[];
  technologies: string[];
  availability: Availability;
  githubUrl: string;
  linkedinUrl: string;
  websiteUrl: string;
  projectIds: string[];
  isVisible: boolean;
  updatedAt: string;
}

export interface CommunityProject {
  id: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  status: ProjectStatus;
  type: 'communautaire' | 'personnel' | 'commercial' | 'libre';
  technologies: string[];
  leadMemberId: string;
  teamMemberIds: string[];
  teamSize: number;
  needs: string[];
  featured: boolean;
  repositoryUrl: string;
  demoUrl: string;
  updatedAt: string;
}

export interface ProjectWriteInput {
  id?: string;
  name: string;
  slug: string;
  summary: string;
  description: string;
  status: ProjectStatus;
  type: CommunityProject['type'];
  technologies: string[];
  leadMemberId: string;
  teamMemberIds: string[];
  needs: string[];
  featured: boolean;
  repositoryUrl: string;
  demoUrl: string;
}

export interface ProjectProposal {
  id: string;
  title: string;
  summary: string;
  problem: string;
  audience: string;
  projectType: 'communautaire' | 'personnel' | 'commercial' | 'libre';
  technologies: string[];
  skillsNeeded: string[];
  authorId: string;
  authorName: string;
  status: ProposalStatus;
  interestCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProposalWriteInput {
  title: string;
  summary: string;
  problem: string;
  audience: string;
  projectType: ProjectProposal['projectType'];
  technologies: string[];
  skillsNeeded: string[];
}

export interface ParticipationRequest {
  id: string;
  proposalId: string;
  proposalTitle?: string;
  userId: string;
  memberName: string;
  desiredRole: string;
  message: string;
  availability: Availability;
  status: ParticipationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CharterAcceptance {
  userId: string;
  version: string;
  acceptedAt: string;
}

export interface PlatformFeature {
  id: string;
  title: string;
  description: string;
  status: FeatureStatus;
  priority: 'basse' | 'normale' | 'haute';
  progress: number;
  isPublic: boolean;
  updatedAt: string;
}

export interface HomepageConfig {
  title: string;
  subtitle: string;
  intro: string;
  primaryCtaLabel: string;
  primaryCtaUrl: string;
  secondaryCtaLabel: string;
  secondaryCtaUrl: string;
  featuredProjectIds: string[];
  updatedAt: string;
}

export interface CommunityStats {
  members: number;
  activeProjects: number;
  openProposals: number;
  contributorsNeeded: number;
}
