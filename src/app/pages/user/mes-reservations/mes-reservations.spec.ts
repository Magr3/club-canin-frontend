import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MesReservations } from './mes-reservations';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/** Data ISO a N giorni da oggi (con date fisse il test si romperebbe col tempo). */
function isoInDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-CA');
}

const reservation = (overrides: Partial<Reservation> = {}): Reservation =>
  ({
    id: { courseId: 1, dogId: 7 },
    course: {
      id: 1,
      date: isoInDays(7),
      startTime: '09:00:00',
      endTime: '10:00:00',
      courseType: { id: 2, name: 'École du chiot' },
    },
    dog: { id: 7, name: 'Filou' },
    reservationStatus: 'CONFIRMED',
    madeAt: '2026-07-01T08:00:00',
    ...overrides,
  }) as Reservation;

describe('MesReservations', () => {
  let fixture: ComponentFixture<MesReservations>;
  let component: MesReservations;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MesReservations],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(MesReservations);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flush(list: Reservation[]): void {
    httpMock.expectOne(`${api}/reservation`).flush(list);
    fixture.detectChanges();
  }

  function cancelButtons(): HTMLElement[] {
    return Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.resa-cancel'),
    ) as HTMLElement[];
  }

  /** Niente "Annuler" su una prenotazione di una séance passata. */
  it('n’offre pas « Annuler » sur une réservation dont la séance est passée', () => {
    fixture.detectChanges();
    flush([
      reservation({
        id: { courseId: 8, dogId: 4 },
        course: { ...reservation().course, id: 8, date: isoInDays(-90) },
      }),
    ]);

    expect(cancelButtons().length).toBe(0);
  });

  /** Una séance futura ha il bottone. */
  it('offre « Annuler » sur une réservation confirmée à venir', () => {
    fixture.detectChanges();
    flush([reservation()]);

    expect(cancelButtons().length).toBe(1);
  });

  /** Anche la séance di oggi si può annullare (date >= oggi, non >). */
  it('offre encore « Annuler » sur une séance qui a lieu aujourd’hui', () => {
    fixture.detectChanges();
    flush([reservation({ course: { ...reservation().course, date: isoInDays(0) } })]);

    expect(cancelButtons().length).toBe(1);
  });

  it('n’offre pas « Annuler » sur une réservation déjà annulée', () => {
    fixture.detectChanges();
    flush([reservation({ reservationStatus: 'CANCELLED' })]);

    expect(cancelButtons().length).toBe(0);
  });

  /** Se la pagina è rimasta aperta e la séance è passata, il server dà 409: mostro il suo messaggio. */
  it('affiche le message du serveur quand le 409 arrive quand même', () => {
    // cancel() usa confirm(): senza mock jsdom risponde "no".
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fixture.detectChanges();
    flush([reservation()]);

    component.cancel(component.reservations()[0]);
    httpMock
      .expectOne(`${api}/reservation/1/7/cancel`)
      .flush(
        { message: 'Annulation impossible : la séance du 2026-05-06 est déjà passée.' },
        { status: 409, statusText: 'Conflict' },
      );
    // Dopo l'errore la lista viene ricaricata.
    httpMock.expectOne(`${api}/reservation`).flush([]);
    fixture.detectChanges();

    expect(component.actionError()).toBe(
      'Annulation impossible : la séance du 2026-05-06 est déjà passée.',
    );
  });

  /**
   * Il 403 può avere due cause (prenotazione di un altro o socio sospeso):
   * il messaggio non deve dire solo una delle due.
   */
  it('n’affirme pas que la réservation n’est pas la vôtre sur un 403', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fixture.detectChanges();
    flush([reservation()]);

    component.cancel(component.reservations()[0]);
    httpMock
      .expectOne(`${api}/reservation/1/7/cancel`)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(component.actionError()).not.toContain('ne vous appartient pas');
    expect(component.actionError()).toContain('suspendu');
  });

  /** Se il server manda un messaggio, si mostra quello. */
  it('affiche le message du serveur si le 403 en porte un', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fixture.detectChanges();
    flush([reservation()]);

    component.cancel(component.reservations()[0]);
    httpMock
      .expectOne(`${api}/reservation/1/7/cancel`)
      .flush({ message: 'Votre compte est suspendu.' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(component.actionError()).toBe('Votre compte est suspendu.');
  });
});
