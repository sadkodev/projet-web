export interface AppUser {
  uid: string;
  email: string;
  isDemo: boolean;
  isAnonymous: boolean;
  isEmailVerified: boolean;
  providerIds: string[];
}
