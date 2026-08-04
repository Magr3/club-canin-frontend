import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MesReservations } from './mes-reservations';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/**
 * Date ISO à `days` jours d'aujourd'hui. **Jamais de date écrite en dur** : le composant partage
 * passé/futur sur « aujourd'hui », donc une fixture littérale finirait par changer de côté toute seule
 * au fil du calendrier (49/A2, et le 43 avant lui). Le repère se calcule.
 */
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

  /**
   * **Le défaut du ticket 50.** `GET /reservation` renvoie *toutes* les réservations, passées comprises,
   * et le bouton ne regardait que le statut de la réservation : « Annuler » était donc proposé — et
   * accepté par le serveur — sur une séance suivie il y a trois mois. Basculer cette réservation en
   * `CANCELLED` ne rend pas la donnée ambiguë, il la rend **fausse** : le compteur « cours suivis » du
   * chien (fiche 37j, qui distingue participation et désistement) descend d'un cours réellement suivi.
   *
   * C'est la moitié manquante du 49/A13, qui n'avait couvert que la liste admin.
   */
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

  /** Le cas normal reste intact : une séance à venir garde son bouton. */
  it('offre « Annuler » sur une réservation confirmée à venir', () => {
    fixture.detectChanges();
    flush([reservation()]);

    expect(cancelButtons().length).toBe(1);
  });

  /**
   * La borne est `course.date >= aujourd'hui`, la même que le 30 et que la cascade 15/16 : la séance
   * **du jour** reste annulable. Sans cette assertion un `>` mis pour un `>=` passerait inaperçu, et
   * retirerait au socio l'annulation le jour même — celui où elle sert le plus.
   */
  it('offre encore « Annuler » sur une séance qui a lieu aujourd’hui', () => {
    fixture.detectChanges();
    flush([reservation({ course: { ...reservation().course, date: isoInDays(0) } })]);

    expect(cancelButtons().length).toBe(1);
  });

  /** Une réservation déjà annulée n'a rien à annuler : inchangé. */
  it('n’offre pas « Annuler » sur une réservation déjà annulée', () => {
    fixture.detectChanges();
    flush([reservation({ reservationStatus: 'CANCELLED' })]);

    expect(cancelButtons().length).toBe(0);
  });

  /**
   * Garde-fou : la page restée ouverte pendant que la séance devenait passée. Le serveur refuse en 409
   * et **nomme la cause** (ticket 50) ; on l'affiche telle quelle au lieu de la deviner — un statut est
   * une catégorie, pas une cause (49/B0).
   */
  it('affiche le message du serveur quand le 409 arrive quand même', () => {
    // `cancel()` passe par un confirm() natif : sans stub, jsdom répond « non » et rien ne part.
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
    // Le composant recharge la liste après ce refus.
    httpMock.expectOne(`${api}/reservation`).flush([]);
    fixture.detectChanges();

    expect(component.actionError()).toBe(
      'Annulation impossible : la séance du 2026-05-06 est déjà passée.',
    );
  });

  /**
   * **Le défaut du ticket 51.** Ce 403 a deux causes — la réservation n'est pas la vôtre (anti-IDOR) ou le
   * compte est **suspendu** (`@IsActiveMember` sur l'endpoint) — et le composant en désignait une seule.
   * Le serveur, lui, n'en désigne aucune : le 403 est nu (axe §3, côté backend).
   *
   * Défaut **latent** : aucune des deux causes ne s'atteint par un parcours normal aujourd'hui. Ce qui est
   * faux n'est donc pas ce que l'utilisateur lit, c'est ce que le code affirme — une cause que le frontend
   * ne peut pas connaître. C'est la configuration exacte de B0 (49) : un texte câblé sous un statut qui en
   * couvre plusieurs, vrai par accident jusqu'à la règle suivante.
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

  /** Et le jour où le backend nommera la cause, c'est lui qu'on lit — sans retoucher cette ligne. */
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
