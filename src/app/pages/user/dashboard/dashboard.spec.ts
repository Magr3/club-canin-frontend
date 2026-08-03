import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Dashboard } from './dashboard';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/** Une réservation upcoming minimale, conforme au Contrat API 07a. */
const upcoming = (courseId: number, dogId: number): Reservation =>
  ({
    id: { courseId, dogId },
    reservationStatus: 'CONFIRMED',
    course: {
      date: '2026-08-01',
      startTime: '09:00:00',
      endTime: '10:00:00',
      courseType: { name: 'École du chiot' },
      coach: { firstName: 'Sophie', lastName: 'Martin' },
    },
    dog: { name: 'Nala' },
  }) as Reservation;

const dog = (id: number, name: string): Dog =>
  ({ id, name, sex: 'FEMALE', ageInMonths: 4, breed: { name: 'Berger australien' } }) as Dog;

describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let component: Dashboard;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  /** Répond aux trois appels d'init (upcoming + dogs + threads) avec les données fournies. */
  function flushInit(reservations: Reservation[], dogs: Dog[], threads: ThreadSummary[] = []): void {
    httpMock.expectOne(`${api}/reservation/upcoming`).flush(reservations);
    httpMock.expectOne(`${api}/dog`).flush(dogs);
    httpMock.expectOne(`${api}/thread`).flush(threads);
    fixture.detectChanges();
  }

  it('should create and query both feeds on init', () => {
    fixture.detectChanges();
    flushInit([], []);
    expect(component).toBeTruthy();
  });

  it('renders the upcoming reservations and the dogs', () => {
    fixture.detectChanges();
    flushInit([upcoming(1, 7)], [dog(7, 'Nala')]);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('École du chiot');
    expect(text).toContain('Sophie Martin');
    expect(text).toContain('Berger australien');
  });

  it('shows an empty-state when there is no upcoming reservation', () => {
    fixture.detectChanges();
    flushInit([], [dog(7, 'Nala')]);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Aucune séance à venir');
  });

  it('card « Mes messages » : un membre porte la teinte neutre, pas la mauve du moniteur', () => {
    fixture.detectChanges();
    flushInit([], [], [
      {
        id: 3,
        interlocutor: { displayName: 'Alice Durand', role: 'MEMBER' },
        lastMessageAt: '2026-08-01T09:00:00',
        lastMessageFromMe: false,
        hasNew: false,
      },
    ]);

    // Cette carte vit dans un autre fichier scss que la messagerie : c'est la surface qui resterait
    // en arrière si la teinte n'était corrigée que là-bas.
    const avatar = fixture.nativeElement.querySelector('.msg-avatar') as HTMLElement;
    expect(avatar.classList.contains('coach')).toBe(false);
    expect(avatar.classList.contains('neutral')).toBe(true);
  });

  it('shows an error message when the upcoming feed fails, dogs still load', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/reservation/upcoming`).flush(null, {
      status: 500,
      statusText: 'Server Error',
    });
    httpMock.expectOne(`${api}/dog`).flush([dog(7, 'Nala')]);
    httpMock.expectOne(`${api}/thread`).flush([]);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Impossible de charger vos réservations');
    expect(text).toContain('Nala');
  });
});
