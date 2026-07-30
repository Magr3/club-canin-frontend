import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../core/auth.service';

/**
 * Guscio dell'area admin: sidebar sulla charte (maquette Admin/01_dashboard_admin) + router-outlet per
 * le pagine figlie. Protetto a livello di rotta da authGuard + roleGuard('ADMIN'). In 37a è attiva la
 * sola Dashboard (placeholder, 37b); le altre voci (Adhérents, Chiens, Coachs, Cours & Séances,
 * Réservations, Messagerie, Mon profil) esistono già nel menu e si agganciano alle rotte dei ticket
 * 37b–37k. I badge numerici della maquette dipendono da dati ancora assenti: fuori perimetro qui.
 */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
})
export class AdminLayout {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }
}
