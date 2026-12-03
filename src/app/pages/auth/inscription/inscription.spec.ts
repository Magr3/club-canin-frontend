import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Inscription } from './inscription';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

describe('Inscription', () => {
  let fixture: ComponentFixture<Inscription>;
  let component: Inscription;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Inscription],
      providers: [
        // Rotta finta per il redirect verso /connexion.
        provideRouter([{ path: 'connexion', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({}) } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Inscription);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function fillValidForm(): void {
    component.form.setValue({
      firstName: 'Sophie',
      lastName: 'Laurent',
      email: 'sophie@email.com',
      phoneNumber: '',
      password: 'Motdepasse1',
      passwordConfirm: 'Motdepasse1',
    });
  }

  /** La checkbox delle condizioni d'uso è stata tolta: i link portavano a documenti che non esistono. */
  it("n'exige plus d'accepter des documents qui n'existent pas", () => {
    expect(html().textContent).not.toContain("conditions d'utilisation");
    expect(html().textContent).not.toContain('politique de confidentialité');
    expect(
      Array.from(html().querySelectorAll('a')).filter((a) => a.getAttribute('href') === '#').length,
    ).toBe(0);
    expect(component.form.contains('terms')).toBe(false);
  });

  /** La pagina promette solo funzionalità che esistono. */
  it('ne promet que des fonctionnalités qui existent', () => {
    const text = html().textContent ?? '';
    expect(text).not.toContain('rappels automatiques');
    expect(text).not.toContain('documents');
    expect(text).not.toContain('progression');

    const benefits = Array.from(html().querySelectorAll('.benefits-list li')).map((li) =>
      li.textContent?.trim(),
    );
    expect(benefits).toEqual([
      'Réservez vos cours en ligne',
      'Gérez les fiches de vos chiens',
      "Retrouvez l'historique de vos séances",
      'Échangez avec les moniteurs du club',
    ]);
  });

  it('un formulaire complet est valide et part vers /api/auth/register', () => {
    fillValidForm();
    expect(component.form.valid).toBe(true);

    component.submit();
    const req = httpMock.expectOne(`${api}/api/auth/register`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.email).toBe('sophie@email.com');
    req.flush(null);
  });
});
