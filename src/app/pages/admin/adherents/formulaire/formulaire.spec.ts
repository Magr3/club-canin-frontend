import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminAdherentsFormulaire } from './formulaire';
import { AdminMemberDetail } from '../../../../core/member.service';
import { environment } from '../../../../../environments/environment';

const api = environment.apiUrl;

const member = (overrides: Partial<AdminMemberDetail> = {}): AdminMemberDetail => ({
  id: 5,
  firstName: 'Sophie',
  lastName: 'Laurent',
  email: 'sophie.laurent@email.com',
  phoneNumber: '0612345678',
  registrationDate: '2026-01-15',
  memberStatus: 'ACTIVE',
  ...overrides,
});

describe('AdminAdherentsFormulaire', () => {
  let fixture: ComponentFixture<AdminAdherentsFormulaire>;
  let component: AdminAdherentsFormulaire;
  let httpMock: HttpTestingController;

  /** Monte le composant avec un éventuel `id` de route (mode édition). */
  async function setup(routeId: string | null = null): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [AdminAdherentsFormulaire],
      providers: [
        provideRouter([{ path: 'admin/adherents', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => routeId } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminAdherentsFormulaire);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  }

  function html(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  afterEach(() => httpMock.verify());

  it('à la création, le submit envoie {firstName,lastName,email,phoneNumber,password}', async () => {
    await setup();

    component.form.setValue({
      firstName: 'Sophie',
      lastName: 'Laurent',
      email: 'sophie.laurent@email.com',
      phoneNumber: '0612345678',
      password: 'motdepasse8',
      passwordConfirm: 'motdepasse8',
    });
    component.submit();

    const req = httpMock.expectOne(`${api}/member`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      firstName: 'Sophie',
      lastName: 'Laurent',
      email: 'sophie.laurent@email.com',
      phoneNumber: '0612345678',
      password: 'motdepasse8',
    });
    req.flush(null, { status: 201, statusText: 'Created' });
  });

  it('redirige vers la liste après une création réussie', async () => {
    await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');

    component.form.setValue({
      firstName: 'Sophie',
      lastName: 'Laurent',
      email: 'a@b.com',
      phoneNumber: '',
      password: 'motdepasse8',
      passwordConfirm: 'motdepasse8',
    });
    component.submit();
    httpMock.expectOne(`${api}/member`).flush(null, { status: 201, statusText: 'Created' });

    expect(navigate).toHaveBeenCalledWith('/admin/adherents');
  });

  it('un 409 (email déjà utilisée) affiche un message dédié', async () => {
    await setup();

    component.form.setValue({
      firstName: 'Sophie',
      lastName: 'Laurent',
      email: 'existe@email.com',
      phoneNumber: '',
      password: 'motdepasse8',
      passwordConfirm: 'motdepasse8',
    });
    component.submit();

    httpMock.expectOne(`${api}/member`).flush(null, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(html().textContent).toContain('email est déjà utilisée');
    expect(component.submitting()).toBe(false);
  });

  it('un formulaire incomplet ne déclenche aucune requête et marque les champs', async () => {
    await setup();

    component.submit();

    expect(component.form.controls.firstName.touched).toBe(true);
    httpMock.expectNone(`${api}/member`);
  });

  it('refuse un mot de passe différent de sa confirmation', async () => {
    await setup();

    component.form.setValue({
      firstName: 'Sophie',
      lastName: 'Laurent',
      email: 'a@b.com',
      phoneNumber: '',
      password: 'motdepasse8',
      passwordConfirm: 'autrechose9',
    });

    expect(component.form.hasError('passwordMismatch')).toBe(true);
    component.submit();
    httpMock.expectNone(`${api}/member`);
  });

  it('le rôle est fixe Propriétaire : aucun select de rôle ni de statut', async () => {
    await setup();

    expect(html().querySelectorAll('select').length).toBe(0);
    expect(html().textContent).toContain('Propriétaire');
    expect(html().textContent).not.toContain('En attente');
  });

  it('en modification, pré-remplit l’anagrafica, verrouille l’email et n’affiche pas le mot de passe', async () => {
    await setup('5');
    httpMock.expectOne(`${api}/member/5`).flush(member());
    fixture.detectChanges();

    expect(component.isEdit()).toBe(true);
    expect(component.form.controls.firstName.value).toBe('Sophie');
    expect(component.form.controls.email.disabled).toBe(true);
    // Le mot de passe n'est pas éditable ici.
    expect(html().querySelector('#password')).toBeNull();
  });

  it('en modification, le PUT renvoie le memberStatus inchangé (pas de sanction par inadvertance)', async () => {
    await setup('5');
    httpMock.expectOne(`${api}/member/5`).flush(member({ memberStatus: 'SUSPENDED' }));
    fixture.detectChanges();

    component.form.patchValue({ firstName: 'Sophie-Anne', phoneNumber: '0700000000' });
    component.submit();

    const req = httpMock.expectOne(`${api}/member/5`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      id: 5,
      firstName: 'Sophie-Anne',
      lastName: 'Laurent',
      phoneNumber: '0700000000',
      memberStatus: 'SUSPENDED',
    });
    req.flush({ id: 5, memberStatus: 'SUSPENDED', cancelledReservations: 0 });
  });

  it('en modification, un 404 bloque le formulaire', async () => {
    await setup('5');
    httpMock.expectOne(`${api}/member/5`).flush(null, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(component.blocked()).toBe(true);
    expect(html().textContent).toContain('introuvable');
    expect(html().querySelector('form')).toBeNull();
  });
});
