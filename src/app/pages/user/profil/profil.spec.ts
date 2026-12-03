import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Profil } from './profil';
import { MemberProfile } from '../../../core/member.service';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/** Profilo di GET /member/me. */
const profile = (overrides: Partial<MemberProfile> = {}): MemberProfile => ({
  id: 1,
  firstName: 'Marie',
  lastName: 'Curie',
  email: 'membre@club.fr',
  phoneNumber: '0612345678',
  photo: 'marie.png',
  registrationDate: '2026-07-28',
  isAdmin: false,
  memberStatus: 'ACTIVE',
  ...overrides,
});

describe('Profil', () => {
  let fixture: ComponentFixture<Profil>;
  let component: Profil;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Profil],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Profil);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  /** Risponde alla GET /member/me iniziale e aggiorna la vista. */
  function flushMe(p: MemberProfile): void {
    httpMock.expectOne(`${api}/member/me`).flush(p);
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('charge et affiche les données du profil', () => {
    fixture.detectChanges();
    flushMe(profile());

    expect(component).toBeTruthy();
    expect(text()).toContain('Marie Curie');
    // Data in francese, non in ISO.
    expect(text()).toContain('Membre depuis le 28 juillet 2026');
    const firstName = fixture.nativeElement.querySelector('#firstName') as HTMLInputElement;
    expect(firstName.value).toBe('Marie');
  });

  it("l'email est en lecture seule (input disabled)", () => {
    fixture.detectChanges();
    flushMe(profile());

    const email = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    expect(email.disabled).toBe(true);
    expect(email.value).toBe('membre@club.fr');
  });

  it('ACTIVE : pas de bandeau, formulaire éditable', () => {
    fixture.detectChanges();
    flushMe(profile({ memberStatus: 'ACTIVE' }));

    expect(component.suspended()).toBe(false);
    expect(fixture.nativeElement.querySelector('.banner-suspended')).toBeNull();
    expect(component.form.enabled).toBe(true);
    expect((fixture.nativeElement.querySelector('#firstName') as HTMLInputElement).disabled).toBe(false);
  });

  it('SUSPENDED : bandeau visible + formulaire en lecture seule', () => {
    fixture.detectChanges();
    flushMe(profile({ memberStatus: 'SUSPENDED' }));

    expect(component.suspended()).toBe(true);
    expect(fixture.nativeElement.querySelector('.banner-suspended')).not.toBeNull();
    expect(text()).toContain('Compte suspendu');
    expect(component.form.disabled).toBe(true);
    expect((fixture.nativeElement.querySelector('#firstName') as HTMLInputElement).disabled).toBe(true);
    // Nessun bottone di salvataggio per un socio sospeso.
    expect(fixture.nativeElement.querySelector('.btn-primary')).toBeNull();
  });

  it('enregistre via PUT avec les 4 champs autorisés puis ré-exécute GET', () => {
    fixture.detectChanges();
    flushMe(profile());

    component.form.controls.firstName.setValue('Jeanne');
    component.form.controls.lastName.setValue('Dubois');
    component.form.controls.phoneNumber.setValue('0699999999');
    component.form.controls.photo.setValue('jeanne.png');
    component.submit();

    const put = httpMock.expectOne(`${api}/member/me`);
    expect(put.request.method).toBe('PUT');
    // Il form manda solo firstName/lastName/phoneNumber/photo.
    expect(Object.keys(put.request.body).sort()).toEqual(['firstName', 'lastName', 'phoneNumber', 'photo']);
    expect(put.request.body).toEqual({
      firstName: 'Jeanne',
      lastName: 'Dubois',
      phoneNumber: '0699999999',
      photo: 'jeanne.png',
    });
    put.flush(null, { status: 204, statusText: 'No Content' });

    // Dopo il PUT si ricarica il profilo.
    httpMock.expectOne(`${api}/member/me`).flush(profile({ firstName: 'Jeanne', lastName: 'Dubois' }));
    // E si aggiorna anche il profilo in AuthService (GET /profile/me), se no la sidebar mostra il nome vecchio.
    httpMock.expectOne(`${api}/profile/me`).flush({ ...profile(), firstName: 'Jeanne', lastName: 'Dubois', role: 'MEMBER' });
    fixture.detectChanges();
    expect(text()).toContain('Jeanne Dubois');
    expect(component.saved()).toBe(true);
  });

  it('form invalide (prénom trop court) : pas de PUT', () => {
    fixture.detectChanges();
    flushMe(profile());

    component.form.controls.firstName.setValue('A');
    component.submit();

    httpMock.expectNone(`${api}/member/me`);
    expect(component.form.controls.firstName.touched).toBe(true);
  });

  it('affiche une erreur si le chargement échoue', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/member/me`).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(component.loadError()).toBe(true);
    expect(text()).toContain('Impossible de charger votre profil');
  });
});
