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

/** Un giorno del planning con le sue séance (già ordinate dal server). */
type PlanningDay = {
  date: string;
  courses: CoachCourse[];
};

/**
 * Planning del coach (GET /course/mine): le sue séance raggruppate per giorno.
 * Il mockup aveva un calendario settimanale, ma non c'è un endpoint per settimana: uso una lista.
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

  /** Séance raggruppate per giorno, nell'ordine del server. */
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

  // ── Helper ──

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

  /** Colore dell'occupazione: pieno (rosso), quasi pieno (corallo), altrimenti verde. */
  placesClass(course: CoachCourse): string {
    return occupancyClass(course.confirmedCount, course.maxParticipants);
  }

  /** Le séance non OPEN (annullate, terminate) hanno un badge. */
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
