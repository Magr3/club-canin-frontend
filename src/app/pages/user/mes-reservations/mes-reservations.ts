import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { ReservationService } from '../../../core/reservation.service';
import { formatTime, formatDayNumber, formatMonthShort, formatWeekday } from '../../../core/course-format';

/**
 * Liste des réservations du propriétaire connecté (tous statuts), avec l'action « Annuler »
 * sur les seules réservations CONFIRMED. Annuler ne supprime pas la ligne : elle passe à
 * CANCELLED et s'affiche « Annulée ». La transition est reflétée en place, sans recharger la page.
 * Données via ReservationService.getMine() ; annulation via cancel() (POST .../cancel, 204).
 */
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
  /** Message d'échec d'une annulation (403/404/générique), affiché tel quel. */
  readonly actionError = signal<string | null>(null);
  /** Clé de la réservation en cours d'annulation, pour désactiver son bouton. */
  private readonly cancellingKey = signal<string | null>(null);
  /** Clé de la réservation dont on résout le moniteur (scorciatoia « Contacter le coach »). */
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
        // 204 : la réservation existe toujours mais est désormais CANCELLED. On reflète l'état
        // en place (pas de rechargement) ; le catalogue recomptera les places libres à sa prochaine
        // lecture (les places occupées ne comptent que les CONFIRMED).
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
          this.actionError.set("Cette réservation ne vous appartient pas.");
          return;
        }
        if (err.status === 404) {
          // La réservation n'existe plus côté serveur : on recharge pour resynchroniser la liste.
          this.actionError.set("Cette réservation n'existe plus.");
          this.load();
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
   * Scorciatoia « Contacter le coach » (08b) : le payload de getMine() n'expose pas le coach, on lit
   * donc le détail (getDetail → course.coach.id) puis on ouvre la messagerie en mode composition, le
   * moniteur pré-sélectionné. Le 1er message y créera le fil. On gère le 403 côté messagerie.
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

  // ── Helpers d'affichage (langage visuel repris de Maquette/user/dashboard.html) ──

  isConfirmed(reservation: Reservation): boolean {
    return reservation.reservationStatus === 'CONFIRMED';
  }

  /** Pastille d'état : uniquement les deux statuts réels du domaine (CONFIRMED | CANCELLED). */
  statusLabel(reservation: Reservation): string {
    return reservation.reservationStatus === 'CONFIRMED' ? 'Confirmée' : 'Annulée';
  }

  dayNumber(course: Course): string {
    return formatDayNumber(course.date);
  }

  monthShort(course: Course): string {
    return formatMonthShort(course.date);
  }

  /** Sous-titre : jour · horaire · chien. Le contrat n'expose pas le coach dans la séance réduite. */
  subLine(reservation: Reservation): string {
    const course = reservation.course;
    const day = formatWeekday(course.date);
    return `${day} ${formatTime(course.startTime)} — ${formatTime(course.endTime)} · ${reservation.dog.name}`;
  }
}
