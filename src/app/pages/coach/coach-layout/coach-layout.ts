import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../core/auth.service';

/**
 * Guscio dell'area coach: sidebar sulla charte (maquette 01_dashboard_coach) + router-outlet per le
 * pagine figlie. Protetto a livello di rotta da authGuard + roleGuard('COACH'). Le voci Planning /
 * Messagerie / Profil restano placeholder finché non arrivano le pagine (21b/21c), come per UserLayout.
 */
@Component({
  selector: 'app-coach-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './coach-layout.html',
  styleUrl: './coach-layout.scss',
})
export class CoachLayout {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }
}
