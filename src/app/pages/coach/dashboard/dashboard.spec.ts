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
