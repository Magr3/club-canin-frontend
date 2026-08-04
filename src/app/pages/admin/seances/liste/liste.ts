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

/** I quattro filtri della barra (maq 04) : «Toutes / À venir / Passées / Complètes». */
type SeanceFilter = 'toutes' | 'avenir' | 'passees' | 'completes';

/** Una card «Types de cours» : il type + il conteggio séance derivato client-side dalla lista. */
type TypeCard = {
  type: AdminCourseTypeItem;
  variant: string;
  ageLabel: string;
  count: number;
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

  /** Séance ciblée par le flux d'annulation (dialog ouvert), ou `null` (dialog fermé). */
  readonly cancelTarget = signal<AdminCourseItem | null>(null);
  /** PUT d'annulation en vol : verrouille les boutons du dialog. */
  readonly cancelling = signal(false);
  /** Riscontro reale (dal 30) : le prenotazioni annullate a cascata restituite dal PUT, o `null` avant. */
  readonly cancelResult = signal<number | null>(null);
  /** Message d'échec de l'annulation (409 séance passée, ou erreur générique). */
  readonly cancelError = signal<string | null>(null);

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
      ageLabel: ageLabel(type.ageMin, type.ageMax),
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

  /**
   * Une séance est-elle encore annulable ? Non si elle est DÉJÀ annulée, non si elle est PASSÉE.
   *
   * Le bouton « Annuler » était proposé sur chaque ligne, y compris ces deux cas. Sur une séance passée
   * le backend refuse (409) — mais l'admin ne l'apprenait qu'APRÈS avoir confirmé dans la modale ; sur une
   * séance déjà CANCELLED la confirmation « réussissait » en annonçant « 0 réservation annulée », un
   * compte rendu qui n'a aucun sens. La liste a déjà les deux données (`date`, `courseStatus`) pour ne pas
   * l'offrir : c'est exactement ce que fait la fiche coach, qui anticipe son propre 409 au lieu de le subir.
   */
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

  /**
   * Azione «Annuler» di una riga : apre il dialog di conferma con cascata (ticket 37h). Mostra prima
   * l'impatto (`confirmedCount` della séance, dal 34) e conferma solo dopo. Reset dell'esito/errore d'una
   * eventuale annulation précédente.
   */
  annuler(course: AdminCourseItem): void {
    this.cancelResult.set(null);
    this.cancelError.set(null);
    this.cancelTarget.set(course);
  }

  /** Ferme le dialog d'annulation (renonciation avant confirmation, ou après avoir lu le riscontro/erreur). */
  closeCancel(): void {
    this.cancelTarget.set(null);
    this.cancelResult.set(null);
    this.cancelError.set(null);
  }

  /**
   * Confirme l'annulation : `PUT /course/{id}` avec `CANCELLED` (cascade du 30). En 200 on affiche le riscontro
   * **réel** (`cancelledReservations`, pas le `confirmedCount` de la preview) et on met la ligne à jour sur place
   * (statut «Annulé», occupation vidée) — sans naviguer. En 409 (séance déjà passée) on montre le message dédié
   * et rien ne change.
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
        // La séance passe «Annulé» et son occupation est vidée (les CONFIRMED sont désormais CANCELLED).
        this.courses.update((list) =>
          list.map((c) =>
            c.id === target.id ? { ...c, courseStatus: 'CANCELLED', confirmedCount: 0 } : c,
          ),
        );
      },
      error: (err: HttpErrorResponse) => {
        this.cancelling.set(false);
        // Sur 409 (séance passée) on affiche le message dédié du backend (ApiError), avec repli local si absent.
        this.cancelError.set(
          err.status === 409
            ? (apiErrorMessage(err.error) ??
              `Annulation impossible : la séance #${target.id} est déjà passée.`)
            : "L'annulation a échoué. Veuillez réessayer.",
        );
      },
    });
  }

  // ── Helpers d'affichage (langage visuel repris de la maquette 04) ──

  /** "2026-03-29" → "Sam. 29 mars" (jour abrégé + jour + mois, sans année, comme la maquette). */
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
