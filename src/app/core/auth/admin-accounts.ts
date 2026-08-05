export interface AdminAccount {
  name: string;
  email: string;
}

export const ADMIN_ACCOUNTS: readonly AdminAccount[] = [
  { name: 'Philippe Malric', email: 'malric.philippe@gmail.com' },
  { name: 'Jean-Michael Roberge', email: 'roberge.technologies@outlook.com' },
  { name: 'Kristian Kastillo', email: 'sadkodev@duck.com' },
] as const;

const ADMIN_EMAILS = new Set(ADMIN_ACCOUNTS.map((account) => account.email.toLowerCase()));

export function isAuthorizedAdminEmail(email: string): boolean {
  return ADMIN_EMAILS.has(email.trim().toLowerCase());
}
