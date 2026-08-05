import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../auth/auth.service';
import { CommunityService } from './community.service';

export const charterGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const community = inject(CommunityService);
  const router = inject(Router);

  await auth.waitUntilReady();

  if (!auth.isSignedIn()) {
    return router.createUrlTree(['/connexion'], { queryParams: { retour: state.url } });
  }

  const accepted = await community.ensureCurrentCharterAcceptance();
  return accepted
    ? true
    : router.createUrlTree(['/charte'], {
        queryParams: { retour: state.url, acceptation: 'requise' },
      });
};
