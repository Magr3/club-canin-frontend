import { TestBed } from '@angular/core/testing';
import { CanActivateFn, provideRouter, Router, UrlTree } from '@angular/router';
import { Observable, firstValueFrom, isObservable, of } from 'rxjs';
import { roleGuard } from './role.guard';
import { AuthService } from './auth.service';

/** Exécute le guard dans un contexte d'injection et normalise le résultat en Promise. */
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

  // Canary de confinement (ex anti-loop de 21a). Depuis 37a l'admin a son aire /admin/*, donc il n'est
  // plus superuser : il est renvoyé vers /admin/dashboard depuis l'aire membre comme depuis l'aire
  // coach. Ces deux tests verrouillent le confinement — si quelqu'un le rétablit en superuser, ils
  // échouent bruyamment. La cible /admin/dashboard reste joignable (roleGuard('ADMIN') ci-dessus) :
  // pas de rebond.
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
