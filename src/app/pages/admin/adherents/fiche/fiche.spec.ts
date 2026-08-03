import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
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
  let component: AdminAdherentsFiche;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminAdherentsFiche],
      providers: [
        // Rotta stub : la redirection post-suppression vers /admin/adherents doit se résoudre.
        provideRouter([{ path: 'admin/adherents', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: String(MEMBER_ID) }) } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminAdherentsFiche);
    component = fixture.componentInstance;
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

  it('« Modifier » ouvre le formulaire et « Envoyer un message » la messagerie en composition vers ce membre (37d/37k/37l)', () => {
    fixture.detectChanges();
    flush(member());

    const html = fixture.nativeElement as HTMLElement;
    // 37l : le lien porte le destinataire — `compose` = l'id du membre (le `recipientId` de
    // POST /messages), `name` = son étiquette.
    const href = html.querySelector('.btn-outline')?.getAttribute('href') ?? '';
    const url = new URL(href, 'http://localhost');
    expect(url.pathname).toBe('/admin/messagerie');
    expect(url.searchParams.get('compose')).toBe(String(MEMBER_ID));
    expect(url.searchParams.get('name')).toBe('Sophie Laurent');

    expect(html.querySelector('.btn-primary')?.getAttribute('href')).toBe(
      `/admin/adherents/${MEMBER_ID}/modifier`,
    );
  });

  it('un 404 sur le membre affiche un message dédié', () => {
    fixture.detectChanges();
    flush({ error: 404 });

    expect(text()).toContain('Adhérent introuvable');
  });

  // ── Actions de gestion (suspension / ban / réactivation / suppression) ──

  it('un adhérent ACTIF propose Suspendre et Bannir, pas Réactiver', () => {
    fixture.detectChanges();
    flush(member({ memberStatus: 'ACTIVE' }));

    expect(component.canSuspend()).toBe(true);
    expect(component.canBan()).toBe(true);
    expect(component.canReactivate()).toBe(false);
    expect(text()).toContain('Suspendre');
    expect(text()).toContain('Bannir');
  });

  it('un adhérent BANNI propose Réactiver, ni Suspendre ni Bannir', () => {
    fixture.detectChanges();
    flush(member({ memberStatus: 'BANNED' }));

    expect(component.canSuspend()).toBe(false);
    expect(component.canBan()).toBe(false);
    expect(component.canReactivate()).toBe(true);
  });

  it('la pré-confirmation de suspension montre une estimation ; le PUT affiche le consuntivo réel', () => {
    fixture.detectChanges();
    // 2 réservations CONFIRMED à venir en page → estimation = 2.
    flush(member({ memberStatus: 'ACTIVE' }), [], [
      reservation({ course: { id: 1, courseType: { name: 'A' }, date: isoOffset(5), startTime: '10:00:00' } }),
      reservation({ course: { id: 2, courseType: { name: 'B' }, date: isoOffset(9), startTime: '11:00:00' } }),
    ]);

    component.openAction('suspend');
    fixture.detectChanges();
    expect(text()).toContain('estimation');
    expect(text()).toContain('lecture seule');
    expect(text()).toContain('2');

    component.confirmAction();
    // Le serveur renvoie le consuntivo RÉEL (3, distinct de l'estimation 2 : quelqu'un a réservé entre-temps).
    const req = httpMock.expectOne(`${api}/member/${MEMBER_ID}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toMatchObject({ id: MEMBER_ID, memberStatus: 'SUSPENDED' });
    req.flush({ id: MEMBER_ID, memberStatus: 'SUSPENDED', cancelledReservations: 3 });
    fixture.detectChanges();

    expect(text()).toContain('Adhérent suspendu');
    expect(text()).toContain('3 réservations à venir annulées');
    // Le badge est passé à Suspendu.
    expect(component.member()?.memberStatus).toBe('SUSPENDED');
  });

  it('le ban explique la conséquence (plus de connexion) et fait un PUT BANNED', () => {
    fixture.detectChanges();
    flush(member({ memberStatus: 'ACTIVE' }));

    component.openAction('ban');
    fixture.detectChanges();
    expect(text()).toContain('plus se connecter');

    component.confirmAction();
    const req = httpMock.expectOne(`${api}/member/${MEMBER_ID}`);
    expect(req.request.body).toMatchObject({ memberStatus: 'BANNED' });
    req.flush({ id: MEMBER_ID, memberStatus: 'BANNED', cancelledReservations: 0 });
    fixture.detectChanges();

    expect(text()).toContain('Adhérent banni');
  });

  it('la réactivation ne promet aucun rétablissement et renvoie 0', () => {
    fixture.detectChanges();
    flush(member({ memberStatus: 'SUSPENDED' }));

    component.openAction('reactivate');
    fixture.detectChanges();
    expect(text()).toContain('ne seront pas rétablies');

    component.confirmAction();
    const req = httpMock.expectOne(`${api}/member/${MEMBER_ID}`);
    expect(req.request.body).toMatchObject({ memberStatus: 'ACTIVE' });
    req.flush({ id: MEMBER_ID, memberStatus: 'ACTIVE', cancelledReservations: 0 });
    fixture.detectChanges();

    expect(text()).toContain('Adhérent réactivé');
    expect(component.member()?.memberStatus).toBe('ACTIVE');
  });

  it('la suppression réussie (204) redirige vers la liste', () => {
    fixture.detectChanges();
    flush(member());
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');

    component.openAction('delete');
    component.confirmAction();
    const req = httpMock.expectOne(`${api}/member/${MEMBER_ID}`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(navigate).toHaveBeenCalledWith('/admin/adherents');
  });

  it('la suppression refusée (409 FK) affiche un message et suggère le ban', () => {
    fixture.detectChanges();
    flush(member());

    component.openAction('delete');
    component.confirmAction();
    httpMock
      .expectOne(`${api}/member/${MEMBER_ID}`)
      .flush(null, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(text()).toContain('Suppression impossible');
    expect(text()).toContain('Bannissez-le');
    expect(component.submitting()).toBe(false);
  });

  /**
   * Un statut est une CATÉGORIE, pas une cause. Le `DataIntegrityExceptionHandler` choisit le texte du
   * 409 parmi 14 contraintes ; la fiche en devinait une seule et affichait « a des chiens ou des
   * réservations » même quand le blocage venait de `fk_message_sender` ou `fk_thread_user_*`. Un
   * adhérent SANS chien qui a écrit un message lisait une explication fausse.
   */
  it('le 409 affiche la cause NOMMÉE PAR LE SERVEUR, pas une cause devinée', () => {
    fixture.detectChanges();
    flush(member());

    component.openAction('delete');
    component.confirmAction();
    httpMock.expectOne(`${api}/member/${MEMBER_ID}`).flush(
      { message: `Suppression impossible : le membre #${MEMBER_ID} est référencé par des messages.` },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(text()).toContain('des messages');
    expect(text()).not.toContain('des chiens');
    // Le conseil local survit : il porte sur l'ACTION (supprimer → bannir), pas sur la cause.
    expect(text()).toContain('Bannissez-le');
  });
});
