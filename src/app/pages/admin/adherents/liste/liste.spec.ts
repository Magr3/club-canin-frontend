import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminAdherentsListe } from './liste';
import { AdminMemberItem } from '../../../../core/member.service';
import { AdminDogItem } from '../../../../core/dog.service';
import { environment } from '../../../../../environments/environment';

const api = environment.apiUrl;

const member = (overrides: Partial<AdminMemberItem> = {}): AdminMemberItem => ({
  id: 5,
  firstName: 'Sophie',
  lastName: 'Laurent',
  email: 'sophie.laurent@email.com',
  phoneNumber: '0612345678',
  registrationDate: '2026-01-15',
  memberStatus: 'ACTIVE',
  ...overrides,
});

const dog = (overrides: Partial<AdminDogItem> = {}): AdminDogItem => ({
  id: 31,
  name: 'Nala',
  breed: { name: 'Border Collie' },
  sex: 'FEMALE',
  ageInMonths: 4,
  medicalNotes: null,
  owner: { id: 5, firstName: 'Sophie', lastName: 'Laurent' },
  ...overrides,
});

describe('AdminAdherentsListe', () => {
  let fixture: ComponentFixture<AdminAdherentsListe>;
  let component: AdminAdherentsListe;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminAdherentsListe],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminAdherentsListe);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flush(members: AdminMemberItem[], dogs: AdminDogItem[] = []): void {
    httpMock.expectOne(`${api}/member/list`).flush(members);
    httpMock.expectOne(`${api}/dog/list`).flush(dogs);
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('rend les N adhérents mockés avec nom, email et téléphone', () => {
    fixture.detectChanges();
    flush([
      member({ id: 1, firstName: 'Sophie', lastName: 'Laurent' }),
      member({ id: 2, firstName: 'Thomas', lastName: 'Martin', email: 'thomas.m@email.com' }),
    ]);

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(text()).toContain('Sophie Laurent');
    expect(text()).toContain('thomas.m@email.com');
  });

  it('dérive le nombre de chiens par propriétaire depuis GET /dog/list', () => {
    fixture.detectChanges();
    flush(
      [member({ id: 5 }), member({ id: 7, firstName: 'Marc', lastName: 'Leroy' })],
      [
        dog({ id: 31, owner: { id: 5, firstName: 'Sophie', lastName: 'Laurent' } }),
        dog({ id: 32, owner: { id: 5, firstName: 'Sophie', lastName: 'Laurent' } }),
        dog({ id: 33, owner: { id: 7, firstName: 'Marc', lastName: 'Leroy' } }),
      ],
    );

    expect(text()).toContain('2 chiens');
    expect(text()).toContain('1 chien');
  });

  it('mappe les statuts sur l’enum réel : Actif / Suspendu / Banni, jamais « En attente »', () => {
    fixture.detectChanges();
    flush([
      member({ id: 1, memberStatus: 'ACTIVE' }),
      member({ id: 2, memberStatus: 'SUSPENDED' }),
      member({ id: 3, memberStatus: 'BANNED' }),
    ]);

    expect(text()).toContain('Actif');
    expect(text()).toContain('Suspendu');
    expect(text()).toContain('Banni');
    expect(text()).not.toContain('En attente');
  });

  it('filtre par statut réel (Suspendus)', () => {
    fixture.detectChanges();
    flush([
      member({ id: 1, memberStatus: 'ACTIVE' }),
      member({ id: 2, memberStatus: 'SUSPENDED', firstName: 'Lucie', lastName: 'Renard' }),
    ]);

    component.setFilter('SUSPENDED');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(text()).toContain('Lucie Renard');
  });

  it('la recherche filtre sur le nom et l’email', () => {
    fixture.detectChanges();
    flush([
      member({ id: 1, firstName: 'Sophie', lastName: 'Laurent' }),
      member({ id: 2, firstName: 'Thomas', lastName: 'Martin', email: 'thomas.m@email.com' }),
    ]);

    component.onSearch('thomas');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(text()).toContain('Thomas Martin');
  });

  it('affiche l’empty-state quand aucun adhérent ne correspond', () => {
    fixture.detectChanges();
    flush([member({ id: 1, memberStatus: 'ACTIVE' })]);

    component.setFilter('BANNED');
    fixture.detectChanges();

    expect(text()).toContain('Aucun adhérent ne correspond');
  });

  it('« Voir » pointe vers la fiche de l’adhérent', () => {
    fixture.detectChanges();
    flush([member({ id: 42 })]);

    const link = (fixture.nativeElement as HTMLElement).querySelector('a.action-btn');
    expect(link?.getAttribute('href')).toBe('/admin/adherents/42');
  });

  it('« Modifier » ouvre le formulaire ; la liste ne propose ni suspension ni suppression (37d)', () => {
    fixture.detectChanges();
    flush([member({ id: 42 })]);

    const links = (fixture.nativeElement as HTMLElement).querySelectorAll('a.action-btn');
    // Deux actions seulement : Voir → fiche, Modifier → formulaire. Pas de « Supprimer » : sanction et
    // suppression (conséquences) se décident depuis la fiche.
    expect(links.length).toBe(2);
    expect(links[1].getAttribute('href')).toBe('/admin/adherents/42/modifier');
    expect(text()).not.toContain('Supprimer');
  });

  it('affiche un message d’erreur si le chargement échoue', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/dog/list`).flush([]);
    httpMock
      .expectOne(`${api}/member/list`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(text()).toContain('Impossible de charger les adhérents');
  });
});
