import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.waitUntilReady();

  return auth.isSignedIn()
    ? true
    : router.createUrlTree(['/connexion'], { queryParams: { retour: state.url } });
};

export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.waitUntilReady();

  if (!auth.isSignedIn()) {
    return router.createUrlTree(['/connexion'], { queryParams: { retour: '/admin' } });
  }

  return auth.isAdmin()
    ? true
    : router.createUrlTree(['/'], { queryParams: { acces: 'administration-refuse' } });
};
