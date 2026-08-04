import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MesChiens } from './mes-chiens';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

const dog = (overrides: Partial<Dog> = {}): Dog =>
  ({
    id: 4,
    name: 'Bella',
    sex: 'FEMALE',
    dateOfBirth: '2024-01-10',
    ageInMonths: 30,
    breed: { id: 1, name: 'Berger australien' },
    ...overrides,
  }) as Dog;

describe('MesChiens — suppression refusée', () => {
  let fixture: ComponentFixture<MesChiens>;
  let component: MesChiens;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MesChiens],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(MesChiens);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    // `remove()` passe par un confirm() natif : sans stub, jsdom répond « non » et rien ne part.
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  afterEach(() => httpMock.verify());

  function flush(list: Dog[]): void {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/dog`).flush(list);
    fixture.detectChanges();
  }

  function alertText(): string {
    return (fixture.nativeElement as HTMLElement).querySelector('.alert-error')?.textContent?.trim() ?? '';
  }

  /**
   * **Le défaut du ticket 51.** Le serveur refuse la suppression d'un chien encore référencé et **dit
   * lequel et pourquoi** : le `DataIntegrityExceptionHandler` compose le texte à partir de la contrainte
   * FK violée, parmi 14. Le composant jetait ce message et conseillait de « réessayer » — un conseil faux :
   * réessayer donne exactement le même refus. C'est l'helper `apiErrorMessage` (49/B0), déjà appliqué dans
   * toute l'aire admin, qui manquait ici.
   */
  it('affiche le message du serveur quand le 409 nomme ce qui bloque', () => {
    flush([dog()]);

    component.remove(component.dogs()[0]);
    httpMock
      .expectOne(`${api}/dog/4`)
      .flush(
        { message: 'Suppression impossible : le chien #4 est référencé par des réservations.' },
        { status: 409, statusText: 'Conflict' },
      );
    fixture.detectChanges();

    expect(alertText()).toBe(
      'Suppression impossible : le chien #4 est référencé par des réservations.',
    );
    // Le chien reste dans la liste : la suppression n'a pas eu lieu.
    expect(component.dogs().length).toBe(1);
  });

  /** Quand le serveur se tait (corps vide), le repli local reste — c'est l'autre moitié de la règle. */
  it('retombe sur le texte local quand la réponse n’a pas de message', () => {
    flush([dog()]);

    component.remove(component.dogs()[0]);
    httpMock.expectOne(`${api}/dog/4`).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(alertText()).toBe('La suppression a échoué. Veuillez réessayer.');
  });

  /** Le cas nominal reste intact : 204, le chien disparaît de la liste, aucune alerte. */
  it('retire le chien de la liste sur un 204', () => {
    flush([dog()]);

    component.remove(component.dogs()[0]);
    httpMock.expectOne(`${api}/dog/4`).flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(component.dogs().length).toBe(0);
    expect(alertText()).toBe('');
  });
});
