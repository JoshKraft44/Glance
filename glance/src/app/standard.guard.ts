import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { AuthService } from './services/auth.service';

export const standardGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.getCurrentUser().pipe(
    map((user) => {
      if (!user) return router.createUrlTree(['/login']);
      if (user.user_type === 'admin') return router.createUrlTree(['/admin']);
      if (user.user_type === 'recruiter') return router.createUrlTree(['/review']);
      return true;
    }),
    catchError(() => of(router.createUrlTree(['/login'])))
  );
};
