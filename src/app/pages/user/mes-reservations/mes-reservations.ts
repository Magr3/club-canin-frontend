import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { ReservationService } from '../../../core/reservation.service';
import { apiErrorMessage } from '../../../core/api-error';
import { formatTime, formatDayNumber, formatMonthShort, formatWeekday } from '../../../core/course-format';

/** Prenotazioni del socio loggato. "Annuler" non cancella la riga: la prenotazione passa a CANCELLED. */
@Component({
  selector: 'app-mes-reservations',
  imports: [RouterLink],
  templateUrl: './mes-reservations.html',
  styleUrl: './mes-reservations.scss',
})
export class MesReservations {
  private readonly reservationService = inject(ReservationService);
  private readonly router = inject(Router);

  readonly reservations = signal<Reservation[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  /** Errore dell'annullamento, mostrato così com'è. */
  readonly actionError = signal<string | null>(null);
  /** Prenotazione in corso di annullamento (per disattivare il bottone). */
  private readonly cancellingKey = signal<string | null>(null);
  /** Prenotazione di cui sto cercando il coach ("Contacter le coach"). */
  private readonly contactingKey = signal<string | null>(null);

  readonly hasReservations = computed(() => this.reservations().length > 0);

  constructor() {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.actionError.set(null);
    this.reservationService.getMine().subscribe({
      next: (list) => {
        this.reservations.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger vos réservations. Veuillez réessayer.');
        this.loading.set(false);
      },
    });
  }

  retry(): void {
    this.load();
  }

  cancel(reservation: Reservation): void {
    if (reservation.reservationStatus !== 'CONFIRMED') {
      return;
    }
    const { courseId, dogId } = reservation.id;
    if (this.isCancelling(reservation)) {
      return;
    }
    const label = reservation.course.courseType.name;
    if (!confirm(`Annuler votre réservation pour « ${label} » ? Cette action est difficilement réversible.`)) {
      return;
    }
    this.actionError.set(null);
    this.cancellingKey.set(this.keyOf(reservation));
    this.reservationService.cancel(courseId, dogId).subscribe({
      next: () => {
        // 204: aggiorno la riga senza ricaricare.
        this.reservations.update((list) =>
          list.map((r) =>
            this.keyOf(r) === this.keyOf(reservation)
              ? { ...r, reservationStatus: 'CANCELLED' }
              : r,
          ),
        );
        this.cancellingKey.set(null);
      },
      error: (err: HttpErrorResponse) => {
        this.cancellingKey.set(null);
        if (err.status === 401) {
          this.router.navigate(['/connexion'], { queryParams: { returnUrl: '/mes-reservations' } });
          return;
        }
        if (err.status === 403) {
          // 403: o la prenotazione non è sua o il socio è sospeso. Il server non dice quale,
          // quindi il messaggio le cita tutte e due (o mostro quello del server se c'è).
          this.actionError.set(
            apiErrorMessage(err.error) ??
              "L'annulation a été refusée. Si votre compte est suspendu, les annulations ne sont plus possibles.",
          );
          return;
        }
        // load() azzera actionError, quindi va chiamato PRIMA di impostare il messaggio.
        if (err.status === 404) {
          // La prenotazione non esiste più: ricarico la lista.
          this.load();
          this.actionError.set("Cette réservation n'existe plus.");
          return;
        }
        if (err.status === 409) {
          // Séance passata nel frattempo (409): mostro il messaggio del server.
          this.load();
          this.actionError.set(
            apiErrorMessage(err.error) ?? 'Cette séance est déjà passée : elle ne peut plus être annulée.',
          );
          return;
        }
        this.actionError.set("L'annulation a échoué. Veuillez réessayer.");
      },
    });
  }

  isCancelling(reservation: Reservation): boolean {
    return this.cancellingKey() === this.keyOf(reservation);
  }

  /**
   * "Contacter le coach": getMine() non ha il coach, quindi chiamo getDetail
   * e apro la messaggistica con il coach già selezionato.
   */
  contactCoach(reservation: Reservation): void {
    if (this.isContacting(reservation)) {
      return;
    }
    const { courseId, dogId } = reservation.id;
    this.actionError.set(null);
    this.contactingKey.set(this.keyOf(reservation));
    this.reservationService.getDetail(courseId, dogId).subscribe({
      next: (detail) => {
        this.contactingKey.set(null);
        const coach = detail.course.coach;
        const name = `${coach.firstName} ${coach.lastName}`;
        this.router.navigate(['/messagerie'], { queryParams: { compose: coach.id, name } });
      },
      error: (err: HttpErrorResponse) => {
        this.contactingKey.set(null);
        if (err.status === 401) {
          this.router.navigate(['/connexion'], { queryParams: { returnUrl: '/mes-reservations' } });
          return;
        }
        if (err.status === 404) {
          this.actionError.set("Cette réservation n'existe plus.");
          this.load();
          return;
        }
        this.actionError.set('Impossible de contacter le moniteur. Veuillez réessayer.');
      },
    });
  }

  isContacting(reservation: Reservation): boolean {
    return this.contactingKey() === this.keyOf(reservation);
  }

  private keyOf(reservation: Reservation): string {
    return `${reservation.id.courseId}-${reservation.id.dogId}`;
  }

  // ── Helper ──

  isConfirmed(reservation: Reservation): boolean {
    return reservation.reservationStatus === 'CONFIRMED';
  }

  /** Si può annullare solo una prenotazione CONFIRMED di una séance non ancora passata (oggi compreso). */
  isCancellable(reservation: Reservation): boolean {
    return this.isConfirmed(reservation) && reservation.course.date >= this.todayIso();
  }

  private todayIso(): string {
    return new Date().toLocaleDateString('en-CA');
  }

  statusLabel(reservation: Reservation): string {
    return reservation.reservationStatus === 'CONFIRMED' ? 'Confirmée' : 'Annulée';
  }

  dayNumber(course: Course): string {
    return formatDayNumber(course.date);
  }

  monthShort(course: Course): string {
    return formatMonthShort(course.date);
  }

  /** Sottotitolo: giorno · orario · cane. */
  subLine(reservation: Reservation): string {
    const course = reservation.course;
    const day = formatWeekday(course.date);
    return `${day} ${formatTime(course.startTime)} — ${formatTime(course.endTime)} · ${reservation.dog.name}`;
  }
}
