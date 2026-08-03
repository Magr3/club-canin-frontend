import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminChiensFiche } from './fiche';
import {
  AdminDogCourseHistoryItem,
  AdminDogDetail,
} from '../../../../core/dog.service';
import { environment } from '../../../../../environments/environment';

const api = environment.apiUrl;
const DOG_ID = 31;

const history = (
  overrides: Partial<AdminDogCourseHistoryItem> = {},
): AdminDogCourseHistoryItem => ({
  courseId: 12,
  date: '2026-03-15',
  courseTypeName: 'Sociabilisation chiot',
  coach: { firstName: 'Marie', lastName: 'Dupont' },
  courseStatus: 'COMPLETED',
  reservationStatus: 'CONFIRMED',
  ...overrides,
});

const detail = (overrides: Partial<AdminDogDetail> = {}): AdminDogDetail => ({
  id: DOG_ID,
  name: 'Nala',
  breed: { name: 'Border Collie' },
  sex: 'FEMALE',
  dateOfBirth: '2025-12-15',
  ageInMonths: 4,
  medicalNotes: 'Vaccination à jour',
  owner: {
    id: 5,
    firstName: 'Sophie',
    lastName: 'Laurent',
    email: 'sophie@club.fr',
    phoneNumber: '0612345678',
  },
  courseHistory: [],
  acquiredSkills: [],
  ...overrides,
});

describe('AdminChiensFiche', () => {
  let fixture: ComponentFixture<AdminChiensFiche>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminChiensFiche],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: String(DOG_ID) }) } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminChiensFiche);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flush(d: AdminDogDetail | { error: number }): void {
    const req = httpMock.expectOne(`${api}/dog/detail/${DOG_ID}`);
    if ('error' in d) {
      req.flush(null, { status: d.error, statusText: 'Error' });
    } else {
      req.flush(d);
    }
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('rend les Informations (Race, Sexe, Âge, Catégorie) SANS champ Puce', () => {
    fixture.detectChanges();
    flush(detail({ ageInMonths: 4 }));

    expect(text()).toContain('Border Collie');
    expect(text()).toContain('Femelle');
    expect(text()).toContain('Chiot');
    // Le champ « Puce » de la maquette 11b n'est pas modélisé : il ne doit jamais apparaître.
    expect(text()).not.toContain('Puce');
  });

  it('rend le propriétaire avec ses recapiti et un lien vers sa fiche (37c)', () => {
    fixture.detectChanges();
    flush(detail({ owner: { id: 42, firstName: 'Sophie', lastName: 'Laurent', email: 'sophie@club.fr', phoneNumber: '0612345678' } }));

    expect(text()).toContain('Sophie Laurent');
    expect(text()).toContain('sophie@club.fr');
    const link = (fixture.nativeElement as HTMLElement).querySelector('a.owner-link');
    expect(link?.getAttribute('href')).toBe('/admin/adherents/42');
  });

  it('rend les compétences acquises comme chip (ADR-0005, au lieu des commentaires)', () => {
    fixture.detectChanges();
    flush(
      detail({
        acquiredSkills: [
          { skillId: 1, name: 'Assis', acquisitionDate: '2026-03-15' },
          { skillId: 2, name: 'Rappel', acquisitionDate: '2026-03-22' },
        ],
      }),
    );

    const chips = (fixture.nativeElement as HTMLElement).querySelectorAll('.chip');
    expect(chips.length).toBe(2);
    expect(text()).toContain('Assis');
    expect(text()).toContain('Rappel');
  });

  it('distingue une disdetta (CANCELLED) d’une participation (CONFIRMED) sur la même séance COMPLETED', () => {
    fixture.detectChanges();
    flush(
      detail({
        courseHistory: [
          history({ courseId: 1, reservationStatus: 'CONFIRMED', courseStatus: 'COMPLETED' }),
          history({ courseId: 2, reservationStatus: 'CANCELLED', courseStatus: 'COMPLETED' }),
        ],
      }),
    );

    // Les deux séances ont le MÊME courseStatus (COMPLETED) : seule la réservation les distingue.
    expect(text()).toContain('Présent');
    expect(text()).toContain('Annulé');
    // La ligne annulée est atténuée (classe dédiée), pas rendue identique à la participation.
    const cancelledRows = (fixture.nativeElement as HTMLElement).querySelectorAll('tr.row-cancelled');
    expect(cancelledRows.length).toBe(1);
    const allRows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(allRows.length).toBe(2);
  });

  it('affiche « — » et un texte dédié quand il n’y a pas de note médicale', () => {
    fixture.detectChanges();
    flush(detail({ medicalNotes: null }));

    expect(text()).toContain('Aucune note médicale');
  });

  it('« Envoyer un message » ouvre la messagerie en composition vers le propriétaire (46)', () => {
    fixture.detectChanges();
    flush(
      detail({
        owner: {
          id: 42,
          firstName: 'Sophie',
          lastName: 'Laurent',
          email: 'sophie@club.fr',
          phoneNumber: '0612345678',
        },
      }),
    );

    // 46 : le lien porte le destinataire — `compose` = l'id du PROPRIÉTAIRE (le `recipientId` de
    // POST /messages), `name` = son étiquette. On lit les query params, pas l'href nu (encodage).
    const href =
      (fixture.nativeElement as HTMLElement)
        .querySelector('.topbar-btns a')
        ?.getAttribute('href') ?? '';
    const url = new URL(href, 'http://localhost');
    expect(url.pathname).toBe('/admin/messagerie');
    expect(url.searchParams.get('compose')).toBe('42');
    expect(url.searchParams.get('name')).toBe('Sophie Laurent');
  });

  it('ne cible que le propriétaire : aucun lien de composition vers les coachs de l’historique', () => {
    fixture.detectChanges();
    flush(
      detail({
        owner: {
          id: 42,
          firstName: 'Sophie',
          lastName: 'Laurent',
          email: 'sophie@club.fr',
          phoneNumber: '0612345678',
        },
        courseHistory: [history({ coach: { firstName: 'Marie', lastName: 'Dupont' } })],
      }),
    );

    const composeLinks = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('a[href*="compose="]'),
    );
    expect(composeLinks.length).toBe(1);
    expect(
      new URL(composeLinks[0].getAttribute('href') ?? '', 'http://localhost').searchParams.get(
        'name',
      ),
    ).toBe('Sophie Laurent');
  });

  it('ne propose ni Modifier ni Supprimer (lecture seule, RGPD delete = axe D6)', () => {
    fixture.detectChanges();
    flush(detail());

    expect(text()).not.toContain('Supprimer');
    expect(text()).not.toContain('Modifier');
  });

  it('un 404 affiche un message dédié', () => {
    fixture.detectChanges();
    flush({ error: 404 });

    expect(text()).toContain('Chien introuvable');
  });
});
