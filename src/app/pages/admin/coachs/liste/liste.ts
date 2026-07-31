import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminCoachItem, CoachService } from '../../../../core/coach.service';
import {
  COACH_STATUS_CLASSES,
  COACH_STATUS_LABELS,
  coachInitials,
} from '../../../../core/coach-format';

/** Filtre de la barre : «Tous» ou l'un des deux états réels (`CoachStatus`, jamais «En attente»). */
type StatusFilter = 'tous' | CoachStatus;

/**
 * Liste des coachs pour l'admin (maquette 06_coachs_liste), en lecture seule (37e). Rend les coachs de
 * GET /coach/list, avec le statut réel (`CoachStatus = ACTIVE / INACTIVE`, badge «Actif»/«Inactif»).
 *
 * Reinterpretazione VINCOLANTE (37e) : les «Spécialités» (le domaine ne modèle pas de relation Coach↔Skill)
 * et les statistiques («87 séances animées», «245 chiens suivis», «156 commentaires» — aucun endpoint
 * agrégé, aucune entité « commentaire ») de la maquette 06 sont **omises** : pas d'UI sans donnée derrière.
 *
 * «Ajouter» et «Modifier» ouvrent le formulaire (`/admin/coachs/nouveau`, `/:id/modifier`) ; la
 * désactivation (Retirer) et la suppression, dont l'issue dépend du planning (409 si séances à venir / FK),
 * se font depuis la fiche, où ce contexte est visible — pas d'ici (la liste n'a pas la donnée qui décide).
 */
@Component({
  selector: 'app-admin-coachs-liste',
  imports: [RouterLink],
  templateUrl: './liste.html',
  styleUrl: './liste.scss',
})
export class AdminCoachsListe {
  private readonly coachService = inject(CoachService);

  readonly coaches = signal<AdminCoachItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  readonly filter = signal<StatusFilter>('tous');
  readonly search = signal('');

  /** Coachs filtrés par le pill de statut et par la recherche (nom + email). */
  readonly filtered = computed<AdminCoachItem[]>(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.coaches().filter((c) => {
      if (f !== 'tous' && c.status !== f) return false;
      if (q) {
        const haystack = `${c.firstName} ${c.lastName} ${c.email}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  });

  readonly hasCoaches = computed(() => this.filtered().length > 0);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.coachService.getAdminList().subscribe({
      next: (coaches) => {
        this.coaches.set(coaches);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  setFilter(f: StatusFilter): void {
    this.filter.set(f);
  }

  onSearch(value: string): void {
    this.search.set(value);
  }

  // ── Helpers d'affichage ──

  initials(coach: AdminCoachItem): string {
    return coachInitials(coach.firstName, coach.lastName);
  }

  /** Variante couleur de l'avatar, cyclée sur 5 teintes comme la maquette (ua-1…ua-5). */
  avatarClass(index: number): string {
    return `ua-${(index % 5) + 1}`;
  }

  statusLabel(coach: AdminCoachItem): string {
    return COACH_STATUS_LABELS[coach.status];
  }

  statusClass(coach: AdminCoachItem): string {
    return COACH_STATUS_CLASSES[coach.status];
  }
}
