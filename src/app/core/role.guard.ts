import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

/** Home di un utente secondo il suo ruolo: coach e admin hanno la propria casa, il membre l'area réservée. */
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
 * Guard parametrico sul ruolo atteso. `authGuard` risponde a «loggato sì/no»; questo aggiunge «quale
 * ruolo». Un anonimo va a /connexion (con returnUrl); un loggato del ruolo sbagliato è rimandato alla
 * propria home. Il ruolo è recuperato da AuthService (da /profile/me se ignoto dopo un hard-reload).
 *
 * Niente clausola superuser: solo `role === expected` passa. In 21a l'admin passava qualunque area
 * perché non aveva un'area FE propria — homeForRole(ADMIN) rientrava nell'area membre, che l'avrebbe
 * respinto di nuovo: redirect infinito. Da 37a l'admin ha `/admin/*` (e homeForRole(ADMIN) =
 * /admin/dashboard), quindi la premessa è caduta: l'admin è confinato alla sua casa e un suo ingresso
 * in /dashboard o /coach/* viene rediretto verso /admin/dashboard (raggiungibile via roleGuard('ADMIN'),
 * dove `role === expected`: nessun rimbalzo). Scelta voluta — l'admin non ha cani né prenotazioni:
 * l'area membre gli darebbe 403 su ogni pannello.
 */
export function roleGuard(expected: Role): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.isLoggedIn()) {
      return router.createUrlTree(['/connexion'], { queryParams: { returnUrl: state.url } });
    }

    return auth.ensureRole().pipe(
      map((role) => {
        if (role === expected) {
          return true;
        }
        return router.createUrlTree([homeForRole(role)]);
      }),
    );
  };
}
