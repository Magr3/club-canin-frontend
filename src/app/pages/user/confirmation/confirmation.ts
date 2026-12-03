import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { formatAge } from '../../../core/dog-age';
import { formatDate, formatTime } from '../../../core/course-format';

/** Dati passati dalla pagina di prenotazione tramite lo state del router (history.state). */
type ConfirmationState = {
  reservation: Reservation;
  item: CatalogueItem;
  dog: Dog | null;
};

/**
 * Pagina di conferma dopo una prenotazione riuscita. I dati arrivano dallo state del router, nessuna chiamata HTTP.
 * Se si ricarica la pagina lo state non c'è più e si torna al catalogo.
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

  // ── Helper ──

  /** Riferimento costruito dalla chiave (courseId, dogId). */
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

  /** Crea e scarica un file .ics per aggiungere la séance al calendario. */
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
