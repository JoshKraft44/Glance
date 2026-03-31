import { inject } from '@angular/core';
import { Router } from '@angular/router';

export const authGuard = () => {
  const router = inject(Router);

  // TODO: Replace localStorage check with backend-backed auth validation
  // (token validation endpoint or refresh-token based session check).
  const isAuthenticated = !!localStorage.getItem('glance-user');

  if (!isAuthenticated) {
    router.navigate(['/login']);
    return false;
  }

  return true;
};
