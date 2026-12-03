import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CoachDashboard } from './dashboard';
import { CoachCourse } from '../../../core/course.service';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/** Data ISO a N giorni da oggi. Con date fisse il test si rompeva da solo col passare del tempo. */
function isoInDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Séance del planning (come CoachCourseItem). */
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

  /** Una séance annullata ha il badge "Annulé" (solo le séance non OPEN hanno il badge). */
  it('une séance ANNULÉE porte un badge « Annulé » dans la liste', () => {
    fixture.detectChanges();
    flush([course({ courseStatus: 'CANCELLED', confirmedCount: 0, maxParticipants: 4 })]);

    const badges = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.badge'),
    ).map((b) => b.textContent?.trim());
    expect(badges).toContain('Annulé');
  });

  /** "Cette semaine" non conta le séance annullate (né i loro posti). */
  it('« Cette semaine » ne compte ni les séances annulées ni leurs places', () => {
    fixture.detectChanges();
    flush([
      course({ id: 1, date: isoInDays(0), courseStatus: 'OPEN', confirmedCount: 5, maxParticipants: 8 }),
      course({ id: 2, date: isoInDays(0), courseStatus: 'CANCELLED', confirmedCount: 0, maxParticipants: 4 }),
    ]);

    expect(component.weekCount()).toBe(1);
    expect(component.weekInscrits()).toBe(5);
    // 5/8 = 63%, non 5/12 = 42%: i 4 posti della séance annullata non contano.
    expect(component.weekRemplissage()).toBe(63);
  });

  /** La séance annullata non conta nei numeri ma resta nella lista con il badge. */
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

  /** Anche "Prochaine séance" salta le séance annullate. */
  it('« Prochaine séance » saute la séance annulée et désigne la suivante', () => {
    fixture.detectChanges();
    flush([
      course({ id: 1, date: isoInDays(1), courseStatus: 'CANCELLED' }),
      course({ id: 2, date: isoInDays(2), courseStatus: 'OPEN' }),
    ]);

    expect(component.nextSession()?.id).toBe(2);
  });

  /** Se le séance future sono tutte annullate non c'è una prossima séance, ma la lista le mostra. */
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
