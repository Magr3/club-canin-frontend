import { inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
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
 *
 * **La chiamata può fallire, e il fallimento è un caso normale** (ticket 51). `ensureRole()` interroga
 * /profile/me quando il ruolo non è in memoria — cioè a ogni hard-reload, perché `_role` vive solo lì
 * mentre il token sopravvive in `localStorage`. Con un token **scaduto** (login la sera, demo il mattino:
 * `jwt.expiration-ms` = 24 h) `authGuard` passa — guarda la sola presenza — e qui arriva un 401. Senza
 * `catchError` l'observable *errava*: il router riceveva una NavigationError, la navigazione si fermava e
 * lo schermo restava **bianco**, con l'URL che ricadeva su `/` e un `HttpErrorResponse` nella sola console.
 * Verificato a runtime prima del fix. Da qui la regola: da questo guard esce **sempre** un `UrlTree`.
 *
 * La sessione si chiude solo su 401/403 — quel token non è più buono, tenerlo ripresenterebbe lo stesso
 * muro alla navigazione seguente. Su rete assente o 5xx il token resta: irraggiungibile ≠ invalido. Il
 * redirect avviene comunque, perché senza ruolo accertato nessuna area privata è autorizzabile.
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
