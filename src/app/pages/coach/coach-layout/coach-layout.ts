import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../core/auth.service';

/**
 * Guscio dell'area coach: sidebar sulla charte (maquette 01_dashboard_coach) + router-outlet per le
 * pagine figlie. Protetto a livello di rotta da authGuard + roleGuard('COACH'). Tutte le voci sono
 * attive: dashboard, Planning/séance (21b), Messagerie e Mon profil (21c).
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

  /**
   * Nom de l'utilisateur connecté, pour le bloc de la sidebar. Se replie sur l'étiquette d'espace tant que
   * le profil n'est pas connu (premier rendu, ou /profile/me en échec) : la sidebar affichait « Mon espace »
   * en dur, donc l'application ne disait jamais qui était connecté, sur chaque écran authentifié.
   */
  readonly displayName = computed(() => {
    const p = this.auth.profile();
    return p ? `${p.firstName} ${p.lastName}` : 'Mon espace';
  });

  constructor() {
    // /profile/me est déjà consommée ailleurs (login, garde de rôle) : on s'assure seulement qu'elle l'a été.
    this.auth.ensureProfile().subscribe({ error: () => undefined });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }
}
