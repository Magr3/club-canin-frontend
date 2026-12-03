import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../core/auth.service';

/** Layout dell'area admin: sidebar + router-outlet. Protetto da authGuard + roleGuard('ADMIN'). */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
})
export class AdminLayout {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Nome dell'utente per la sidebar; finché il profilo non è caricato mostra l'etichetta dell'area. */
  readonly displayName = computed(() => {
    const p = this.auth.profile();
    return p ? `${p.firstName} ${p.lastName}` : 'Mon espace';
  });

  constructor() {
    this.auth.ensureProfile().subscribe({ error: () => undefined });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }
}
