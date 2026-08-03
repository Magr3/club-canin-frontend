import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { UserLayout } from './user-layout';
import { AuthService } from '../../../core/auth.service';

describe('UserLayout', () => {
  let fixture: ComponentFixture<UserLayout>;
  let logout: ReturnType<typeof vi.fn>;
  /** Profil renvoyé par le faux AuthService ; modifiable AVANT la création du composant. */
  let profileValue: { firstName: string; lastName: string } | null;

  beforeEach(async () => {
    logout = vi.fn();
    profileValue = null;
    await TestBed.configureTestingModule({
      imports: [UserLayout],
      providers: [
        provideRouter([]),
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

  function build(): void {
    fixture = TestBed.createComponent(UserLayout);
    fixture.detectChanges();
  }

  beforeEach(() => build());

  /**
   * Le défaut : l'entrée « Cours disponibles » était un `<span class="disabled">` marqué « Bientôt »,
   * alors que la route /catalogue existait depuis longtemps et que la page était complète. Le chemin le
   * plus naturel du socio — « je veux réserver, je cherche le catalogue dans le menu » — butait dessus.
   */
  it('l’entrée « Cours disponibles » est un lien actif vers /catalogue', () => {
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.sidebar-nav a.nav-item'),
    );
    const hrefs = links.map((a) => a.getAttribute('href'));

    expect(hrefs).toEqual([
      '/mes-chiens',
      '/dashboard',
      '/catalogue',
      '/mes-reservations',
      '/messagerie',
      '/profil',
    ]);
  });

  it('aucune entrée de navigation n’est désactivée ni annoncée « Bientôt »', () => {
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('.sidebar-nav .nav-item.disabled').length).toBe(0);
    expect(root.textContent ?? '').not.toContain('Bientôt');
  });

  it('affiche le nom réel de l’utilisateur connecté', () => {
    profileValue = { firstName: 'Mario', lastName: 'Rossi' };
    build();

    const name = (fixture.nativeElement as HTMLElement).querySelector('.sidebar-user .name');
    expect(name?.textContent?.trim()).toBe('Mario Rossi');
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
