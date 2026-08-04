import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { routes } from './app.routes';
import { AuthService } from './core/auth.service';
import { Messagerie } from './pages/user/messagerie/messagerie';
import { environment } from '../environments/environment';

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
          useValue: {
            isLoggedIn: () => true,
            ensureRole: () => of('USER'),
            ensureProfile: () => of(null),
            profile: () => null,
            logout: () => {},
          },
        },
      ],
    });

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/dashboard');

    // roleGuard('ADMIN') du bloc renvoie le membre vers homeForRole('USER') : il n'entre pas dans /admin.
    expect(TestBed.inject(Router).url).toBe('/dashboard');
  });
});

/**
 * Câblage de la réutilisation de la messagerie sous /admin (37k). Le composant `Messagerie` n'a pas de
 * variante admin : il est réutilisé tel quel, la base de ses navigations internes venant des `data` de
 * la route (`basePath`). Ce test vérifie que la route admin monte bien `Messagerie` avec la bonne base —
 * un `basePath` erroné (ou une réécriture du composant) casserait les liens sans qu'un test unitaire du
 * composant ne le voie, puisqu'il reçoit sa base par injection.
 */
describe('app.routes — messagerie admin réutilisée avec basePath (37k)', () => {
  function adminChildren() {
    return routes.find((r) => r.path === 'admin')?.children ?? [];
  }

  it('monte le composant Messagerie sur /admin/messagerie et /admin/messagerie/:id', () => {
    const list = adminChildren().find((r) => r.path === 'messagerie');
    const fil = adminChildren().find((r) => r.path === 'messagerie/:id');
    expect(list?.component).toBe(Messagerie);
    expect(fil?.component).toBe(Messagerie);
  });

  it("passe basePath '/admin/messagerie' aux deux routes (base des navigations internes)", () => {
    const list = adminChildren().find((r) => r.path === 'messagerie');
    const fil = adminChildren().find((r) => r.path === 'messagerie/:id');
    expect(list?.data?.['basePath']).toBe('/admin/messagerie');
    expect(fil?.data?.['basePath']).toBe('/admin/messagerie');
  });
});

/**
 * **Le défaut du ticket 51.** L'entrée « Cours disponibles » de la barre latérale pointait sur /catalogue,
 * qui est une **enfant de PublicLayout** : le membre connecté SORTAIT de son espace — barre latérale
 * disparue, nav publique à la place, avec « Se connecter / S'inscrire » alors qu'il est connecté. C'est le
 * premier pas du parcours « je veux réserver ».
 *
 * Le correctif est un **second point de montage** du même composant `Catalogue`, sous `UserLayout` (comme
 * `Messagerie` sous les trois aires). Le chemin doit différer : le bloc PublicLayout est déclaré avant et
 * capte `catalogue` — un doublon du même chemin serait du code mort (contrainte de backtracking annotée
 * dans app.routes.ts).
 *
 * Ce test **monte la vraie route** et regarde l'écran : c'est là que le défaut se voyait. Vérifier la table
 * des routes ne l'aurait pas couvert — le composant est le même dans les deux cas, seule la coquille change.
 */
describe('app.routes — le catalogue du membre reste dans sa coquille (51)', () => {
  it('monte Catalogue avec la barre latérale membre, sans les liens de la nav publique', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            isLoggedIn: () => true,
            ensureRole: () => of('USER'),
            ensureProfile: () => of({ firstName: 'Anna', lastName: 'Verdi' }),
            profile: () => ({ firstName: 'Anna', lastName: 'Verdi' }),
            logout: () => {},
          },
        },
      ],
    });

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/cours-disponibles');
    // Le catalogue charge ses séances à l'init : on absorbe l'appel, il n'est pas l'objet du test.
    TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/course/catalogue`).flush([]);
    harness.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/cours-disponibles');

    const dom = harness.fixture.nativeElement as HTMLElement;
    // La coquille membre est là…
    expect(dom.querySelector('.sidebar')).not.toBeNull();
    expect(dom.textContent).toContain('Mes chiens');
    // …et la page publique n'a pas repris la main.
    expect(dom.textContent).not.toContain('Se connecter');
    expect(dom.textContent).not.toContain("S'inscrire");
    // La page rendue est bien le catalogue.
    expect(dom.textContent).toContain('Cours disponibles');
  });

  /** L'autre moitié : /catalogue reste la page publique, accessible sans compte. */
  it('laisse /catalogue public, hors de toute aire privée', () => {
    const publicChildren = routes.find((r) => r.path === '' && !r.canActivate)?.children ?? [];
    expect(publicChildren.some((r) => r.path === 'catalogue')).toBe(true);
  });
});
