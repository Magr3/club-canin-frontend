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
    // remove() usa confirm(): senza mock jsdom risponde "no".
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

  /** 409: si mostra il messaggio del server (dice cosa blocca la cancellazione), non "riprova". */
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
    // Il cane è ancora nella lista.
    expect(component.dogs().length).toBe(1);
  });

  /** Se il server non manda un messaggio si usa il testo di default. */
  it('retombe sur le texte local quand la réponse n’a pas de message', () => {
    flush([dog()]);

    component.remove(component.dogs()[0]);
    httpMock.expectOne(`${api}/dog/4`).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(alertText()).toBe('La suppression a échoué. Veuillez réessayer.');
  });

  /** 204: il cane sparisce dalla lista. */
  it('retire le chien de la liste sur un 204', () => {
    flush([dog()]);

    component.remove(component.dogs()[0]);
    httpMock.expectOne(`${api}/dog/4`).flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(component.dogs().length).toBe(0);
    expect(alertText()).toBe('');
  });
});
