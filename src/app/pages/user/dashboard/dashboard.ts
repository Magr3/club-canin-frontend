import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReservationService } from '../../../core/reservation.service';
import { DogService } from '../../../core/dog.service';
import { formatTime, formatDayNumber, formatMonthShort, formatWeekday } from '../../../core/course-format';
import { formatAge, isPuppy } from '../../../core/dog-age';

/**
 * Tableau de bord du propriétaire : destination post-connexion de l'espace réservé. En un coup d'œil,
 * les « prochaines réservations » (futures, confirmées, via ReservationService.getUpcoming()),
 * « mes chiens » (DogService.getMyDogs(), ticket 03) et un CTA vers le catalogue.
 *
 * Les deux sections se chargent indépendamment : l'échec de l'une n'efface pas l'autre.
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

  readonly reservations = signal<Reservation[]>([]);
  readonly reservationsLoading = signal(true);
  readonly reservationsError = signal(false);
  readonly hasReservations = computed(() => this.reservations().length > 0);

  readonly dogs = signal<Dog[]>([]);
  readonly dogsLoading = signal(true);
  readonly dogsError = signal(false);
  readonly hasDogs = computed(() => this.dogs().length > 0);

  constructor() {
    this.loadUpcoming();
    this.loadDogs();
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

  // ── Helpers d'affichage (langage visuel repris de Maquette/user/dashboard.html) ──

  dayNumber(course: Course): string {
    return formatDayNumber(course.date);
  }

  monthShort(course: Course): string {
    return formatMonthShort(course.date);
  }

  /** Sous-titre d'une réservation : jour · horaire · coach · chien. */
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
}
