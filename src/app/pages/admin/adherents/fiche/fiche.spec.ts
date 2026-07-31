import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminAdherentsFiche } from './fiche';
import { AdminMemberDetail } from '../../../../core/member.service';
import { AdminDogItem } from '../../../../core/dog.service';
import { AdminReservationItem } from '../../../../core/reservation.service';
import { environment } from '../../../../../environments/environment';

const api = environment.apiUrl;
const MEMBER_ID = 5;

/** Date ISO à N jours d'aujourd'hui (positif = futur), pour tester la dérivation « Terminée / À venir ». */
function isoOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-CA');
}

const member = (overrides: Partial<AdminMemberDetail> = {}): AdminMemberDetail => ({
  id: MEMBER_ID,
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
  owner: { id: MEMBER_ID, firstName: 'Sophie', lastName: 'Laurent' },
  ...overrides,
});

const reservation = (overrides: Partial<AdminReservationItem> = {}): AdminReservationItem => ({
  owner: { id: MEMBER_ID, firstName: 'Sophie', lastName: 'Laurent' },
  dog: { id: 31, name: 'Nala', ageInMonths: 4 },
  course: {
    id: 12,
    courseType: { name: 'Sociabilisation chiot' },
    date: isoOffset(7),
    startTime: '13:30:00',
  },
  reservationStatus: 'CONFIRMED',
  ...overrides,
});

describe('AdminAdherentsFiche', () => {
  let fixture: ComponentFixture<AdminAdherentsFiche>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminAdherentsFiche],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: String(MEMBER_ID) }) } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminAdherentsFiche);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flush(
    m: AdminMemberDetail | { error: number },
    dogs: AdminDogItem[] = [],
    reservations: AdminReservationItem[] = [],
  ): void {
    const memberReq = httpMock.expectOne(`${api}/member/${MEMBER_ID}`);
    const dogReq = httpMock.expectOne(`${api}/dog/list`);
    const resReq = httpMock.expectOne(`${api}/reservation/list?memberId=${MEMBER_ID}`);
    dogReq.flush(dogs);
    resReq.flush(reservations);
    if ('error' in m) {
      memberReq.flush(null, { status: m.error, statusText: 'Error' });
    } else {
      memberReq.flush(m);
    }
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('rend les coordonnées de l’adhérent', () => {
    fixture.detectChanges();
    flush(member());

    expect(text()).toContain('Sophie');
    expect(text()).toContain('Laurent');
    expect(text()).toContain('sophie.laurent@email.com');
    expect(text()).toContain('Actif');
  });

  it('rend la section Chiens depuis /dog/list filtré par propriétaire', () => {
    fixture.detectChanges();
    flush(
      member(),
      [
        dog({ id: 31, name: 'Nala', owner: { id: MEMBER_ID, firstName: 'S', lastName: 'L' } }),
        // Chien d'un autre propriétaire : ne doit PAS apparaître.
        dog({ id: 99, name: 'Autre', owner: { id: 99, firstName: 'X', lastName: 'Y' } }),
      ],
    );

    expect(text()).toContain('Nala');
    expect(text()).not.toContain('Autre');
    const cards = (fixture.nativeElement as HTMLElement).querySelectorAll('.dog-card');
    expect(cards.length).toBe(1);
  });

  it('rend l’historique et dérive « Terminée » d’une date passée', () => {
    fixture.detectChanges();
    flush(
      member(),
      [],
      [
        reservation({ course: { id: 1, courseType: { name: 'École du chiot' }, date: isoOffset(-10), startTime: '13:30:00' } }),
        reservation({ course: { id: 2, courseType: { name: 'Sociabilisation' }, date: isoOffset(5), startTime: '11:15:00' } }),
        reservation({ reservationStatus: 'CANCELLED', course: { id: 3, courseType: { name: 'Agility' }, date: isoOffset(-2), startTime: '15:30:00' } }),
      ],
    );

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(3);
    expect(text()).toContain('Terminée');
    expect(text()).toContain('À venir');
    expect(text()).toContain('Annulée');
  });

  it('dérive les statistiques (chiens, cours suivis, à venir)', () => {
    fixture.detectChanges();
    flush(
      member(),
      [dog({ id: 31 }), dog({ id: 32 })],
      [
        reservation({ course: { id: 1, courseType: { name: 'A' }, date: isoOffset(-10), startTime: '13:30:00' } }),
        reservation({ course: { id: 2, courseType: { name: 'B' }, date: isoOffset(5), startTime: '11:15:00' } }),
      ],
    );

    const stats = (fixture.nativeElement as HTMLElement).querySelectorAll('.stat .num');
    expect(stats[0].textContent?.trim()).toBe('2'); // Chiens
    expect(stats[1].textContent?.trim()).toBe('1'); // Cours suivis (passé confirmé)
    expect(stats[2].textContent?.trim()).toBe('1'); // À venir
  });

  it('les boutons d’écriture lient vers 37d / 37k (aucune soumission)', () => {
    fixture.detectChanges();
    flush(member());

    const html = (fixture.nativeElement as HTMLElement);
    expect(html.querySelector('.btn-outline')?.getAttribute('href')).toBe('/admin/messagerie');
    expect(html.querySelector('.btn-primary')?.getAttribute('href')).toBe(`/admin/adherents/${MEMBER_ID}/modifier`);
    expect(html.querySelector('.btn-danger')?.getAttribute('href')).toBe(`/admin/adherents/${MEMBER_ID}/modifier`);
    // Lecture seule : aucun formulaire n'est rendu.
    expect(html.querySelector('form')).toBeNull();
  });

  it('un 404 sur le membre affiche un message dédié', () => {
    fixture.detectChanges();
    flush({ error: 404 });

    expect(text()).toContain('Adhérent introuvable');
  });
});
