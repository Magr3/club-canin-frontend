import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminCoachsListe } from './liste';
import { AdminCoachItem } from '../../../../core/coach.service';
import { environment } from '../../../../../environments/environment';

const api = environment.apiUrl;

const coach = (overrides: Partial<AdminCoachItem> = {}): AdminCoachItem => ({
  id: 5,
  firstName: 'Marie',
  lastName: 'Dupont',
  email: 'marie.dupont@email.com',
  phoneNumber: '0698765432',
  status: 'ACTIVE',
  ...overrides,
});

describe('AdminCoachsListe', () => {
  let fixture: ComponentFixture<AdminCoachsListe>;
  let component: AdminCoachsListe;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminCoachsListe],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminCoachsListe);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flush(coaches: AdminCoachItem[]): void {
    httpMock.expectOne(`${api}/coach/list`).flush(coaches);
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('rend les N coachs mockés avec nom, email et téléphone', () => {
    fixture.detectChanges();
    flush([
      coach({ id: 1, firstName: 'Marie', lastName: 'Dupont' }),
      coach({ id: 2, firstName: 'Lucas', lastName: 'Petit', email: 'lucas.petit@email.com' }),
    ]);

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(text()).toContain('Marie Dupont');
    expect(text()).toContain('lucas.petit@email.com');
  });

  it('mappe les statuts sur l’enum réel : Actif / Inactif', () => {
    fixture.detectChanges();
    flush([coach({ id: 1, status: 'ACTIVE' }), coach({ id: 2, status: 'INACTIVE' })]);

    expect(text()).toContain('Actif');
    expect(text()).toContain('Inactif');
  });

  it('n’invente aucune section spécialités ni statistiques (pas de modèle derrière)', () => {
    fixture.detectChanges();
    flush([coach()]);

    // Reinterpretazione 37e : ni «Spécialités», ni «Séances animées», ni «Commentaires».
    expect(text()).not.toContain('Spécialités');
    expect(text()).not.toContain('Séances animées');
    expect(text()).not.toContain('Commentaires');
    expect(text()).not.toContain('chiens suivis');
  });

  it('filtre par statut réel (Inactifs)', () => {
    fixture.detectChanges();
    flush([
      coach({ id: 1, status: 'ACTIVE' }),
      coach({ id: 2, status: 'INACTIVE', firstName: 'Paul', lastName: 'Renaud' }),
    ]);

    component.setFilter('INACTIVE');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(text()).toContain('Paul Renaud');
  });

  it('la recherche filtre sur le nom et l’email', () => {
    fixture.detectChanges();
    flush([
      coach({ id: 1, firstName: 'Marie', lastName: 'Dupont' }),
      coach({ id: 2, firstName: 'Lucas', lastName: 'Petit', email: 'lucas.petit@email.com' }),
    ]);

    component.onSearch('lucas');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(text()).toContain('Lucas Petit');
  });

  it('affiche l’empty-state quand aucun coach ne correspond', () => {
    fixture.detectChanges();
    flush([coach({ id: 1, status: 'ACTIVE' })]);

    component.setFilter('INACTIVE');
    fixture.detectChanges();

    expect(text()).toContain('Aucun coach ne correspond');
  });

  it('« Voir » pointe vers la fiche du coach', () => {
    fixture.detectChanges();
    flush([coach({ id: 42 })]);

    const link = (fixture.nativeElement as HTMLElement).querySelector('a.action-btn');
    expect(link?.getAttribute('href')).toBe('/admin/coachs/42');
  });

  it('« Modifier » ouvre le formulaire ; la liste ne propose ni Retirer ni suppression (issue dépend du planning)', () => {
    fixture.detectChanges();
    flush([coach({ id: 42 })]);

    const links = (fixture.nativeElement as HTMLElement).querySelectorAll('a.action-btn');
    // Deux actions seulement : Voir → fiche, Modifier → formulaire. Pas de « Retirer » ni « Supprimer » : la
    // désactivation (409 si séances à venir) et la suppression (409 FK) se décident depuis la fiche.
    expect(links.length).toBe(2);
    expect(links[1].getAttribute('href')).toBe('/admin/coachs/42/modifier');
    expect(text()).not.toContain('Retirer');
    expect(text()).not.toContain('Supprimer');
  });

  it('affiche un message d’erreur si le chargement échoue', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/coach/list`).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(text()).toContain('Impossible de charger les coachs');
  });
});
