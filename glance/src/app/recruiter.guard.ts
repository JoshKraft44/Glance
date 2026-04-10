import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { AuthService } from './services/auth.service';

export const recruiterGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const cachedUser = authService.getCurrentUserSnapshot();

  if (cachedUser) {
    const allowed = cachedUser.user_type === 'recruiter' || cachedUser.user_type === 'admin';
    return of(allowed ? true : router.createUrlTree(['/review']));
  }

  return authService.getCurrentUser().pipe(
    map((user) => {
      if (!user) return router.createUrlTree(['/login']);
      const allowed = user.user_type === 'recruiter' || user.user_type === 'admin';
      return allowed ? true : router.createUrlTree(['/review']);
    }),
    catchError(() => of(router.createUrlTree(['/login'])))
  );
};
