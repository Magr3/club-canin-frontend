import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  AdminCourseItem,
  AdminCourseTypeItem,
  CourseService,
} from '../../../../core/course.service';
import { formatTime, occupancyClass, variantOf } from '../../../../core/course-format';

/** I quattro filtri della barra (maq 04) : «Toutes / À venir / Passées / Complètes». */
type SeanceFilter = 'toutes' | 'avenir' | 'passees' | 'completes';

/** Una card «Types de cours» : il type + il conteggio séance derivato client-side dalla lista. */
type TypeCard = {
  type: AdminCourseTypeItem;
  variant: string;
  ageLabel: string;
  count: number;
};

// Esaustivo su CourseStatus (models/enums.d.ts, allineato all'enum backend dopo ADR-0004): niente FULL —
// la pienezza è un fatto derivato dall'occupazione, non uno stato. Tipizzare sull'unione completa rende
// ogni stato non gestito un errore di compilazione.
const STATUS_LABELS: Record<CourseStatus, string> = {
  OPEN: 'Ouvert',
  COMPLETED: 'Terminé',
  CANCELLED: 'Annulé',
};

const STATUS_CLASSES: Record<CourseStatus, string> = {
  OPEN: 'badge-open',
  COMPLETED: 'badge-done',
  CANCELLED: 'badge-cancelled',
};

/**
 * Lista delle séance dell'admin (maquette 04_cours_seances_liste). Vista di gestione con storico :
 * rende séance passate e future da GET /course/list, con le card «Types de cours» in cima
 * (GET /course-type/list). Il conteggio séance per type è derivato client-side dalla lista già
 * scaricata (un reduce), non da un campo backend : è un numero derivabile, evitiamo una seconda
 * sorgente per lo stesso valore (⚠️ vale finché la lista non è paginata).
 *
 * Filtri client-side : «À venir/Passées» per confronto di `date` con oggi, «Complètes» per occupazione
 * piena, più una ricerca su type e coach. Il badge di stato riflette il campo reale `courseStatus`.
 * «Nouveau type de cours» è fuori scope (CRUD referenziale = D5, manca la maquette) : reso disattivato.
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

  /** Oggi in formato ISO (YYYY-MM-DD), per il confronto lessicografico con `date`. */
  private readonly today = new Date().toLocaleDateString('en-CA');

  /** Card «Types de cours» : ogni type con la sua variante colore e il conteggio séance derivato. */
  readonly typeCards = computed<TypeCard[]>(() => {
    const counts = this.courses().reduce<Record<number, number>>((acc, c) => {
      acc[c.courseType.id] = (acc[c.courseType.id] ?? 0) + 1;
      return acc;
    }, {});
    return this.types().map((type) => ({
      type,
      variant: variantOf(type.name),
      ageLabel: this.ageLabel(type),
      count: counts[type.id] ?? 0,
    }));
  });

  /** Séance filtrate dai pill + dalla ricerca (l'ordine decrescente del server è preservato). */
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

  /**
   * Azione «Annuler» di una riga : il flusso di conferma con cascata (dialog + PUT /course/{id}) è il
   * deliverable del ticket 37h, che si aggancia qui. Seam volutamente vuoto in 37f (lista sola lettura).
   */
  annuler(_course: AdminCourseItem): void {}

  // ── Helpers d'affichage (langage visuel repris de la maquette 04) ──

  /** Tranche d'âge : «6 – 24 mois», oppure «6 mois et plus» quando `ageMax` è null. */
  private ageLabel(type: AdminCourseTypeItem): string {
    return type.ageMax === null
      ? `${type.ageMin} mois et plus`
      : `${type.ageMin} – ${type.ageMax} mois`;
  }

  /** "2026-03-29" → "Sam. 29 mars" (jour abrégé + jour + mois, sans année, comme la maquette). */
  rowDate(course: AdminCourseItem): string {
    const d = new Date(`${course.date}T00:00:00`).toLocaleDateString('fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
    });
    return d.charAt(0).toUpperCase() + d.slice(1);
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
    return STATUS_LABELS[course.courseStatus];
  }

  statusClass(course: AdminCourseItem): string {
    return STATUS_CLASSES[course.courseStatus];
  }

  typeVariant(course: AdminCourseItem): string {
    return variantOf(course.courseType.name);
  }
}
