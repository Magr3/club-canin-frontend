import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { AjoutChien } from './ajout-chien';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/**
 * Se arrivo dalla prenotazione (returnUrl), dopo aver creato il cane torno alla prenotazione
 * invece di finire su /mes-chiens.
 */
describe('AjoutChien — retour après création', () => {
  let fixture: ComponentFixture<AjoutChien>;
  let component: AjoutChien;
  let httpMock: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  function setup(returnUrl: string | null): void {
    TestBed.configureTestingModule({
      imports: [AjoutChien],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap(returnUrl === null ? {} : { returnUrl }),
            },
          },
        },
      ],
    });

    fixture = TestBed.createComponent(AjoutChien);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    fixture.detectChanges();
    httpMock.expectOne(`${api}/breed/list`).flush([{ id: 1, name: 'Berger australien' }]);
    fixture.detectChanges();
  }

  afterEach(() => httpMock.verify());

  function submitValidForm(): void {
    component.form.setValue({
      name: 'Nala',
      breedId: 1,
      dateOfBirth: '2025-03-01',
      sex: 'FEMALE',
      medicalNotes: '',
    });
    component.submit();
    httpMock.expectOne(`${api}/dog`).flush({ id: 42, name: 'Nala' }, { status: 201, statusText: 'Created' });
  }

  it('revient sur la séance qu’on réservait quand un returnUrl est passé', () => {
    setup('/reservation/3');
    submitValidForm();

    expect(navigate).toHaveBeenCalledWith('/reservation/3');
  });

  /** Senza returnUrl si va su /mes-chiens. */
  it('va sur /mes-chiens quand il n’y a pas de returnUrl', () => {
    setup(null);
    submitValidForm();

    expect(navigate).toHaveBeenCalledWith('/mes-chiens');
  });
});
