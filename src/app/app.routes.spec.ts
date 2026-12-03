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
 * Test sulle rotte vere (non sulla funzione roleGuard): un utente loggato che non è admin
 * non deve mai arrivare su /admin/*. Fallisce se qualcuno toglie il canActivate dal blocco /admin
 * o aggiunge una pagina admin fuori dal blocco.
 */
describe('app.routes — câblage du guard sur /admin/*', () => {
  it('repousse un membre connecté hors de /admin/dashboard vers sa home', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        // La pagina di arrivo (/dashboard) fa delle chiamate HTTP all'avvio: le ignoro, non servono a questo test.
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

    // roleGuard('ADMIN') rimanda il socio alla sua home: non entra in /admin.
    expect(TestBed.inject(Router).url).toBe('/dashboard');
  });
});

/** Sotto /admin si riusa il componente Messagerie con un basePath diverso: controllo che la rotta passi quello giusto. */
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
 * Il link "Cours disponibles" del socio portava a /catalogue, che è dentro il layout pubblico:
 * il socio usciva dalla sua area (sparivano la sidebar e compariva "Se connecter").
 * Ora lo stesso componente è montato anche in /cours-disponibles dentro UserLayout.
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
    // Il catalogo carica le séance all'avvio: ignoro la chiamata.
    TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/course/catalogue`).flush([]);
    harness.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/cours-disponibles');

    const dom = harness.fixture.nativeElement as HTMLElement;
    // La sidebar del socio c'è...
    expect(dom.querySelector('.sidebar')).not.toBeNull();
    expect(dom.textContent).toContain('Mes chiens');
    // ...e non si vede la navbar pubblica.
    expect(dom.textContent).not.toContain('Se connecter');
    expect(dom.textContent).not.toContain("S'inscrire");
    expect(dom.textContent).toContain('Cours disponibles');
  });

  /** /catalogue invece resta pubblico, senza login. */
  it('laisse /catalogue public, hors de toute aire privée', () => {
    const publicChildren = routes.find((r) => r.path === '' && !r.canActivate)?.children ?? [];
    expect(publicChildren.some((r) => r.path === 'catalogue')).toBe(true);
  });
});
