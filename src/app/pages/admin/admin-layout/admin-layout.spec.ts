import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AdminLayout } from './admin-layout';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth.service';

describe('AdminLayout', () => {
  let fixture: ComponentFixture<AdminLayout>;
  let logout: ReturnType<typeof vi.fn>;
  /** Profilo restituito dal finto AuthService; si può cambiare prima di creare il componente. */
  let profileValue: { firstName: string; lastName: string } | null;

  beforeEach(async () => {
    logout = vi.fn();
    profileValue = null;
    await TestBed.configureTestingModule({
      imports: [AdminLayout],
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

  /** Crea il componente (dopo aver impostato profileValue). */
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

  /** La sidebar mostra il nome dell'utente loggato. */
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
