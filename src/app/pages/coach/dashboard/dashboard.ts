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
 * Tableau de bord du coach (maquette 01_dashboard_coach), destination post-connexion d'un COACH.
 * Alimenté par le seul GET /course/mine (planning scoped par le token) : prochaine séance + résumé de
 * la semaine + liste des séances.
 *
 * Les cartes « participants » / « commentaires » de la maquette ne sont pas rendues ici, mais pour deux
 * raisons différentes (49, blocco C — elles n'étaient plus « des endpoints ultérieurs ») : les
 * **participants** existent depuis le ticket 19 (GET /course/&#123;id&#125;/participants) et vivent sur
 * la fiche séance du 21b, atteinte depuis le planning — un chiffre par séance ne se recopie pas sur le
 * tableau de bord ; les **commentaires**, eux, n'existent pas du tout et n'arriveront pas : le retour du
 * coach EST un `AcquiredSkill` (ADR-0005), pas un texte libre.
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
   * Séances à venir (date ≥ aujourd'hui), pour **la liste** du tableau de bord. Le Contrat API garantit
   * l'ordre croissant par date/heure mais PAS le filtre sur le futur : on filtre ici pour ne pas
   * présenter une séance passée comme « prochaine ». L'ordre du serveur est conservé.
   *
   * Les séances annulées **restent dans la liste**, avec leur badge : c'est le point du 49/A11 — une
   * séance annulée qu'on cache ressemble à une séance qui n'a jamais existé, et le coach a besoin de
   * savoir qu'elle est tombée. Ce qu'elle ne fait plus, c'est *compter* (voir `weekCourses`, et
   * `nextSession` juste dessous).
   */
  readonly upcoming = computed(() => {
    const today = this.toIso(new Date());
    return this.courses().filter((c) => c.date >= today);
  });
  readonly hasUpcoming = computed(() => this.upcoming().length > 0);
  /**
   * Prochaine séance : la première séance à venir **qui a lieu**, les annulées écartées (ticket 50).
   *
   * « Prochaine séance » est la même question que « cette semaine » posée sur un autre horizon, et une
   * séance annulée n'a pas lieu — elle n'est donc pas la prochaine séance du coach. Deux compteurs
   * voisins du même tableau de bord avec deux définitions de « séance » se contredisent à l'œil nu.
   * C'est déjà la définition que retient l'admin sur la fiche coach (`admin/coachs/fiche.ts`, séances
   * à venir hors annulées) et `seancesSemaine` du 36 (« *les séances `CANCELLED` exclues (n'ont pas
   * lieu)* »).
   *
   * On filtre ici plutôt que dans `upcoming` parce que les deux usages diffèrent : la liste montre,
   * ce bloc **désigne**.
   */
  readonly nextSession = computed<CoachCourse | null>(
    () => this.upcoming().find((c) => c.courseStatus !== 'CANCELLED') ?? null,
  );

  /**
   * Séances de la semaine courante (lun→dim), pour le résumé « Cette semaine ». Les séances
   * **annulées sont exclues** : elles n'ont pas lieu, donc elles ne se comptent pas, ne portent pas
   * d'inscrits et n'occupent aucune place au dénominateur du taux de remplissage.
   *
   * C'est la définition qu'emploie déjà `seancesSemaine` côté admin (ticket 36, « *les séances
   * `CANCELLED` exclues (n'ont pas lieu)* ») et la fiche coach de l'admin (37e). Sans le filtre, une
   * séance annulée gonflait « Séances prévues » et **diluait** le taux de remplissage avec des places
   * qui n'existent plus — 1/12 au lieu de 1/8 sur le jeu d'essai.
   *
   * Le filtre ne vaut que pour **les compteurs** : la liste plus bas continue de montrer la séance
   * annulée avec son badge (c'est le point du 49/A11 — une séance annulée qui ressemble à une séance
   * vide est pire que pas de séance du tout).
   */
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

  // ── Helpers d'affichage (langage visuel repris de Maquette/coach/01_dashboard_coach.html) ──

  dayNumber(course: CoachCourse): string {
    return formatDayNumber(course.date);
  }

  monthShort(course: CoachCourse): string {
    return formatMonthShort(course.date);
  }

  /** Sous-titre d'une séance : jour · horaire. */
  subLine(course: CoachCourse): string {
    return `${formatWeekday(course.date)} ${formatTime(course.startTime)} — ${formatTime(course.endTime)}`;
  }

  places(course: CoachCourse): string {
    return `${course.confirmedCount}/${course.maxParticipants}`;
  }

  /** Classe couleur de l'occupation : complet (rouge), presque complet (corail), sinon vert. */
  placesClass(course: CoachCourse): string {
    return occupancyClass(course.confirmedCount, course.maxParticipants);
  }

  /** Largeur de la barre d'occupation, en %. */
  fillPercent(course: CoachCourse): number {
    if (course.maxParticipants === 0) {
      return 0;
    }
    return Math.min(100, Math.round((course.confirmedCount / course.maxParticipants) * 100));
  }

  /** Bornes ISO (lundi, dimanche) de la semaine courante. */
  private weekBounds(): [string, string] {
    const now = new Date();
    const offset = (now.getDay() + 6) % 7; // lundi = 0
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
