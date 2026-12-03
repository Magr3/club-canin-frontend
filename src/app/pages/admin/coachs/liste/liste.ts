import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminCoachItem, CoachService } from '../../../../core/coach.service';
import {
  COACH_STATUS_CLASSES,
  COACH_STATUS_LABELS,
  coachInitials,
} from '../../../../core/coach-format';

/** Filtro: tutti o uno dei due stati. */
type StatusFilter = 'tous' | CoachStatus;

/** Lista coach per l'admin (GET /coach/list), con ricerca su nome/email e filtro per stato. */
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

  /** Coach filtrati per stato e ricerca. */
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

  // ── Helper ──

  initials(coach: AdminCoachItem): string {
    return coachInitials(coach.firstName, coach.lastName);
  }

  /** Colore dell'avatar, a rotazione su 5 colori. */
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
