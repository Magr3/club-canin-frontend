import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminProfil } from './profil';
import { ProfileResponse } from '../../../core/profile.service';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/** Profil conforme au Contrat API 17 (ProfileResponse : `role: 'ADMIN'`, jamais `status`/`memberStatus`). */
const profile = (overrides: Partial<ProfileResponse> = {}): ProfileResponse => ({
  id: 1,
  firstName: 'Philippe',
  lastName: 'Bernard',
  email: 'admin@club.fr',
  phoneNumber: '0611223344',
  photo: 'philippe.png',
  registrationDate: '2020-09-15',
  isAdmin: true,
  role: 'ADMIN',
  ...overrides,
});

describe('AdminProfil', () => {
  let fixture: ComponentFixture<AdminProfil>;
  let component: AdminProfil;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminProfil],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminProfil);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  /** Répond à l'appel d'init GET /profile/me et déclenche le rendu. */
  function flushMe(p: ProfileResponse): void {
    httpMock.expectOne(`${api}/profile/me`).flush(p);
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('charge et affiche les données du profil (responsable + date en français)', () => {
    fixture.detectChanges();
    flushMe(profile());

    expect(component).toBeTruthy();
    expect(text()).toContain('Philippe Bernard');
    expect(text()).toContain('Responsable du club');
    expect(text()).toContain('Responsable du club depuis le 15 septembre 2020');
    const firstName = fixture.nativeElement.querySelector('#firstName') as HTMLInputElement;
    expect(firstName.value).toBe('Philippe');
  });

  it("l'email est en lecture seule (input disabled)", () => {
    fixture.detectChanges();
    flushMe(profile());

    const email = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    expect(email.disabled).toBe(true);
    expect(email.value).toBe('admin@club.fr');
  });

  it('enregistre via PUT avec les 4 champs autorisés puis ré-exécute GET', () => {
    fixture.detectChanges();
    flushMe(profile());

    component.form.controls.firstName.setValue('Paul');
    component.form.controls.lastName.setValue('Martin');
    component.form.controls.phoneNumber.setValue('0611111111');
    component.form.controls.photo.setValue('paul.png');
    component.submit();

    const put = httpMock.expectOne(`${api}/profile/me`);
    expect(put.request.method).toBe('PUT');
    // Le form n'envoie QUE firstName/lastName/phoneNumber/photo.
    expect(Object.keys(put.request.body).sort()).toEqual(['firstName', 'lastName', 'phoneNumber', 'photo']);
    expect(put.request.body).toEqual({
      firstName: 'Paul',
      lastName: 'Martin',
      phoneNumber: '0611111111',
      photo: 'paul.png',
    });
    put.flush(null, { status: 204, statusText: 'No Content' });

    // Ré-GET après le PUT pour rafraîchir l'affichage — et, depuis le ticket 50, un second sur le
    // même endpoint pour ré-alimenter le cache d'AuthService que lit la sidebar (49/A10) : sans lui
    // le nom d'AVANT survivait sur tout écran authentifié. Deux appels, une seule source : le serveur.
    const reGets = httpMock.match(`${api}/profile/me`);
    expect(reGets.length).toBe(2);
    reGets.forEach((r) => r.flush(profile({ firstName: 'Paul', lastName: 'Martin' })));
    fixture.detectChanges();
    expect(text()).toContain('Paul Martin');
    expect(component.saved()).toBe(true);
  });

  it('form invalide (prénom trop court) : pas de PUT', () => {
    fixture.detectChanges();
    flushMe(profile());

    component.form.controls.firstName.setValue('A');
    component.submit();

    httpMock.expectNone(`${api}/profile/me`);
    expect(component.form.controls.firstName.touched).toBe(true);
  });

  it('changement de mot de passe : succès → 204', () => {
    fixture.detectChanges();
    flushMe(profile());

    component.passwordForm.controls.currentPassword.setValue('ancien-mdp');
    component.passwordForm.controls.newPassword.setValue('nouveau-mdp');
    component.changePassword();

    const post = httpMock.expectOne(`${api}/profile/me/password`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ currentPassword: 'ancien-mdp', newPassword: 'nouveau-mdp' });
    post.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(component.pwSaved()).toBe(true);
    expect(text()).toContain('Votre mot de passe a été modifié');
  });

  it('changement de mot de passe : mot de passe actuel erroné → 403', () => {
    fixture.detectChanges();
    flushMe(profile());

    component.passwordForm.controls.currentPassword.setValue('faux');
    component.passwordForm.controls.newPassword.setValue('nouveau-mdp');
    component.changePassword();

    httpMock
      .expectOne(`${api}/profile/me/password`)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(component.pwSaved()).toBe(false);
    expect(text()).toContain('Le mot de passe actuel est incorrect');
  });

  it('danger-zone : « Supprimer mon compte » désactivé pour l\'admin responsable (note explicative)', () => {
    // L'admin responsable est inamovible (DELETE /user/{id} → 409) : on ne montre pas une action que
    // l'API refusera toujours. Le bouton est présent (maquette 10) mais disabled, avec la note.
    fixture.detectChanges();
    flushMe(profile());

    const del = fixture.nativeElement.querySelector('.btn-danger') as HTMLButtonElement;
    expect(del).not.toBeNull();
    expect(del.disabled).toBe(true);
    expect(text()).toContain('Compte responsable non supprimable');
  });

  it('affiche une erreur si le chargement échoue', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/profile/me`).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(component.loadError()).toBe(true);
    expect(text()).toContain('Impossible de charger votre profil');
  });
});
