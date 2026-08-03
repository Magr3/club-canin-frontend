import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminCoachsFiche } from './fiche';
import { AdminCoachDetail } from '../../../../core/coach.service';
import { AdminCourseItem } from '../../../../core/course.service';
import { environment } from '../../../../../environments/environment';

const api = environment.apiUrl;
const COACH_ID = 5;

/** Date ISO à N jours d'aujourd'hui (positif = futur), pour distinguer séance à venir / passée. */
function isoOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-CA');
}

const coach = (overrides: Partial<AdminCoachDetail> = {}): AdminCoachDetail => ({
  id: COACH_ID,
  firstName: 'Marie',
  lastName: 'Dupont',
  email: 'marie.dupont@email.com',
  phoneNumber: '0698765432',
  registrationDate: '2024-09-10',
  status: 'ACTIVE',
  ...overrides,
});

const course = (overrides: Partial<AdminCourseItem> = {}): AdminCourseItem => ({
  id: 12,
  courseType: { id: 1, name: 'Sociabilisation chiot' },
  date: isoOffset(-5),
  startTime: '13:30:00',
  endTime: '14:30:00',
  coach: { id: COACH_ID, firstName: 'Marie', lastName: 'Dupont' },
  confirmedCount: 6,
  maxParticipants: 10,
  courseStatus: 'OPEN',
  ...overrides,
});

describe('AdminCoachsFiche', () => {
  let fixture: ComponentFixture<AdminCoachsFiche>;
  let component: AdminCoachsFiche;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminCoachsFiche],
      providers: [
        provideRouter([{ path: 'admin/coachs', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: String(COACH_ID) }) } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminCoachsFiche);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flush(c: AdminCoachDetail | { error: number }, planning: AdminCourseItem[] = []): void {
    const coachReq = httpMock.expectOne(`${api}/coach/${COACH_ID}`);
    const planningReq = httpMock.expectOne(`${api}/course/list?coachId=${COACH_ID}`);
    planningReq.flush(planning);
    if ('error' in c) {
      coachReq.flush(null, { status: c.error, statusText: 'Error' });
    } else {
      coachReq.flush(c);
    }
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('rend les coordonnées du coach', () => {
    fixture.detectChanges();
    flush(coach());

    expect(text()).toContain('Marie');
    expect(text()).toContain('Dupont');
    expect(text()).toContain('marie.dupont@email.com');
    expect(text()).toContain('0698765432');
    expect(text()).toContain('Actif');
  });

  it('rend le planning depuis GET /course/list?coachId', () => {
    fixture.detectChanges();
    flush(coach(), [
      course({ id: 1, courseType: { id: 1, name: 'Sociabilisation chiot' }, confirmedCount: 6, maxParticipants: 10 }),
      course({ id: 2, courseType: { id: 2, name: 'Éducation débutant' }, confirmedCount: 7, maxParticipants: 8 }),
    ]);

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(text()).toContain('Sociabilisation chiot');
    expect(text()).toContain('6/10');
    expect(text()).toContain('7/8');
  });

  it('n’invente aucune section spécialités, statistiques ni commentaires (37e)', () => {
    fixture.detectChanges();
    flush(coach(), [course()]);

    expect(text()).not.toContain('Spécialités');
    expect(text()).not.toContain('séances animées');
    expect(text()).not.toContain('chiens suivis');
    expect(text()).not.toContain('Commentaires');
    expect(text()).not.toContain('Derniers commentaires');
  });

  it('un coach ACTIF sans séance à venir propose « Retirer » (activé), pas « Réactiver »', () => {
    fixture.detectChanges();
    // Uniquement des séances passées → aucune à réassigner.
    flush(coach({ status: 'ACTIVE' }), [course({ id: 1, date: isoOffset(-3) })]);

    expect(component.canDeactivate()).toBe(true);
    expect(component.canReactivate()).toBe(false);
    expect(component.hasUpcoming()).toBe(false);

    const retirer = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.trim() === 'Retirer') as HTMLButtonElement | undefined;
    expect(retirer).toBeTruthy();
    expect(retirer!.disabled).toBe(false);
  });

  it('anticipe le 409 : avec une séance à venir, « Retirer » est désactivé et un bandeau l’explique', () => {
    fixture.detectChanges();
    flush(coach({ status: 'ACTIVE' }), [
      course({ id: 1, date: isoOffset(-3) }),
      course({ id: 2, date: isoOffset(4), courseStatus: 'OPEN' }),
    ]);

    expect(component.hasUpcoming()).toBe(true);
    expect(component.upcomingSeances().length).toBe(1);
    expect(text()).toContain('séance à venir');

    const retirer = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.trim() === 'Retirer') as HTMLButtonElement | undefined;
    expect(retirer!.disabled).toBe(true);

    // Même bloqué au niveau du composant : openAction ne doit pas ouvrir le dialog.
    component.openAction('deactivate');
    expect(component.actionTarget()).toBeNull();
  });

  it('une séance à venir mais ANNULÉE ne bloque pas la désactivation', () => {
    fixture.detectChanges();
    flush(coach({ status: 'ACTIVE' }), [course({ id: 2, date: isoOffset(4), courseStatus: 'CANCELLED' })]);

    expect(component.hasUpcoming()).toBe(false);
  });

  it('un coach INACTIF propose « Réactiver », pas « Retirer »', () => {
    fixture.detectChanges();
    flush(coach({ status: 'INACTIVE' }));

    expect(component.canReactivate()).toBe(true);
    expect(component.canDeactivate()).toBe(false);
    expect(text()).toContain('Réactiver');
  });

  it('la désactivation (PUT 204) passe le badge à Inactif sans quitter la fiche', () => {
    fixture.detectChanges();
    flush(coach({ status: 'ACTIVE' }), [course({ id: 1, date: isoOffset(-3) })]);

    component.openAction('deactivate');
    component.confirmAction();

    const req = httpMock.expectOne(`${api}/coach/${COACH_ID}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      id: COACH_ID,
      firstName: 'Marie',
      lastName: 'Dupont',
      phoneNumber: '0698765432',
      status: 'INACTIVE',
    });
    req.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(text()).toContain('Coach désactivé');
    expect(component.coach()?.status).toBe('INACTIVE');
  });

  it('un 409 à la désactivation (garde-fou : planning changé) affiche le message « séances à venir »', () => {
    fixture.detectChanges();
    flush(coach({ status: 'ACTIVE' }), [course({ id: 1, date: isoOffset(-3) })]);

    component.openAction('deactivate');
    component.confirmAction();
    httpMock
      .expectOne(`${api}/coach/${COACH_ID}`)
      .flush(null, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(text()).toContain('séances à venir');
    expect(text()).toContain('Réassignez');
    expect(component.submitting()).toBe(false);
  });

  it('la réactivation (PUT 204) repasse le badge à Actif', () => {
    fixture.detectChanges();
    flush(coach({ status: 'INACTIVE' }));

    component.openAction('reactivate');
    component.confirmAction();
    const req = httpMock.expectOne(`${api}/coach/${COACH_ID}`);
    expect(req.request.body).toMatchObject({ status: 'ACTIVE' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(text()).toContain('Coach réactivé');
    expect(component.coach()?.status).toBe('ACTIVE');
  });

  it('la suppression réussie (204) redirige vers la liste', () => {
    fixture.detectChanges();
    flush(coach());
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');

    component.openAction('delete');
    component.confirmAction();
    const req = httpMock.expectOne(`${api}/coach/${COACH_ID}`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(navigate).toHaveBeenCalledWith('/admin/coachs');
  });

  it('la suppression refusée (409 FK) affiche un message et suggère la désactivation', () => {
    fixture.detectChanges();
    flush(coach());

    component.openAction('delete');
    component.confirmAction();
    httpMock
      .expectOne(`${api}/coach/${COACH_ID}`)
      .flush(null, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(text()).toContain('Suppression impossible');
    expect(text()).toContain('Désactivez-le');
    expect(component.submitting()).toBe(false);
  });

  /**
   * Même famille que la fiche adhérent : le 409 de suppression n'est pas toujours une séance. Une
   * validation de compétence signée par ce coach (`fk_acquired_skill_coach`) bloque aussi la
   * suppression, et le texte figé — « ce coach a animé au moins une séance » — accusait la mauvaise
   * cause. Le serveur nomme la contrainte : on l'affiche.
   */
  it('le 409 de suppression affiche la cause NOMMÉE PAR LE SERVEUR, pas la séance devinée', () => {
    fixture.detectChanges();
    flush(coach());

    component.openAction('delete');
    component.confirmAction();
    httpMock.expectOne(`${api}/coach/${COACH_ID}`).flush(
      {
        message: `Suppression impossible : le coach #${COACH_ID} est référencé par des compétences acquises.`,
      },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(text()).toContain('des compétences acquises');
    expect(text()).not.toContain('animé au moins une séance');
    // Le conseil local porte sur l'ACTION (supprimer → désactiver) : il reste vrai quelle que soit la FK.
    expect(text()).toContain('Désactivez-le');
  });

  /**
   * La désactivation n'a aujourd'hui qu'une cause documentée, donc le texte figé était encore vrai —
   * mais c'est le même schéma : une règle de plus sous ce 409 et il devient faux. Le serveur envoie
   * déjà son {message} (CoachLifecycleExceptionHandler) ; la fiche le lit.
   */
  it('le 409 de désactivation affiche le message du serveur quand il en envoie un', () => {
    fixture.detectChanges();
    flush(coach({ status: 'ACTIVE' }), [course({ id: 1, date: isoOffset(-3) })]);

    component.openAction('deactivate');
    component.confirmAction();
    httpMock.expectOne(`${api}/coach/${COACH_ID}`).flush(
      { message: `Désactivation impossible : le coach #${COACH_ID} a des séances à venir.` },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(text()).toContain(`le coach #${COACH_ID} a des séances à venir`);
  });

  it('un 404 sur le coach affiche un message dédié', () => {
    fixture.detectChanges();
    flush({ error: 404 });

    expect(text()).toContain('Coach introuvable');
  });

  it('« Envoyer un message » ouvre la messagerie en composition vers ce coach, « Modifier » le formulaire', () => {
    fixture.detectChanges();
    flush(coach());

    const html = fixture.nativeElement as HTMLElement;
    // 37l : le lien porte le destinataire — `compose` = l'id du coach (le `recipientId` de
    // POST /messages), `name` = son étiquette.
    const href = html.querySelector('.btn-outline')?.getAttribute('href') ?? '';
    const url = new URL(href, 'http://localhost');
    expect(url.pathname).toBe('/admin/messagerie');
    expect(url.searchParams.get('compose')).toBe(String(COACH_ID));
    expect(url.searchParams.get('name')).toBe('Marie Dupont');

    const modifier = Array.from(html.querySelectorAll('a')).find(
      (a) => a.textContent?.trim() === 'Modifier',
    );
    expect(modifier?.getAttribute('href')).toBe(`/admin/coachs/${COACH_ID}/modifier`);
  });
});
