import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminDashboard } from './dashboard';
import { AdminStats } from '../../../core/admin-stats.service';
import { environment } from '../../../../environments/environment';
import { routes } from '../../../app.routes';
import { authGuard } from '../../../core/auth.guard';

const api = environment.apiUrl;

const stats = (overrides: Partial<AdminStats> = {}): AdminStats => ({
  adherentsActifs: 42,
  chiensInscrits: 58,
  seancesSemaine: 10,
  tauxRemplissage: 0.74,
  reservationsAVenir: 23,
  ...overrides,
});

describe('AdminDashboard', () => {
  let fixture: ComponentFixture<AdminDashboard>;
  let component: AdminDashboard;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDashboard],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminDashboard);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flush(s: AdminStats): void {
    httpMock.expectOne(`${api}/admin/stats`).flush(s);
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('rend les 5 KPI mockés avec leurs libellés de maquette', () => {
    fixture.detectChanges();
    flush(stats());

    const kpis = (fixture.nativeElement as HTMLElement).querySelectorAll('.kpi');
    expect(kpis.length).toBe(5);

    expect(text()).toContain('42');
    expect(text()).toContain('Adhérents actifs');
    expect(text()).toContain('58');
    expect(text()).toContain('Chiens inscrits');
    expect(text()).toContain('10');
    expect(text()).toContain('Séances / semaine');
    expect(text()).toContain('Taux de remplissage');
    expect(text()).toContain('23');
    expect(text()).toContain('Réservations à venir');
  });

  it('formate tauxRemplissage (fraction 0..1) en pourcentage entier, comme le contrat (« 74% »)', () => {
    fixture.detectChanges();
    flush(stats({ tauxRemplissage: 0.74 }));

    expect(text()).toContain('74%');
    // Jamais la fraction brute.
    expect(text()).not.toContain('0.74');
  });

  it('gère tauxRemplissage: 0 → « 0% » (dénominateur nul, jamais NaN)', () => {
    fixture.detectChanges();
    flush(stats({ tauxRemplissage: 0 }));

    expect(text()).toContain('0%');
    expect(text()).not.toContain('NaN');
  });

  it('les 4 actions rapides pointent vers les routes attendues', () => {
    fixture.detectChanges();
    flush(stats());

    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('a.quick-card'),
    ).map((a) => a.getAttribute('href'));

    expect(links).toEqual([
      '/admin/adherents/nouveau',
      '/admin/seances/nouvelle',
      '/admin/coachs',
      '/admin/reservations',
    ]);
  });

  it("n'invente aucun bloc sans backend (alertes, activité récente)", () => {
    fixture.detectChanges();
    flush(stats());

    // Reinterpretazione 37b : les blocs de la maquette sans donnée derrière sont omis.
    expect(text()).not.toContain('Alertes');
    expect(text()).not.toContain('Activité récente');
    expect(text()).not.toContain('en attente de validation');
    expect(text()).not.toContain('Prochaines séances');
    expect(text()).not.toContain('Équipe coachs');
  });

  it('affiche un état de chargement avant la réponse', () => {
    fixture.detectChanges();

    expect(text()).toContain('Chargement des indicateurs');
    expect(component.loading()).toBe(true);

    httpMock.expectOne(`${api}/admin/stats`).flush(stats());
    fixture.detectChanges();
    expect(component.loading()).toBe(false);
  });

  it('affiche un message d’erreur récupérable si le chargement échoue', () => {
    fixture.detectChanges();
    httpMock
      .expectOne(`${api}/admin/stats`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(text()).toContain('Impossible de charger les indicateurs');
  });
});

// Câblage de la route (assertion pure sur `routes`, sans TestBed ni composant) : la dashboard n’est
// atteignable que sous le shell /admin gardé — un membre/coach n’y accède pas. Le comportement du
// roleGuard('ADMIN') lui-même (redirection membre → /dashboard, coach → /coach/dashboard) est vérifié
// dans role.guard.spec (37a) ; ici on vérifie seulement que la page est bien derrière ces gardes.
describe('AdminDashboard — route protégée (37a)', () => {
  const admin = routes.find((r) => r.path === 'admin');

  it('la route /admin porte authGuard + roleGuard (deux gardes)', () => {
    expect(admin).toBeDefined();
    expect(admin?.canActivate).toContain(authGuard);
    // authGuard (« connecté ») + roleGuard('ADMIN') (« quel rôle »).
    expect(admin?.canActivate?.length).toBe(2);
  });

  it('la dashboard est bien une enfant de ce shell gardé', () => {
    expect(
      admin?.children?.some((c) => c.path === 'dashboard' && c.component === AdminDashboard),
    ).toBe(true);
  });
});
