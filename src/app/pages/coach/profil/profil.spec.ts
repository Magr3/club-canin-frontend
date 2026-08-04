import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CoachProfil } from './profil';
import { ProfileResponse } from '../../../core/profile.service';
import { environment } from '../../../../environments/environment';

const api = environment.apiUrl;

/** Profil conforme au Contrat API 17 (ProfileResponse : `role`, jamais `status`/`memberStatus`). */
const profile = (overrides: Partial<ProfileResponse> = {}): ProfileResponse => ({
  id: 9,
  firstName: 'Marie',
  lastName: 'Dupont',
  email: 'coach@club.fr',
  phoneNumber: '0698765432',
  photo: 'marie.png',
  registrationDate: '2024-09-10',
  isAdmin: false,
  role: 'COACH',
  ...overrides,
});

describe('CoachProfil', () => {
  let fixture: ComponentFixture<CoachProfil>;
  let component: CoachProfil;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CoachProfil],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(CoachProfil);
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

  it('charge et affiche les données du profil (rôle + date en français)', () => {
    fixture.detectChanges();
    flushMe(profile());

    expect(component).toBeTruthy();
    expect(text()).toContain('Marie Dupont');
    expect(text()).toContain('Coach / Monitrice');
    expect(text()).toContain("Membre de l'équipe depuis le 10 septembre 2024");
    const firstName = fixture.nativeElement.querySelector('#firstName') as HTMLInputElement;
    expect(firstName.value).toBe('Marie');
  });

  it("l'email est en lecture seule (input disabled)", () => {
    fixture.detectChanges();
    flushMe(profile());

    const email = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    expect(email.disabled).toBe(true);
    expect(email.value).toBe('coach@club.fr');
  });

  it('coach INACTIVE côté BE : aucun bandeau de lecture seule, formulaire éditable', () => {
    // ProfileResponse n'expose pas le statut : le coach n'a pas de cas « SUSPENDED » (asymétrie
    // assumée vs profil membre 13b). Le form est toujours actif et le bouton d'enregistrement présent.
    fixture.detectChanges();
    flushMe(profile());

    expect(fixture.nativeElement.querySelector('.banner-suspended')).toBeNull();
    expect(component.form.enabled).toBe(true);
    expect((fixture.nativeElement.querySelector('#firstName') as HTMLInputElement).disabled).toBe(false);
    expect(fixture.nativeElement.querySelector('.btn-primary')).not.toBeNull();
  });

  it('enregistre via PUT avec les 4 champs autorisés puis ré-exécute GET', () => {
    fixture.detectChanges();
    flushMe(profile());

    component.form.controls.firstName.setValue('Jeanne');
    component.form.controls.lastName.setValue('Bernard');
    component.form.controls.phoneNumber.setValue('0611111111');
    component.form.controls.photo.setValue('jeanne.png');
    component.submit();

    const put = httpMock.expectOne(`${api}/profile/me`);
    expect(put.request.method).toBe('PUT');
    // Le form n'envoie QUE firstName/lastName/phoneNumber/photo.
    expect(Object.keys(put.request.body).sort()).toEqual(['firstName', 'lastName', 'phoneNumber', 'photo']);
    expect(put.request.body).toEqual({
      firstName: 'Jeanne',
      lastName: 'Bernard',
      phoneNumber: '0611111111',
      photo: 'jeanne.png',
    });
    put.flush(null, { status: 204, statusText: 'No Content' });

    // Ré-GET après le PUT pour rafraîchir l'affichage — et, depuis le ticket 50, un second sur le
    // même endpoint pour ré-alimenter le cache d'AuthService que lit la sidebar (49/A10) : sans lui
    // le nom d'AVANT survivait sur tout écran authentifié. Deux appels, une seule source : le serveur.
    const reGets = httpMock.match(`${api}/profile/me`);
    expect(reGets.length).toBe(2);
    reGets.forEach((r) => r.flush(profile({ firstName: 'Jeanne', lastName: 'Bernard' })));
    fixture.detectChanges();
    expect(text()).toContain('Jeanne Bernard');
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

  it('affiche une erreur si le chargement échoue', () => {
    fixture.detectChanges();
    httpMock.expectOne(`${api}/profile/me`).flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(component.loadError()).toBe(true);
    expect(text()).toContain('Impossible de charger votre profil');
  });
});
