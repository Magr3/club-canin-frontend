import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { Connexion } from './connexion';
import { Profile } from '../../../core/auth.service';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

const profile = (role: Role): Profile => ({
  id: 7,
  firstName: 'Sophie',
  lastName: 'Martin',
  email: 'sophie@club.fr',
  phoneNumber: '0611223344',
  photo: null,
  registrationDate: '2026-03-01',
  isAdmin: role === 'ADMIN',
  role,
});

describe('Connexion — redirect post-login', () => {
  let fixture: ComponentFixture<Connexion>;
  let component: Connexion;
  let httpMock: HttpTestingController;
  let router: Router;

  /** Monte le composant avec un returnUrl éventuel dans l'ActivatedRoute. */
  function mount(returnUrl: string | null = null): void {
    TestBed.configureTestingModule({
      imports: [Connexion],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap(returnUrl ? { returnUrl } : {}),
            },
          },
        },
      ],
    });
    fixture = TestBed.createComponent(Connexion);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  }

  afterEach(() => httpMock.verify());

  /** Remplit le formulaire, soumet, puis répond au login et au /profile/me avec le rôle donné. */
  function login(role: Role): ReturnType<typeof vi.spyOn> {
    const nav = vi.spyOn(router, 'navigateByUrl').mockImplementation(() => Promise.resolve(true));
    component.form.setValue({ email: 'a@b.fr', password: 'secret' });
    component.submit();
    httpMock.expectOne(`${api}/api/auth/login`).flush({ token: 'jwt' });
    httpMock.expectOne(`${api}/profile/me`).flush(profile(role));
    return nav;
  }

  it('envoie un COACH vers /coach/dashboard', () => {
    mount();
    const nav = login('COACH');
    expect(nav).toHaveBeenCalledWith('/coach/dashboard');
  });

  it('envoie un membre vers /dashboard', () => {
    mount();
    const nav = login('USER');
    expect(nav).toHaveBeenCalledWith('/dashboard');
  });

  it('envoie un admin vers /admin/dashboard', () => {
    mount();
    const nav = login('ADMIN');
    expect(nav).toHaveBeenCalledWith('/admin/dashboard');
  });

  it('donne la priorité à un returnUrl explicite, même pour un coach', () => {
    mount('/coach/dashboard/deep');
    const nav = login('COACH');
    expect(nav).toHaveBeenCalledWith('/coach/dashboard/deep');
  });

  /**
   * B6 : « Se souvenir de moi » était un contrôle que personne ne lisait. Le token part dans
   * `localStorage` dans tous les cas — la case cochée ne changeait rien, la case décochée promettait
   * une session éphémère que l'application ne donne pas.
   */
  it('n’offre plus « Se souvenir de moi » : la case n’avait aucun effet sur la session', () => {
    mount();
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;
    expect(html.textContent).not.toContain('Se souvenir de moi');
    expect(html.querySelectorAll('input[type="checkbox"]').length).toBe(0);
    expect(Object.keys(component.form.controls)).toEqual(['email', 'password']);
  });
});
