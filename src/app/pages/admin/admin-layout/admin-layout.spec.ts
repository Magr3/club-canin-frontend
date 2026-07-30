import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AdminLayout } from './admin-layout';
import { AuthService } from '../../../core/auth.service';

describe('AdminLayout', () => {
  let fixture: ComponentFixture<AdminLayout>;
  let logout: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    logout = vi.fn();
    await TestBed.configureTestingModule({
      imports: [AdminLayout],
      providers: [provideRouter([]), { provide: AuthService, useValue: { logout } }],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
  });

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

  it('déconnecte via AuthService puis renvoie à l’accueil', () => {
    const nav = vi
      .spyOn(TestBed.inject(Router), 'navigateByUrl')
      .mockImplementation(() => Promise.resolve(true));
    fixture.componentInstance.logout();

    expect(logout).toHaveBeenCalled();
    expect(nav).toHaveBeenCalledWith('/');
  });
});
