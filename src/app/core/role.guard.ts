import { inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from './auth.service';

/** Pagina iniziale per ogni ruolo. */
export function homeForRole(role: Role | null): string {
  switch (role) {
    case 'COACH':
      return '/coach/dashboard';
    case 'ADMIN':
      return '/admin/dashboard';
    default:
      return '/dashboard';
  }
}

/**
 * Guard sul ruolo. authGuard controlla se sei loggato, questo controlla che ruolo hai.
 * Anonimo -> /connexion (con returnUrl); ruolo sbagliato -> la sua home.
 * Passa solo role === expected (anche l'admin ha la sua area).
 */
export function roleGuard(expected: Role): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);

    const toConnexion = () =>
      router.createUrlTree(['/connexion'], { queryParams: { returnUrl: state.url } });

    if (!auth.isLoggedIn()) {
      return toConnexion();
    }

    return auth.ensureRole().pipe(
      map((role) => {
        if (role === expected) {
          return true;
        }
        return router.createUrlTree([homeForRole(role)]);
      }),
      catchError((err: HttpErrorResponse) => {
        if (err.status === 401 || err.status === 403) {
          auth.logout();
        }
        return of(toConnexion());
      }),
    );
  };
}
