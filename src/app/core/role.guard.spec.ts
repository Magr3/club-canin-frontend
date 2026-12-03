import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { CanActivateFn, provideRouter, Router, UrlTree } from '@angular/router';
import { Observable, firstValueFrom, isObservable, of, throwError } from 'rxjs';
import { roleGuard } from './role.guard';
import { AuthService } from './auth.service';

/** Esegue il guard nel contesto di injection e restituisce una Promise. */
function run(guard: CanActivateFn, url = '/coach/dashboard'): Promise<boolean | UrlTree> {
  const result = TestBed.runInInjectionContext(() =>
    guard({} as never, { url } as never),
  ) as boolean | UrlTree | Observable<boolean | UrlTree>;
  return isObservable(result) ? firstValueFrom(result) : Promise.resolve(result);
}

describe('roleGuard', () => {
  function setup(auth: Partial<AuthService>): Router {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    return TestBed.inject(Router);
  }

  it('laisse passer un coach sur /coach/*', async () => {
    setup({ isLoggedIn: () => true, ensureRole: () => of('COACH') } as never);
    expect(await run(roleGuard('COACH'))).toBe(true);
  });

  it('renvoie un membre vers /dashboard', async () => {
    const router = setup({ isLoggedIn: () => true, ensureRole: () => of('USER') } as never);
    const result = await run(roleGuard('COACH'));
    expect(router.serializeUrl(result as UrlTree)).toBe('/dashboard');
  });

  it('laisse passer un admin sur /admin/* (roleGuard ADMIN)', async () => {
    setup({ isLoggedIn: () => true, ensureRole: () => of('ADMIN') } as never);
    expect(await run(roleGuard('ADMIN'), '/admin/dashboard')).toBe(true);
  });

  it('renvoie un coach hors de /admin/* vers /coach/dashboard (roleGuard ADMIN)', async () => {
    const router = setup({ isLoggedIn: () => true, ensureRole: () => of('COACH') } as never);
    const result = await run(roleGuard('ADMIN'), '/admin/dashboard');
    expect(router.serializeUrl(result as UrlTree)).toBe('/coach/dashboard');
  });

  it('renvoie un membre hors de /admin/* vers /dashboard (roleGuard ADMIN)', async () => {
    const router = setup({ isLoggedIn: () => true, ensureRole: () => of('USER') } as never);
    const result = await run(roleGuard('ADMIN'), '/admin/dashboard');
    expect(router.serializeUrl(result as UrlTree)).toBe('/dashboard');
  });

  it('renvoie un anonyme de /admin/* vers /connexion en gardant le returnUrl', async () => {
    const router = setup({ isLoggedIn: () => false, ensureRole: () => of(null) } as never);
    const result = await run(roleGuard('ADMIN'), '/admin/dashboard');
    expect(router.serializeUrl(result as UrlTree)).toBe(
      '/connexion?returnUrl=%2Fadmin%2Fdashboard',
    );
  });

  // L'admin ha la sua area /admin: se prova ad andare nell'area socio o coach viene rimandato a /admin/dashboard.
  it('renvoie un admin de l’aire membre vers /admin/dashboard (roleGuard USER)', async () => {
    const router = setup({ isLoggedIn: () => true, ensureRole: () => of('ADMIN') } as never);
    const result = await run(roleGuard('USER'), '/dashboard');
    expect(router.serializeUrl(result as UrlTree)).toBe('/admin/dashboard');
  });

  it('renvoie un admin de l’aire coach vers /admin/dashboard (roleGuard COACH)', async () => {
    const router = setup({ isLoggedIn: () => true, ensureRole: () => of('ADMIN') } as never);
    const result = await run(roleGuard('COACH'), '/coach/dashboard');
    expect(router.serializeUrl(result as UrlTree)).toBe('/admin/dashboard');
  });

  it('renvoie un anonyme vers /connexion en gardant le returnUrl', async () => {
    const router = setup({ isLoggedIn: () => false, ensureRole: () => of(null) } as never);
    const result = await run(roleGuard('COACH'), '/coach/dashboard');
    expect(router.serializeUrl(result as UrlTree)).toBe(
      '/connexion?returnUrl=%2Fcoach%2Fdashboard',
    );
  });
});

/**
 * Sessione scaduta: il token (24h) è ancora nel localStorage ma il ruolo no (è solo in memoria).
 * authGuard lascia passare, ensureRole() chiama /profile/me e riceve 401.
 * Prima l'errore non veniva gestito e la navigazione restava bloccata.
 */
describe('roleGuard — session expirée', () => {
  function setupFailing(status: number) {
    const logout = vi.fn();
    const auth = {
      isLoggedIn: () => true,
      ensureRole: () => throwError(() => new HttpErrorResponse({ status })),
      logout,
    };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    return { router: TestBed.inject(Router), logout };
  }

  it('renvoie vers /connexion avec le returnUrl quand /profile/me répond 401', async () => {
    const { router } = setupFailing(401);
    const result = await run(roleGuard('USER'), '/mes-reservations');
    expect(router.serializeUrl(result as UrlTree)).toBe('/connexion?returnUrl=%2Fmes-reservations');
  });

  /** Con un 401 il token non vale più: lo cancello. */
  it('ferme la session sur 401', async () => {
    const { logout } = setupFailing(401);
    await run(roleGuard('USER'), '/mes-reservations');
    expect(logout).toHaveBeenCalled();
  });

  /** Se il server non risponde (0 o 5xx) non faccio logout: il token potrebbe essere ancora valido. */
  it('redirige sans déconnecter quand le serveur est injoignable (0 / 5xx)', async () => {
    const { router, logout } = setupFailing(0);
    const result = await run(roleGuard('USER'), '/mes-chiens');
    expect(router.serializeUrl(result as UrlTree)).toBe('/connexion?returnUrl=%2Fmes-chiens');
    expect(logout).not.toHaveBeenCalled();
  });
});
