import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AdminLayout } from './admin-layout';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth.service';

describe('AdminLayout', () => {
  let fixture: ComponentFixture<AdminLayout>;
  let logout: ReturnType<typeof vi.fn>;
  /** Profil renvoyé par le faux AuthService ; modifiable AVANT la création du composant. */
  let profileValue: { firstName: string; lastName: string } | null;

  beforeEach(async () => {
    logout = vi.fn();
    profileValue = null;
    await TestBed.configureTestingModule({
      imports: [AdminLayout],
      providers: [
        provideRouter([]),
        // ensureProfile/profile : le bloc utilisateur de la sidebar affiche désormais le nom réel.
        {
          provide: AuthService,
          useValue: {
            logout,
            profile: () => profileValue,
            ensureProfile: () => of(profileValue),
          },
        },
      ],
    }).compileComponents();
  });

  /** Crée le composant après un éventuel réglage de `profileValue`. */
  function build(): void {
    fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
  }

  beforeEach(() => build());

  it('monte la sidebar avec toutes les entrées attendues', () => {
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.sidebar-nav a.nav-item'),
    );
    const hrefs = links.map((a) => a.getAttribute('href'));

    expect(hrefs).toEqual([
      '/admin/dashboard',
      '/admin/adherents',
      '/admin/chiens',
      '/admin/coachs',
      '/admin/seances',
      '/admin/reservations',
      '/admin/messagerie',
      '/admin/profil',
    ]);
  });

  it('affiche l’en-tête « Responsable du club »', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Responsable du club');
  });

  /**
   * Le bloc utilisateur affichait « Mon espace » en dur : l'application ne disait jamais qui était
   * connecté, sur chacun de ses écrans authentifiés, alors que /profile/me était déjà consommée ailleurs.
   */
  it('affiche le nom réel de l’utilisateur connecté', () => {
    profileValue = { firstName: 'Camille', lastName: 'Roux' };
    build();

    const name = (fixture.nativeElement as HTMLElement).querySelector('.sidebar-user .name');
    expect(name?.textContent?.trim()).toBe('Camille Roux');
  });

  it('se replie sur l’étiquette d’espace tant que le profil n’est pas connu', () => {
    const name = (fixture.nativeElement as HTMLElement).querySelector('.sidebar-user .name');
    expect(name?.textContent?.trim()).toBe('Mon espace');
  });

  it('déconnecte via AuthService puis renvoie à l’accueil', () => {
    const nav = vi
      .spyOn(TestBed.inject(Router), 'navigateByUrl')
      .mockImplementation(() => Promise.resolve(true));
    fixture.componentInstance.logout();

    expect(logout).toHaveBeenCalled();
    expect(nav).toHaveBeenCalledWith('/');
  });
});
