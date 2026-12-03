import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { BreedService } from './breed.service';
import { environment } from '../../environments/environment';

describe('BreedService', () => {
  let service: BreedService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(BreedService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('getBreeds() GETs /breed/list and returns the referential', () => {
    const races = [{ id: 1, name: 'Labrador' }] as Breed[];
    let received: Breed[] | undefined;

    service.getBreeds().subscribe((r) => (received = r));

    const req = httpMock.expectOne(`${environment.apiUrl}/breed/list`);
    expect(req.request.method).toBe('GET');
    req.flush(races);

    expect(received).toEqual(races);
  });
});
