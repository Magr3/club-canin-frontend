import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CoachDashboard } from './dashboard';
import { CoachCourse } from '../../../core/course.service';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/**
 * Date ISO à `days` jours d'aujourd'hui. Les dates des fixtures étaient écrites en dur : le composant
 * filtre `date >= aujourd'hui` pour ne pas présenter une séance passée comme « prochaine », si bien que
 * les fixtures devenaient du passé au fil du calendrier et le test tombait tout seul, un matin, sans
 * qu'une ligne de code ait bougé. Même principe que le jeu d'essai, relatif à CURRENT_DATE.
 */
function isoInDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Une séance du planning, conforme au Contrat API 21a / 18 (projection CoachCourseItem). */
const course = (overrides: Partial<CoachCourse> = {}): CoachCourse => ({
  id: 12,
  date: isoInDays(1),
  startTime: '09:00:00',
  endTime: '10:00:00',
  courseStatus: 'OPEN',
  courseType: { id: 2, name: 'École du chiot' },
  confirmedCount: 5,
  maxParticipants: 8,
  ...overrides,
});

describe('CoachDashboard', () => {
  let fixture: ComponentFixture<CoachDashboard>;
  let component: CoachDashboard;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CoachDashboard],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(CoachDashboard);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flush(list: CoachCourse[]): void {
    httpMock.expectOne(`${api}/course/mine`).flush(list);
    fixture.detectChanges();
  }

  it('interroge GET /course/mine à l’init', () => {
    fixture.detectChanges();
    flush([]);
    expect(component).toBeTruthy();
  });

  it('rend les séances renvoyées par /course/mine', () => {
    fixture.detectChanges();
    flush([course(), course({ id: 13, courseType: { id: 3, name: 'Éducation débutant' } })]);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('École du chiot');
    expect(text).toContain('Éducation débutant');
    expect(text).toContain('5/8');
  });

  /**
   * Le défaut : `courseStatus` arrivait dans CoachCourseItem mais aucun template ne le rendait — une
   * séance ANNULÉE se présentait comme une séance normale « 0/4 inscrits », indiscernable d'une séance
   * simplement vide. Le badge ne sort que pour les séances non-OPEN : l'état normal n'est pas du bruit.
   */
  it('une séance ANNULÉE porte un badge « Annulé » dans la liste', () => {
    fixture.detectChanges();
    flush([course({ courseStatus: 'CANCELLED', confirmedCount: 0, maxParticipants: 4 })]);

    const badges = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.badge'),
    ).map((b) => b.textContent?.trim());
    expect(badges).toContain('Annulé');
  });

  /**
   * Ticket 50 : « Cette semaine » ne compte pas les séances annulées — elles n'ont pas lieu, donc elles
   * ne sont pas prévues, ne portent pas d'inscrits et n'occupent aucune place au dénominateur.
   *
   * Le défaut venait du 49/A2, qui a **déplacé** la séance annulée du jeu d'essai dans la semaine
   * courante pour montrer le badge « Annulée » dans le planning : le correctif qui devait *remplir* le
   * bloc l'a rempli avec une séance qui n'existe plus. Sur le jeu d'essai le coach lisait
   * « 2 séances / 8 % » au lieu de « 1 séance / 13 % » — le taux dilué par 4 places fantômes.
   *
   * Les deux fixtures sont datées d'**aujourd'hui** et non de `isoInDays(1)` : demain peut tomber la
   * semaine suivante (un dimanche), et le test dépendrait du jour où il tourne — l'écueil du 49/43.
   */
  it('« Cette semaine » ne compte ni les séances annulées ni leurs places', () => {
    fixture.detectChanges();
    flush([
      course({ id: 1, date: isoInDays(0), courseStatus: 'OPEN', confirmedCount: 5, maxParticipants: 8 }),
      course({ id: 2, date: isoInDays(0), courseStatus: 'CANCELLED', confirmedCount: 0, maxParticipants: 4 }),
    ]);

    expect(component.weekCount()).toBe(1);
    expect(component.weekInscrits()).toBe(5);
    // 5/8 = 63 %, et non 5/12 = 42 % : les 4 places de la séance annulée ne comptent pas.
    expect(component.weekRemplissage()).toBe(63);
  });

  /** La séance annulée disparaît des COMPTEURS, pas de la liste : son badge reste (49/A11). */
  it('la séance annulée reste visible dans la liste avec son badge', () => {
    fixture.detectChanges();
    flush([
      course({ id: 1, date: isoInDays(0), courseStatus: 'OPEN' }),
      course({ id: 2, date: isoInDays(0), courseStatus: 'CANCELLED' }),
    ]);

    const badges = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.badge'),
    ).map((b) => b.textContent?.trim());
    expect(badges).toContain('Annulé');
  });

  /**
   * Ticket 50 : « Prochaine séance » écarte elle aussi les annulées. C'est la même question que
   * « cette semaine » posée sur un autre horizon — une séance qui n'a pas lieu n'est pas la prochaine
   * séance du coach — et deux compteurs voisins du même écran avec deux définitions de « séance » se
   * contredisent à l'œil nu. Même définition que la fiche coach de l'admin.
   */
  it('« Prochaine séance » saute la séance annulée et désigne la suivante', () => {
    fixture.detectChanges();
    flush([
      course({ id: 1, date: isoInDays(1), courseStatus: 'CANCELLED' }),
      course({ id: 2, date: isoInDays(2), courseStatus: 'OPEN' }),
    ]);

    expect(component.nextSession()?.id).toBe(2);
  });

  /**
   * Le corollaire : s'il ne reste que des séances annulées, il n'y a **pas** de prochaine séance — mais
   * la liste, elle, continue de les montrer avec leur badge (49/A11). Ne rien annoncer et tout montrer
   * n'est pas contradictoire : l'un désigne, l'autre informe.
   */
  it('aucune prochaine séance si toutes les séances à venir sont annulées, mais la liste les garde', () => {
    fixture.detectChanges();
    flush([course({ id: 1, date: isoInDays(1), courseStatus: 'CANCELLED' })]);

    expect(component.nextSession()).toBeNull();
    expect(component.upcoming().length).toBe(1);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Aucune séance à venir');
    expect(text).toContain('Annulé');
  });

  it('une séance OUVERTE ne porte aucun badge d’état', () => {
    fixture.detectChanges();
    flush([course({ courseStatus: 'OPEN' })]);

    expect((fixture.nativeElement as HTMLElement).querySelector('.badge')).toBeNull();
  });

  it('affiche un état vide quand le coach n’a aucune séance', () => {
    fixture.detectChanges();
    flush([]);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Aucune séance à venir');
  });

  it('affiche un message d’erreur si le planning échoue', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/course/mine`).flush(null, {
      status: 500,
      statusText: 'Server Error',
    });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Impossible de charger votre planning');
  });
});
