import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Reservation as ReservationPage } from './reservation';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

const item = () =>
  ({
    id: 3,
    date: '2026-09-10',
    startTime: '09:00:00',
    endTime: '10:00:00',
    courseStatus: 'OPEN',
    freePlaces: 4,
    coach: { id: 9, firstName: 'Sophie', lastName: 'Martin' },
    courseType: { id: 1, name: 'École du chiot', ageMin: 0, ageMax: 5 },
  }) as CatalogueItem;

describe('Reservation — l’utilisateur sans chien', () => {
  let fixture: ComponentFixture<ReservationPage>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ReservationPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '3' }) } },
        },
      ],
    });

    fixture = TestBed.createComponent(ReservationPage);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    httpMock.expectOne(`${api}/course/catalogue`).flush([item()]);
    httpMock.expectOne(`${api}/dog`).flush([]);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  /**
   * **Le défaut du ticket 51.** Le lien « Ajouter un chien » de cet écran partait nu : après la création
   * on atterrissait sur /mes-chiens et **la séance était perdue**. Il porte désormais le `returnUrl` de la
   * séance en cours — même mécanique que le deep-link de connexion. C'est le lien qui doit le porter : le
   * formulaire de création, lui, ne sait pas d'où on vient.
   */
  it('propose « Ajouter un chien » avec le retour vers la séance en cours', () => {
    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '.empty a[href*="ajout-chien"]',
    );

    expect(link).not.toBeNull();
    expect(link!.getAttribute('href')).toBe('/ajout-chien?returnUrl=%2Freservation%2F3');
  });
});
