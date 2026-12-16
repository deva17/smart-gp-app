import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';
import { filter, firstValueFrom, take } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { HostContextService } from '../services/host-context.service';
import { UnderDevelopmentDialogService } from '../admin/under-development-dialog.service';

async function waitForAuthInitialization(auth: AuthService): Promise<void> {
  if (auth.initialized()) {
    return;
  }

  await firstValueFrom(toObservable(auth.initialized).pipe(filter(Boolean), take(1)));
}

export const adminAuthGuard: CanActivateFn = async () => {
  const router = inject(Router);
  if (inject(HostContextService).context.mode !== 'admin') {
    return router.createUrlTree(['/']);
  }

  const auth = inject(AuthService);
  await waitForAuthInitialization(auth);
  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }
  return true;
};

export const adminLoginGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const hostMode = inject(HostContextService).context.mode;
  if (hostMode === 'tenant') {
    return router.createUrlTree(['/']);
  }
  if (hostMode !== 'admin') {
    return true;
  }

  const auth = inject(AuthService);
  await waitForAuthInitialization(auth);
  return auth.isAuthenticated() ? router.createUrlTree(['/admin/website']) : true;
};

export const underDevelopmentRouteGuard: CanActivateFn = async (route) => {
  const dialog = inject(UnderDevelopmentDialogService);
  const router = inject(Router);
  const sectionName =
    typeof route.data['underDevelopmentLabel'] === 'string'
      ? route.data['underDevelopmentLabel']
      : route.routeConfig?.path ?? 'हा विभाग';
  await dialog.show(sectionName);
  return router.createUrlTree(['/admin/website']);
};
