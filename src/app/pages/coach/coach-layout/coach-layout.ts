import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../core/auth.service';

/** Layout dell'area coach: sidebar + router-outlet. Protetto da authGuard + roleGuard('COACH'). */
@Component({
  selector: 'app-coach-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './coach-layout.html',
  styleUrl: './coach-layout.scss',
})
export class CoachLayout {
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
