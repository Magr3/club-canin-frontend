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

  // Canary anti-loop : l'admin n'a pas d'aire FE dédiée, il doit passer les DEUX guards. Si un jour
  // quelqu'un retire la clause ADMIN du roleGuard, homeForRole(ADMIN) rentre dans l'aire membre qui le
  // rejette à nouveau → redirect infini. Ces deux tests le font échouer bruyamment plutôt qu'en prod.
  it('laisse passer un admin sur l’aire membre (roleGuard USER)', async () => {
    setup({ isLoggedIn: () => true, ensureRole: () => of('ADMIN') } as never);
    expect(await run(roleGuard('USER'), '/dashboard')).toBe(true);
  });

  it('laisse passer un admin sur l’aire coach (roleGuard COACH)', async () => {
    setup({ isLoggedIn: () => true, ensureRole: () => of('ADMIN') } as never);
    expect(await run(roleGuard('COACH'), '/coach/dashboard')).toBe(true);
  });

  it('renvoie un anonyme vers /connexion en gardant le returnUrl', async () => {
    const router = setup({ isLoggedIn: () => false, ensureRole: () => of(null) } as never);
    const result = await run(roleGuard('COACH'), '/coach/dashboard');
    expect(router.serializeUrl(result as UrlTree)).toBe(
      '/connexion?returnUrl=%2Fcoach%2Fdashboard',
    );
  });
});
