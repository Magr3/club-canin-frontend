import { Component, computed, inject, signal } from '@angular/core';
import { CourseService, CoachCourse } from '../../../core/course.service';
import {
  courseStatusClass,
  courseStatusLabel,
  formatDayNumber,
  formatMonthShort,
  formatWeekday,
  formatTime,
  occupancyClass,
} from '../../../core/course-format';

/**
 * Dashboard del coach (pagina dopo il login), tutto da GET /course/mine:
 * prossima séance, riepilogo della settimana e lista delle séance.
 */
@Component({
  selector: 'app-coach-dashboard',
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class CoachDashboard {
  private readonly courseService = inject(CourseService);

  readonly courses = signal<CoachCourse[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  /**
   * Séance future per la lista. Il server le ordina ma non filtra le passate, lo faccio qui.
   * Le annullate restano in lista con il badge.
   */
  readonly upcoming = computed(() => {
    const today = this.toIso(new Date());
    return this.courses().filter((c) => c.date >= today);
  });
  readonly hasUpcoming = computed(() => this.upcoming().length > 0);
  /** Prossima séance: la prima futura che non è annullata. */
  readonly nextSession = computed<CoachCourse | null>(
    () => this.upcoming().find((c) => c.courseStatus !== 'CANCELLED') ?? null,
  );

  /** Séance della settimana (lun-dom) per il riepilogo, senza le annullate. */
  readonly weekCourses = computed(() => {
    const [from, to] = this.weekBounds();
    return this.courses().filter(
      (c) => c.date >= from && c.date <= to && c.courseStatus !== 'CANCELLED',
    );
  });
  readonly weekCount = computed(() => this.weekCourses().length);
  readonly weekInscrits = computed(() =>
    this.weekCourses().reduce((sum, c) => sum + c.confirmedCount, 0),
  );
  readonly weekRemplissage = computed(() => {
    const capacity = this.weekCourses().reduce((sum, c) => sum + c.maxParticipants, 0);
    if (capacity === 0) {
      return 0;
    }
    return Math.round((this.weekInscrits() / capacity) * 100);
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

  dayNumber(course: CoachCourse): string {
    return formatDayNumber(course.date);
  }

  monthShort(course: CoachCourse): string {
    return formatMonthShort(course.date);
  }

  /** Sottotitolo: giorno · orario. */
  subLine(course: CoachCourse): string {
    return `${formatWeekday(course.date)} ${formatTime(course.startTime)} — ${formatTime(course.endTime)}`;
  }

  places(course: CoachCourse): string {
    return `${course.confirmedCount}/${course.maxParticipants}`;
  }

  /** Colore dell'occupazione: pieno (rosso), quasi pieno (corallo), altrimenti verde. */
  placesClass(course: CoachCourse): string {
    return occupancyClass(course.confirmedCount, course.maxParticipants);
  }

  fillPercent(course: CoachCourse): number {
    if (course.maxParticipants === 0) {
      return 0;
    }
    return Math.min(100, Math.round((course.confirmedCount / course.maxParticipants) * 100));
  }

  /** Lunedì e domenica della settimana corrente (ISO). */
  private weekBounds(): [string, string] {
    const now = new Date();
    const offset = (now.getDay() + 6) % 7; // lunedì = 0
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(now.getDate() - offset);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return [this.toIso(monday), this.toIso(sunday)];
  }

  private toIso(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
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
