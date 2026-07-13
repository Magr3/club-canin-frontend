import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { ReservationService } from './reservation.service';
import { environment } from '../../environments/environment';

describe('ReservationService', () => {
  let service: ReservationService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReservationService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('getUpcoming() GETs /reservation/upcoming and returns the feed', () => {
    const feed = [{ id: { courseId: 1, dogId: 7 } }] as Reservation[];
    let received: Reservation[] | undefined;

    service.getUpcoming().subscribe((r) => (received = r));

    const req = httpMock.expectOne(`${environment.apiUrl}/reservation/upcoming`);
    expect(req.request.method).toBe('GET');
    req.flush(feed);

    expect(received).toEqual(feed);
  });
});
