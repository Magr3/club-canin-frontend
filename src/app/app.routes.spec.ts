import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { routes } from './app.routes';
import { AuthService } from './core/auth.service';

/**
 * Test d'intégration du CÂBLAGE (pas de la fonction). Les tests unitaires de roleGuard prouvent que la
 * fonction repousse un non-admin ; ils restent verts même si quelqu'un retire le `canActivate` du bloc
 * /admin/* ou monte une future page 37b–37k comme route top-level au lieu d'enfant du bloc — et alors
 * /admin/* serait ouverte. Ce test monte le tableau `routes` RÉEL et vérifie qu'un non-admin déjà
 * connecté (il passe donc authGuard : seul roleGuard peut le repousser) n'atteint jamais /admin/*.
 * Même esprit que le canary backend WRITE_ONLY (08a) : on ne teste pas que le garde marche, on teste
 * qu'il est bien accroché. Un garde correct mais non câblé est invisible aux tests unitaires du garde.
 */
describe('app.routes — câblage du guard sur /admin/*', () => {
  it('repousse un membre connecté hors de /admin/dashboard vers sa home', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        // La cible du redirect (/dashboard) monte un composant qui appelle des endpoints à l'init :
        // on absorbe ces requêtes sans les vérifier, elles ne concernent pas ce test.
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { isLoggedIn: () => true, ensureRole: () => of('USER'), logout: () => {} },
        },
      ],
    });

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/dashboard');

    // roleGuard('ADMIN') du bloc renvoie le membre vers homeForRole('USER') : il n'entre pas dans /admin.
    expect(TestBed.inject(Router).url).toBe('/dashboard');
  });
});
