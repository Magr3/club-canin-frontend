import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CoachDashboard } from './dashboard';
import { CoachCourse } from '../../../core/course.service';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/** Une séance du planning, conforme au Contrat API 21a / 18 (projection CoachCourseItem). */
const course = (overrides: Partial<CoachCourse> = {}): CoachCourse => ({
  id: 12,
  date: '2026-08-03',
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
