import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReservationService } from '../../../core/reservation.service';
import { DogService } from '../../../core/dog.service';
import { MessagingService } from '../../../core/messaging.service';
import { formatTime, formatDayNumber, formatMonthShort, formatWeekday } from '../../../core/course-format';
import { avatarClassOf, formatConversationWhen, initialsOf } from '../../../core/messaging-format';
import { formatAge, isPuppy } from '../../../core/dog-age';

/**
 * Dashboard del socio (pagina dopo il login): prossime prenotazioni, i suoi cani, messaggi e link al catalogo.
 * Le sezioni si caricano separatamente: se una fallisce le altre si vedono lo stesso.
 */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly reservationService = inject(ReservationService);
  private readonly dogService = inject(DogService);
  private readonly messagingService = inject(MessagingService);

  readonly reservations = signal<Reservation[]>([]);
  readonly reservationsLoading = signal(true);
  readonly reservationsError = signal(false);
  readonly hasReservations = computed(() => this.reservations().length > 0);

  readonly dogs = signal<Dog[]>([]);
  readonly dogsLoading = signal(true);
  readonly dogsError = signal(false);
  readonly hasDogs = computed(() => this.dogs().length > 0);

  // Card "Mes messages": usa GET /thread e mostra solo le prime conversazioni.
  readonly threads = signal<ThreadSummary[]>([]);
  readonly threadsLoading = signal(true);
  readonly threadsError = signal(false);
  readonly hasThreads = computed(() => this.threads().length > 0);
  readonly topThreads = computed(() => this.threads().slice(0, 4));

  constructor() {
    this.loadUpcoming();
    this.loadDogs();
    this.loadThreads();
  }

  loadUpcoming(): void {
    this.reservationsLoading.set(true);
    this.reservationsError.set(false);
    this.reservationService.getUpcoming().subscribe({
      next: (list) => {
        this.reservations.set(list);
        this.reservationsLoading.set(false);
      },
      error: () => {
        this.reservationsError.set(true);
        this.reservationsLoading.set(false);
      },
    });
  }

  loadDogs(): void {
    this.dogsLoading.set(true);
    this.dogsError.set(false);
    this.dogService.getMyDogs().subscribe({
      next: (list) => {
        this.dogs.set(list);
        this.dogsLoading.set(false);
      },
      error: () => {
        this.dogsError.set(true);
        this.dogsLoading.set(false);
      },
    });
  }

  loadThreads(): void {
    this.threadsLoading.set(true);
    this.threadsError.set(false);
    this.messagingService.getThreads().subscribe({
      next: (list) => {
        this.threads.set(list);
        this.threadsLoading.set(false);
      },
      error: () => {
        this.threadsError.set(true);
        this.threadsLoading.set(false);
      },
    });
  }

  // ── Helper ──

  dayNumber(course: Course): string {
    return formatDayNumber(course.date);
  }

  monthShort(course: Course): string {
    return formatMonthShort(course.date);
  }

  /** Sottotitolo: giorno · orario · coach · cane. */
  subLine(reservation: Reservation): string {
    const course = reservation.course;
    const day = formatWeekday(course.date);
    const coach = `${course.coach.firstName} ${course.coach.lastName}`;
    return `${day} ${formatTime(course.startTime)} — ${formatTime(course.endTime)} · ${coach} · ${reservation.dog.name}`;
  }

  initial(dog: Dog): string {
    return dog.name.charAt(0).toUpperCase();
  }

  isPuppy(dog: Dog): boolean {
    return isPuppy(dog.ageInMonths);
  }

  ageLabel(dog: Dog): string {
    return formatAge(dog.ageInMonths);
  }

  // ── Helper messaggi ──

  threadInitials(thread: ThreadSummary): string {
    return initialsOf(thread.interlocutor.displayName);
  }

  threadAvatarClass(thread: ThreadSummary): string {
    return avatarClassOf(thread.interlocutor.role);
  }

  /** Sottotitolo: chi ha scritto l'ultimo messaggio + quando ("Vous · 14h30"). */
  threadSubLine(thread: ThreadSummary): string {
    const who = thread.lastMessageFromMe ? 'Vous' : thread.interlocutor.displayName;
    return `${who} · ${formatConversationWhen(thread.lastMessageAt)}`;
  }
}
