import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AdminReservationItem,
  ReservationService,
} from '../../../../core/reservation.service';
import { formatAge } from '../../../../core/dog-age';
import { formatTime, formatWeekdayShort, variantOf } from '../../../../core/course-format';

/**
 * Filtri: Toutes / À venir / Terminées / Annulées. Non c'è "En attente":
 * una prenotazione è confermata subito.
 */
type ReservationFilter = 'toutes' | 'avenir' | 'terminees' | 'annulees';

/**
 * Stato calcolato: nel backend ci sono solo CONFIRMED e CANCELLED.
 * "À venir" o "Terminée" dipende dalla data. Badge e filtro usano tutti e due derived().
 */
type DerivedStatus = 'avenir' | 'terminee' | 'annulee';

const STATUS_META: Record<DerivedStatus, { label: string; badge: string }> = {
  avenir: { label: 'Confirmée', badge: 'badge-confirmed' },
  terminee: { label: 'Terminée', badge: 'badge-done' },
  annulee: { label: 'Annulée', badge: 'badge-cancelled' },
};

/** Filtro -> stato calcolato ("toutes" = nessun filtro). */
const FILTER_TO_STATUS: Record<Exclude<ReservationFilter, 'toutes'>, DerivedStatus> = {
  avenir: 'avenir',
  terminees: 'terminee',
  annulees: 'annulee',
};

/** Lista prenotazioni per l'admin (GET /reservation/list), con filtri, ricerca ed export CSV. */
@Component({
  selector: 'app-admin-reservations-liste',
  imports: [RouterLink],
  templateUrl: './liste.html',
  styleUrl: './liste.scss',
})
export class AdminReservationsListe {
  private readonly reservationService = inject(ReservationService);

  readonly reservations = signal<AdminReservationItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  readonly filter = signal<ReservationFilter>('toutes');
  readonly search = signal('');

  /** Oggi in ISO (YYYY-MM-DD): si può confrontare come stringa con course.date. */
  private readonly today = new Date().toLocaleDateString('en-CA');

  /** Prenotazioni filtrate (l'ordine del server resta). */
  readonly filtered = computed<AdminReservationItem[]>(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.reservations().filter((r) => {
      if (f !== 'toutes' && this.derived(r) !== FILTER_TO_STATUS[f]) {
        return false;
      }
      if (q) {
        const haystack =
          `${r.owner.firstName} ${r.owner.lastName} ${r.dog.name} ${r.course.courseType.name}`.toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }
      return true;
    });
  });

  readonly hasRows = computed(() => this.filtered().length > 0);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.reservationService.getAdminList().subscribe({
      next: (list) => {
        this.reservations.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  setFilter(f: ReservationFilter): void {
    this.filter.set(f);
  }

  onSearch(value: string): void {
    this.search.set(value);
  }

  derived(r: AdminReservationItem): DerivedStatus {
    if (r.reservationStatus === 'CANCELLED') {
      return 'annulee';
    }
    return r.course.date < this.today ? 'terminee' : 'avenir';
  }

  // ── Helper ──

  ownerName(r: AdminReservationItem): string {
    return `${r.owner.firstName} ${r.owner.lastName}`;
  }

  ownerInitials(r: AdminReservationItem): string {
    return `${r.owner.firstName.charAt(0)}${r.owner.lastName.charAt(0)}`.toUpperCase();
  }

  /** "Nala (4 mois)" */
  dogLabel(r: AdminReservationItem): string {
    return `${r.dog.name} (${formatAge(r.dog.ageInMonths)})`;
  }

  courseVariant(r: AdminReservationItem): string {
    return variantOf(r.course.courseType.name);
  }

  /** "Sam. 29 mars 13h30" */
  rowDate(r: AdminReservationItem): string {
    return `${formatWeekdayShort(r.course.date)} ${formatTime(r.course.startTime)}`;
  }

  statusLabel(r: AdminReservationItem): string {
    return STATUS_META[this.derived(r)].label;
  }

  statusBadge(r: AdminReservationItem): string {
    return STATUS_META[this.derived(r)].badge;
  }

  /** Export CSV delle righe filtrate, fatto lato client. toCsv() è testabile, exportCsv() scarica il file. */
  toCsv(): string {
    const header = ['Propriétaire', 'Chien', 'Âge (mois)', 'Cours', 'Date', 'Heure', 'Statut'];
    const rows = this.filtered().map((r) => [
      this.ownerName(r),
      r.dog.name,
      String(r.dog.ageInMonths),
      r.course.courseType.name,
      r.course.date,
      // Nel CSV l'ora è HH:mm (più facile da reimportare).
      r.course.startTime.slice(0, 5),
      this.statusLabel(r),
    ]);
    return [header, ...rows]
      .map((cols) => cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
      .join('\n');
  }

  exportCsv(): void {
    const blob = new Blob([this.toCsv()], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'reservations.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
}
