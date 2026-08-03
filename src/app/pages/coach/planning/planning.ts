import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CourseService, CoachCourse } from '../../../core/course.service';
import {
  courseStatusClass,
  courseStatusLabel,
  formatDate,
  formatDayNumber,
  formatMonthShort,
  formatTime,
  occupancyClass,
} from '../../../core/course-format';

/** Una giornata del planning : la data e le sue séance (già ordinate per ora dal server). */
type PlanningDay = {
  date: string;
  courses: CoachCourse[];
};

/**
 * Planning del coach (maquette 02_planning_coach), alimentato dal solo GET /course/mine (scoping dal token).
 * La maquette disegna una griglia calendario settimanale con navigazione : qui si rende invece l'elenco delle
 * proprie séance raggruppate per giornata — è ciò che i dati garantiscono (nessun endpoint di navigazione per
 * settimana, nessun «terrain»). Ogni séance è cliccabile → scheda séance (/coach/seance/:id), con l'occupazione
 * «X/Y inscrits» da confirmedCount/maxParticipants.
 */
@Component({
  selector: 'app-coach-planning',
  imports: [RouterLink],
  templateUrl: './planning.html',
  styleUrl: './planning.scss',
})
export class CoachPlanning {
  private readonly courseService = inject(CourseService);

  readonly courses = signal<CoachCourse[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  readonly hasCourses = computed(() => this.courses().length > 0);

  /** Séance raggruppate per giornata, preservando l'ordine crescente per data/ora del Contratto API. */
  readonly days = computed<PlanningDay[]>(() => {
    const byDate = new Map<string, CoachCourse[]>();
    for (const course of this.courses()) {
      const bucket = byDate.get(course.date);
      if (bucket) {
        bucket.push(course);
      } else {
        byDate.set(course.date, [course]);
      }
    }
    return [...byDate.entries()].map(([date, courses]) => ({ date, courses }));
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.courseService.getMine().subscribe({
      next: (list) => {
        this.courses.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  // ── Helpers d'affichage (langage visuel repris de la maquette 02_planning_coach) ──

  dayLabel(date: string): string {
    return formatDate(date);
  }

  dayNumber(course: CoachCourse): string {
    return formatDayNumber(course.date);
  }

  monthShort(course: CoachCourse): string {
    return formatMonthShort(course.date);
  }

  timeRange(course: CoachCourse): string {
    return `${formatTime(course.startTime)} — ${formatTime(course.endTime)}`;
  }

  places(course: CoachCourse): string {
    return `${course.confirmedCount}/${course.maxParticipants}`;
  }

  /** Classe couleur de l'occupation : complet (rouge), presque complet (corail), sinon vert. */
  placesClass(course: CoachCourse): string {
    return occupancyClass(course.confirmedCount, course.maxParticipants);
  }

  /** Une séance non-OPEN (annulée, terminée) doit se distinguer : sans cela elle passait pour une séance
   *  normale « 0/4 inscrits », visuellement identique à une séance simplement vide. */
  isNotOpen(course: CoachCourse): boolean {
    return course.courseStatus !== 'OPEN';
  }

  statusLabel(course: CoachCourse): string {
    return courseStatusLabel(course.courseStatus);
  }

  statusClass(course: CoachCourse): string {
    return courseStatusClass(course.courseStatus);
  }

}
