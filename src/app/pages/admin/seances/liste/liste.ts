import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  AdminCourseItem,
  AdminCourseTypeItem,
  CourseService,
} from '../../../../core/course.service';
import { apiErrorMessage } from '../../../../core/api-error';
import {
  ageLabel,
  courseStatusClass,
  courseStatusLabel,
  formatTime,
  formatWeekdayShort,
  occupancyClass,
  variantOf,
} from '../../../../core/course-format';

/** Filtri: Toutes / À venir / Passées / Complètes. */
type SeanceFilter = 'toutes' | 'avenir' | 'passees' | 'completes';

/** Card "Types de cours": il tipo + quante séance ha. */
type TypeCard = {
  type: AdminCourseTypeItem;
  variant: string;
  ageLabel: string;
  count: number;
};

/**
 * Lista séance per l'admin (passate e future) con in alto le card dei tipi di corso.
 * Il numero di séance per tipo lo calcolo dalla lista già scaricata.
 */
@Component({
  selector: 'app-admin-seances-liste',
  imports: [RouterLink],
  templateUrl: './liste.html',
  styleUrl: './liste.scss',
})
export class AdminSeancesListe {
  private readonly courseService = inject(CourseService);

  readonly courses = signal<AdminCourseItem[]>([]);
  readonly types = signal<AdminCourseTypeItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  readonly filter = signal<SeanceFilter>('toutes');
  readonly search = signal('');

  /** Séance del dialog di annullamento, o null se è chiuso. */
  readonly cancelTarget = signal<AdminCourseItem | null>(null);
  /** PUT in corso: blocca i bottoni. */
  readonly cancelling = signal(false);
  /** Prenotazioni annullate restituite dal PUT, o null prima. */
  readonly cancelResult = signal<number | null>(null);
  readonly cancelError = signal<string | null>(null);

  /** Oggi in ISO (YYYY-MM-DD) per confrontarlo come stringa con date. */
  private readonly today = new Date().toLocaleDateString('en-CA');

  readonly typeCards = computed<TypeCard[]>(() => {
    const counts = this.courses().reduce<Record<number, number>>((acc, c) => {
      acc[c.courseType.id] = (acc[c.courseType.id] ?? 0) + 1;
      return acc;
    }, {});
    return this.types().map((type) => ({
      type,
      variant: variantOf(type.name),
      ageLabel: ageLabel(type.ageMin, type.ageMax),
      count: counts[type.id] ?? 0,
    }));
  });

  /** Séance filtrate (l'ordine del server resta). */
  readonly filtered = computed<AdminCourseItem[]>(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.courses().filter((c) => {
      if (f === 'avenir' && c.date < this.today) return false;
      if (f === 'passees' && c.date >= this.today) return false;
      if (f === 'completes' && c.confirmedCount < c.maxParticipants) return false;
      if (q) {
        const haystack = `${c.courseType.name} ${c.coach.firstName} ${c.coach.lastName}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  });

  readonly hasCourses = computed(() => this.filtered().length > 0);

  /** Si può annullare solo se non è già annullata e non è passata. */
  isCancellable(course: AdminCourseItem): boolean {
    return course.courseStatus !== 'CANCELLED' && course.date >= this.today;
  }

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    forkJoin({
      courses: this.courseService.getAdminList(),
      types: this.courseService.getTypes(),
    }).subscribe({
      next: ({ courses, types }) => {
        this.courses.set(courses);
        this.types.set(types);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  setFilter(f: SeanceFilter): void {
    this.filter.set(f);
  }

  onSearch(value: string): void {
    this.search.set(value);
  }

  /** Apre il dialog: prima mostro quante prenotazioni verranno annullate (confirmedCount). */
  annuler(course: AdminCourseItem): void {
    this.cancelResult.set(null);
    this.cancelError.set(null);
    this.cancelTarget.set(course);
  }

  closeCancel(): void {
    this.cancelTarget.set(null);
    this.cancelResult.set(null);
    this.cancelError.set(null);
  }

  /**
   * PUT /course/{id} con CANCELLED. Se va bene mostro il numero vero di prenotazioni annullate
   * e aggiorno la riga. Con 409 (séance passata) mostro l'errore e non cambia niente.
   */
  confirmCancel(): void {
    const target = this.cancelTarget();
    if (target === null || this.cancelling()) {
      return;
    }
    this.cancelling.set(true);
    this.cancelError.set(null);
    this.courseService.cancelCourse(target).subscribe({
      next: (result) => {
        this.cancelling.set(false);
        this.cancelResult.set(result.cancelledReservations);
        // La séance diventa "Annulé" e l'occupazione va a 0.
        this.courses.update((list) =>
          list.map((c) =>
            c.id === target.id ? { ...c, courseStatus: 'CANCELLED', confirmedCount: 0 } : c,
          ),
        );
      },
      error: (err: HttpErrorResponse) => {
        this.cancelling.set(false);
        // Messaggio del server, o un testo di default.
        this.cancelError.set(
          err.status === 409
            ? (apiErrorMessage(err.error) ??
              `Annulation impossible : la séance #${target.id} est déjà passée.`)
            : "L'annulation a échoué. Veuillez réessayer.",
        );
      },
    });
  }

  // ── Helper ──

  /** "2026-03-29" → "Sam. 29 mars" */
  rowDate(course: AdminCourseItem): string {
    return formatWeekdayShort(course.date);
  }

  timeRange(course: AdminCourseItem): string {
    return `${formatTime(course.startTime)} — ${formatTime(course.endTime)}`;
  }

  places(course: AdminCourseItem): string {
    return `${course.confirmedCount}/${course.maxParticipants}`;
  }

  placesClass(course: AdminCourseItem): string {
    return occupancyClass(course.confirmedCount, course.maxParticipants);
  }

  coachName(course: AdminCourseItem): string {
    return `${course.coach.firstName} ${course.coach.lastName.charAt(0)}.`;
  }

  coachInitials(course: AdminCourseItem): string {
    return `${course.coach.firstName.charAt(0)}${course.coach.lastName.charAt(0)}`.toUpperCase();
  }

  statusLabel(course: AdminCourseItem): string {
    return courseStatusLabel(course.courseStatus);
  }

  statusClass(course: AdminCourseItem): string {
    return courseStatusClass(course.courseStatus);
  }

  typeVariant(course: AdminCourseItem): string {
    return variantOf(course.courseType.name);
  }
}
