import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { formatAge } from '../../../core/dog-age';
import { formatDate, formatTime } from '../../../core/course-format';

/** Données transmises par la page de réservation via l'état de navigation (history.state). */
type ConfirmationState = {
  reservation: Reservation;
  item: CatalogueItem;
  dog: Dog | null;
};

/**
 * Page de confirmation affichée après une réservation réussie (201).
 * Les données proviennent de l'état de navigation (aucun appel réseau) : réservation créée,
 * séance (coach, type) et chien complet. En accès direct/rechargement l'état est absent → on
 * renvoie vers le catalogue. Langage visuel repris de Maquette/user/confirmation.html.
 */
@Component({
  selector: 'app-confirmation',
  imports: [RouterLink],
  templateUrl: './confirmation.html',
  styleUrl: './confirmation.scss',
})
export class Confirmation {
  private readonly router = inject(Router);

  readonly reservation = signal<Reservation | null>(null);
  readonly item = signal<CatalogueItem | null>(null);
  readonly dog = signal<Dog | null>(null);

  constructor() {
    const state = history.state as Partial<ConfirmationState>;
    if (!state?.reservation || !state?.item) {
      this.router.navigateByUrl('/catalogue');
      return;
    }
    this.reservation.set(state.reservation);
    this.item.set(state.item);
    this.dog.set(state.dog ?? null);
  }

  // ── Helpers d'affichage ──

  /** Référence lisible construite sur la clé composite (courseId, dogId). */
  reference(): string {
    const key = this.reservation()?.id;
    return key ? `#RES-${key.courseId}-${key.dogId}` : '';
  }

  coachName(): string {
    const c = this.item()?.coach;
    return c ? `${c.firstName} ${c.lastName}` : '';
  }

  coachInitials(): string {
    const c = this.item()?.coach;
    return c ? `${c.firstName.charAt(0)}${c.lastName.charAt(0)}`.toUpperCase() : '';
  }

  dogInitial(): string {
    return this.dog()?.name.charAt(0).toUpperCase() ?? '';
  }

  dogDetail(): string {
    const d = this.dog();
    return d ? `${d.breed.name} — ${formatAge(d.ageInMonths)}` : '';
  }

  readonly formatTime = formatTime;
  readonly formatDate = formatDate;

  /** Génère et télécharge un fichier .ics pour la séance réservée. */
  addToCalendar(): void {
    const course = this.item();
    const res = this.reservation();
    if (!course || !res) {
      return;
    }
    const stamp = (date: string, time: string) =>
      `${date.replace(/-/g, '')}T${time.replace(/:/g, '').slice(0, 6)}`;
    const summary = `${course.courseType.name} — Club Canin`;
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Club Canin//Reservation//FR',
      'BEGIN:VEVENT',
      `DTSTART:${stamp(course.date, course.startTime)}`,
      `DTEND:${stamp(course.date, course.endTime)}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:Coach ${this.coachName()} — Chien : ${this.dog()?.name ?? ''}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `club-canin-${res.id.courseId}-${res.id.dogId}.ics`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
}
