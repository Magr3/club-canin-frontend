import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CoachPlanning } from './planning';
import { CoachCourse } from '../../../core/course.service';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

const course = (overrides: Partial<CoachCourse> = {}): CoachCourse => ({
  id: 12,
  date: '2026-08-03',
  startTime: '09:00:00',
  endTime: '10:00:00',
  courseStatus: 'OPEN',
  courseType: { id: 2, name: 'École du chiot' },
  confirmedCount: 2,
  maxParticipants: 8,
  ...overrides,
});

describe('CoachPlanning', () => {
  let fixture: ComponentFixture<CoachPlanning>;
  let component: CoachPlanning;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CoachPlanning],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(CoachPlanning);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flush(list: CoachCourse[]): void {
    httpMock.expectOne(`${api}/course/mine`).flush(list);
    fixture.detectChanges();
  }

  it('rend les séances renvoyées par /course/mine, avec l’occupation X/Y', () => {
    fixture.detectChanges();
    flush([
      course(),
      course({ id: 13, date: '2026-08-04', courseType: { id: 3, name: 'Éducation débutant' } }),
    ]);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('École du chiot');
    expect(text).toContain('Éducation débutant');
    expect(text).toContain('2/8 inscrits');
  });

  it('chaque séance est un lien vers sa scheda séance /coach/seance/:id', () => {
    fixture.detectChanges();
    flush([course({ id: 42 })]);

    const link = (fixture.nativeElement as HTMLElement).querySelector('a.session-item');
    expect(link?.getAttribute('href')).toBe('/coach/seance/42');
  });

  it('regroupe les séances par jour', () => {
    fixture.detectChanges();
    flush([
      course({ id: 1, date: '2026-08-03' }),
      course({ id: 2, date: '2026-08-03', startTime: '11:00:00' }),
      course({ id: 3, date: '2026-08-04' }),
    ]);

    const groups = (fixture.nativeElement as HTMLElement).querySelectorAll('.day-group');
    expect(groups.length).toBe(2);
  });

  it('affiche un état vide quand le coach n’a aucune séance', () => {
    fixture.detectChanges();
    flush([]);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Aucune séance');
  });

  it('affiche un message d’erreur si le planning échoue', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/course/mine`).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Impossible de charger votre planning');
  });

  /**
   * Le défaut : `courseStatus` arrivait bien dans CoachCourseItem mais aucun template ne le rendait — une
   * séance ANNULÉE s'affichait comme une séance normale « 0/4 inscrits », indiscernable d'une séance
   * simplement vide. Le badge n'apparaît que pour les séances non-OPEN : l'état normal n'est pas du bruit.
   */
  it('une séance ANNULÉE porte un badge « Annulé »', () => {
    fixture.detectChanges();
    flush([course({ courseStatus: 'CANCELLED', confirmedCount: 0, maxParticipants: 4 })]);

    const badge = (fixture.nativeElement as HTMLElement).querySelector('.session-item .badge');
    expect(badge?.textContent?.trim()).toBe('Annulé');
    expect(badge?.classList.contains('badge-cancelled')).toBe(true);
  });

  it('une séance TERMINÉE porte un badge « Terminé »', () => {
    fixture.detectChanges();
    flush([course({ courseStatus: 'COMPLETED' })]);

    const badge = (fixture.nativeElement as HTMLElement).querySelector('.session-item .badge');
    expect(badge?.textContent?.trim()).toBe('Terminé');
  });

  it('une séance OUVERTE ne porte aucun badge d’état', () => {
    fixture.detectChanges();
    flush([course({ courseStatus: 'OPEN' })]);

    expect((fixture.nativeElement as HTMLElement).querySelector('.session-item .badge')).toBeNull();
  });

});
