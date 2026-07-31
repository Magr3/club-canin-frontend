import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminReservationsListe } from './liste';
import { AdminReservationItem } from '../../../../core/reservation.service';
import { environment } from '../../../../../environments/environment';

const api = environment.apiUrl;

/** Une date ISO à N jours d'aujourd'hui (positif = futur), pour tester les statuts dérivés par date. */
function isoOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-CA');
}

const reservation = (overrides: Partial<AdminReservationItem> = {}): AdminReservationItem => ({
  owner: { id: 5, firstName: 'Sophie', lastName: 'Laurent' },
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

describe('AdminReservationsListe', () => {
  let fixture: ComponentFixture<AdminReservationsListe>;
  let component: AdminReservationsListe;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminReservationsListe],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminReservationsListe);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function flush(list: AdminReservationItem[]): void {
    httpMock.expectOne(`${api}/reservation/list`).flush(list);
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('rend les réservations avec propriétaire, chien (nom + âge) et cours', () => {
    fixture.detectChanges();
    flush([
      reservation(),
      reservation({
        owner: { id: 8, firstName: 'Antoine', lastName: 'Fabre' },
        dog: { id: 40, name: 'Milo', ageInMonths: 8 },
      }),
    ]);

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect(text()).toContain('Sophie Laurent');
    expect(text()).toContain('Nala (4 mois)');
    expect(text()).toContain('Milo (8 mois)');
    expect(text()).toContain('Sociabilisation chiot');
  });

  it('badge : CONFIRMED futur → Confirmée, CANCELLED → Annulée, CONFIRMED passé → Terminée (dérivé)', () => {
    fixture.detectChanges();
    flush([
      reservation({ course: { ...reservation().course, id: 1, date: isoOffset(5) } }),
      reservation({
        reservationStatus: 'CANCELLED',
        course: { ...reservation().course, id: 2, date: isoOffset(5) },
      }),
      reservation({ course: { ...reservation().course, id: 3, date: isoOffset(-10) } }),
    ]);

    expect(text()).toContain('Confirmée');
    expect(text()).toContain('Annulée');
    // « Terminée » n'est pas un champ serveur : dérivée d'une date passée sur une CONFIRMED.
    expect(text()).toContain('Terminée');
  });

  it("n'affiche NI « En attente » NI boutons Valider/Refuser NI colonne « Commentaire coach »", () => {
    fixture.detectChanges();
    flush([reservation()]);

    expect(text()).not.toContain('En attente');
    expect(text()).not.toContain('Valider');
    expect(text()).not.toContain('Refuser');
    expect(text()).not.toContain('Commentaire coach');
  });

  it('filtre « À venir » ne garde que les CONFIRMED à date ≥ aujourd’hui', () => {
    fixture.detectChanges();
    flush([
      reservation({ course: { ...reservation().course, id: 1, date: isoOffset(5) } }),
      reservation({ course: { ...reservation().course, id: 2, date: isoOffset(-5) } }),
      reservation({
        reservationStatus: 'CANCELLED',
        course: { ...reservation().course, id: 3, date: isoOffset(5) },
      }),
    ]);

    component.setFilter('avenir');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
  });

  it('filtre « Terminées » ne garde que les CONFIRMED à date < aujourd’hui', () => {
    fixture.detectChanges();
    flush([
      reservation({ course: { ...reservation().course, id: 1, date: isoOffset(-5) } }),
      reservation({ course: { ...reservation().course, id: 2, date: isoOffset(5) } }),
      // Une annulée passée est « Annulée », pas « Terminée » : exclue du filtre Terminées.
      reservation({
        reservationStatus: 'CANCELLED',
        course: { ...reservation().course, id: 3, date: isoOffset(-5) },
      }),
    ]);

    component.setFilter('terminees');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
  });

  it('filtre « Annulées » ne garde que reservationStatus == CANCELLED', () => {
    fixture.detectChanges();
    flush([
      reservation({ course: { ...reservation().course, id: 1 } }),
      reservation({
        reservationStatus: 'CANCELLED',
        course: { ...reservation().course, id: 2, date: isoOffset(-5) },
      }),
    ]);

    component.setFilter('annulees');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(text()).toContain('Annulée');
  });

  it('la recherche filtre sur le propriétaire, le chien et le cours', () => {
    fixture.detectChanges();
    flush([
      reservation(),
      reservation({
        owner: { id: 8, firstName: 'Antoine', lastName: 'Fabre' },
        dog: { id: 40, name: 'Milo', ageInMonths: 8 },
        course: { ...reservation().course, id: 2, courseType: { name: 'Éducation débutant' } },
      }),
    ]);

    component.onSearch('milo');
    fixture.detectChanges();

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(text()).toContain('Antoine Fabre');
  });

  it('l’action « Voir » pointe vers la fiche adhérent du propriétaire (37c)', () => {
    fixture.detectChanges();
    flush([reservation({ owner: { id: 5, firstName: 'Sophie', lastName: 'Laurent' } })]);

    const link = (fixture.nativeElement as HTMLElement).querySelector('a.action-btn');
    expect(link?.getAttribute('href')).toBe('/admin/adherents/5');
  });

  it('l’export CSV reprend les lignes filtrées avec le libellé de statut dérivé', () => {
    fixture.detectChanges();
    flush([
      reservation({ course: { ...reservation().course, id: 1, date: isoOffset(-10) } }),
      reservation({
        reservationStatus: 'CANCELLED',
        course: { ...reservation().course, id: 2, date: isoOffset(5) },
      }),
    ]);

    const csv = component.toCsv();
    expect(csv).toContain('"Propriétaire","Chien","Âge (mois)","Cours","Date","Heure","Statut"');
    expect(csv).toContain('"Sophie Laurent"');
    expect(csv).toContain('"Terminée"');
    expect(csv).toContain('"Annulée"');
    expect(csv).toContain('"13:30"');

    // L'export suit le filtre courant : ne garder que les annulées → une seule ligne de données.
    component.setFilter('annulees');
    fixture.detectChanges();
    const lines = component.toCsv().split('\n');
    expect(lines.length).toBe(2);
    expect(lines[1]).toContain('"Annulée"');
  });

  it('affiche un message d’erreur si le chargement échoue', () => {
    fixture.detectChanges();
    httpMock
      .expectOne(`${api}/reservation/list`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(text()).toContain('Impossible de charger les réservations');
  });

  it('affiche l’état vide quand aucune réservation ne correspond', () => {
    fixture.detectChanges();
    flush([reservation()]);

    component.onSearch('inexistant');
    fixture.detectChanges();

    expect(text()).toContain('Aucune réservation ne correspond');
  });
});
