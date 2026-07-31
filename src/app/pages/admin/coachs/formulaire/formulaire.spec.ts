import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminCoachsFormulaire } from './formulaire';
import { AdminCoachDetail } from '../../../../core/coach.service';
import { environment } from '../../../../../environments/environment';

const api = environment.apiUrl;

const coach = (overrides: Partial<AdminCoachDetail> = {}): AdminCoachDetail => ({
  id: 5,
  firstName: 'Marie',
  lastName: 'Dupont',
  email: 'marie.dupont@email.com',
  phoneNumber: '0698765432',
  registrationDate: '2024-09-10',
  status: 'ACTIVE',
  ...overrides,
});

describe('AdminCoachsFormulaire', () => {
  let fixture: ComponentFixture<AdminCoachsFormulaire>;
  let component: AdminCoachsFormulaire;
  let httpMock: HttpTestingController;

  async function setup(routeId: string | null = null): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [AdminCoachsFormulaire],
      providers: [
        provideRouter([{ path: 'admin/coachs', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => routeId } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminCoachsFormulaire);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  afterEach(() => httpMock.verify());

  it('à la création, le submit envoie {firstName,lastName,email,phoneNumber,password} (POST → 201)', async () => {
    await setup();

    component.form.setValue({
      firstName: 'Marie',
      lastName: 'Dupont',
      email: 'marie.dupont@email.com',
      phoneNumber: '0698765432',
      password: 'motdepasse8',
      passwordConfirm: 'motdepasse8',
    });
    component.submit();

    const req = httpMock.expectOne(`${api}/coach`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      firstName: 'Marie',
      lastName: 'Dupont',
      email: 'marie.dupont@email.com',
      phoneNumber: '0698765432',
      password: 'motdepasse8',
    });
    req.flush(null, { status: 201, statusText: 'Created' });
  });

  it('sans téléphone, la clé phoneNumber est omise (aligné à la fixture de contrat, ticket 42)', async () => {
    await setup();

    component.form.setValue({
      firstName: 'Paul',
      lastName: 'Durand',
      email: 'contract-coach@club.fr',
      phoneNumber: '',
      password: 'password123',
      passwordConfirm: 'password123',
    });
    component.submit();

    const req = httpMock.expectOne(`${api}/coach`);
    // Ce qui compte pour le contrat (ticket 42) est le payload SÉRIALISÉ : `phoneNumber: undefined` disparaît
    // au JSON.stringify, la clé n'atteint jamais le serveur. On teste donc la forme sur le fil.
    expect(JSON.parse(JSON.stringify(req.request.body))).toEqual({
      firstName: 'Paul',
      lastName: 'Durand',
      email: 'contract-coach@club.fr',
      password: 'password123',
    });
    req.flush(null, { status: 201, statusText: 'Created' });
  });

  it('redirige vers la liste après une création réussie', async () => {
    await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');

    component.form.setValue({
      firstName: 'Marie',
      lastName: 'Dupont',
      email: 'a@b.com',
      phoneNumber: '',
      password: 'motdepasse8',
      passwordConfirm: 'motdepasse8',
    });
    component.submit();
    httpMock.expectOne(`${api}/coach`).flush(null, { status: 201, statusText: 'Created' });

    expect(navigate).toHaveBeenCalledWith('/admin/coachs');
  });

  it('un 409 (email déjà utilisée) affiche un message dédié', async () => {
    await setup();

    component.form.setValue({
      firstName: 'Marie',
      lastName: 'Dupont',
      email: 'existe@email.com',
      phoneNumber: '',
      password: 'motdepasse8',
      passwordConfirm: 'motdepasse8',
    });
    component.submit();

    httpMock.expectOne(`${api}/coach`).flush(null, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(html().textContent).toContain('email est déjà utilisée');
    expect(component.submitting()).toBe(false);
  });

  it('un formulaire incomplet ne déclenche aucune requête et marque les champs', async () => {
    await setup();

    component.submit();

    expect(component.form.controls.firstName.touched).toBe(true);
    httpMock.expectNone(`${api}/coach`);
  });

  it('refuse un mot de passe différent de sa confirmation', async () => {
    await setup();

    component.form.setValue({
      firstName: 'Marie',
      lastName: 'Dupont',
      email: 'a@b.com',
      phoneNumber: '',
      password: 'motdepasse8',
      passwordConfirm: 'autrechose9',
    });

    expect(component.form.hasError('passwordMismatch')).toBe(true);
    component.submit();
    httpMock.expectNone(`${api}/coach`);
  });

  it('le rôle est fixe Coach : aucun select de rôle ni de statut', async () => {
    await setup();

    expect(html().querySelectorAll('select').length).toBe(0);
    expect(html().textContent).toContain('Coach');
    expect(html().textContent).not.toContain('Spécialités');
  });

  it('en modification, pré-remplit l’anagrafica, verrouille l’email et n’affiche pas le mot de passe', async () => {
    await setup('5');
    httpMock.expectOne(`${api}/coach/5`).flush(coach());
    fixture.detectChanges();

    expect(component.isEdit()).toBe(true);
    expect(component.form.controls.firstName.value).toBe('Marie');
    expect(component.form.controls.email.disabled).toBe(true);
    expect(html().querySelector('#password')).toBeNull();
  });

  it('en modification, le PUT renvoie le status inchangé (pas de désactivation par inadvertance) → 204', async () => {
    await setup('5');
    httpMock.expectOne(`${api}/coach/5`).flush(coach({ status: 'INACTIVE' }));
    fixture.detectChanges();

    component.form.patchValue({ firstName: 'Marie-Anne', phoneNumber: '0700000000' });
    component.submit();

    const req = httpMock.expectOne(`${api}/coach/5`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      id: 5,
      firstName: 'Marie-Anne',
      lastName: 'Dupont',
      phoneNumber: '0700000000',
      status: 'INACTIVE',
    });
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('en modification, un 404 bloque le formulaire', async () => {
    await setup('5');
    httpMock.expectOne(`${api}/coach/5`).flush(null, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(component.blocked()).toBe(true);
    expect(html().textContent).toContain('introuvable');
    expect(html().querySelector('form')).toBeNull();
  });
});
