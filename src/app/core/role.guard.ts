import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

/** Home di un utente secondo il suo ruolo: il coach ha la propria casa, tutti gli altri l'area membre. */
export function homeForRole(role: Role | null): string {
  return role === 'COACH' ? '/coach/dashboard' : '/dashboard';
}

/**
 * Guard parametrico sul ruolo atteso. `authGuard` risponde a «loggato sì/no»; questo aggiunge «quale
 * ruolo». Un anonimo va a /connexion (con returnUrl); un loggato del ruolo sbagliato è rimandato alla
 * propria home. Il ruolo è recuperato da AuthService (da /profile/me se ignoto dopo un hard-reload).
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
        // L'admin passa qualunque area. Non è una scorciatoia: l'admin non ha un'area FE dedicata
        // (nessun /admin/*), quindi respingerlo sia dall'area membre sia da quella coach lo lascerebbe
        // senza destinazione — homeForRole(ADMIN) rientra nell'area membre, che lo respingerebbe di
        // nuovo: redirect infinito. Il giorno in cui nasce /admin/*, questa clausola va rivista.
        if (role === expected || role === 'ADMIN') {
          return true;
        }
        return router.createUrlTree([homeForRole(role)]);
      }),
    );
  };
}
