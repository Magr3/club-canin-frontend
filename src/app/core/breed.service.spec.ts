import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { BreedService } from './breed.service';
import { environment } from '../../environments/environment';

/**
 * Le chemin appelé est la seule chose que ce service décide — et c'est exactement ce que la fixture
 * `fe-contracts/paths.txt` du backend transcrit à la main (ticket 48). Tant que l'appel vivait dans
 * `ajout-chien`, il était hors du périmètre déclaré « les services de core/ » de cette fixture.
 */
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
