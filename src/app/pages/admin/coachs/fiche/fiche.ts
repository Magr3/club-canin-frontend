import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { apiErrorMessage } from '../../../../core/api-error';
import { AdminCoachDetail, CoachService } from '../../../../core/coach.service';
import { AdminCourseItem, CourseService } from '../../../../core/course.service';
import {
  COACH_STATUS_CLASSES,
  COACH_STATUS_LABELS,
  coachInitials,
} from '../../../../core/coach-format';
import {
  formatTime,
  formatWeekdayShort,
  occupancyClass as occupancyClassOf,
  variantOf,
} from '../../../../core/course-format';

/** Azioni sulla scheda coach: disattiva/riattiva (PUT con lo status) ed elimina (DELETE, 409 se ci sono FK). */
type ActionKind = 'deactivate' | 'reactivate' | 'delete';

/** Scheda di un coach per l'admin: dati da GET /coach/{id}, planning da GET /course/list?coachId=. */
@Component({
  selector: 'app-admin-coachs-fiche',
  imports: [RouterLink],
  templateUrl: './fiche.html',
  styleUrl: './fiche.scss',
})
export class AdminCoachsFiche {
  private readonly coachService = inject(CoachService);
  private readonly courseService = inject(CourseService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly coachId = Number(this.route.snapshot.paramMap.get('id'));

  readonly coach = signal<AdminCoachDetail | null>(null);
  readonly planning = signal<AdminCourseItem[]>([]);
  readonly loading = signal(true);
  /** Errore di caricamento (404); null se ok. */
  readonly loadError = signal<string | null>(null);

  // ── Dialog delle azioni ──
  // Azione del dialog aperto, o null se è chiuso.
  readonly actionTarget = signal<ActionKind | null>(null);
  /** Richiesta in corso: blocca i bottoni. */
  readonly submitting = signal(false);
  /** L'azione è andata a buon fine (per mostrare la conferma). */
  readonly actionDone = signal(false);
  readonly actionError = signal<string | null>(null);

  private readonly today = new Date().toLocaleDateString('en-CA');

  /** Séance future non annullate: finché ce ne sono, il coach non si può disattivare (il server dà 409). */
  readonly upcomingSeances = computed<AdminCourseItem[]>(() =>
    this.planning().filter((c) => c.date >= this.today && c.courseStatus !== 'CANCELLED'),
  );
  readonly hasUpcoming = computed(() => this.upcomingSeances().length > 0);

  /** Azioni disponibili in base allo stato attuale. */
  readonly canDeactivate = computed(() => this.coach()?.status === 'ACTIVE');
  readonly canReactivate = computed(() => this.coach()?.status === 'INACTIVE');

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      coach: this.coachService.getAdminDetail(this.coachId),
      // Se il planning non si carica mostro comunque i dati del coach.
      planning: this.courseService
        .getAdminList({ coachId: this.coachId })
        .pipe(catchError(() => of<AdminCourseItem[]>([]))),
    }).subscribe({
      next: ({ coach, planning }) => {
        this.coach.set(coach);
        this.planning.set(planning);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loadError.set(
          err.status === 404 ? 'Coach introuvable.' : 'Impossible de charger la fiche. Réessayez.',
        );
        this.loading.set(false);
      },
    });
  }

  // ── Helper coach ──

  fullName(): string {
    const c = this.coach();
    return c ? `${c.firstName} ${c.lastName}` : '';
  }

  initials(): string {
    const c = this.coach();
    return c ? coachInitials(c.firstName, c.lastName) : '';
  }

  statusLabel(): string {
    const c = this.coach();
    return c ? COACH_STATUS_LABELS[c.status] : '';
  }

  statusClass(): string {
    const c = this.coach();
    return c ? COACH_STATUS_CLASSES[c.status] : '';
  }

  /** Query params per aprire la messaggistica admin verso questo coach (compose = id, name = nome). */
  messageQuery(): Record<string, string> {
    const c = this.coach();
    return c ? { compose: String(c.id), name: this.fullName() } : {};
  }

  /** "2024-09-10" → "10 septembre 2024" */
  inscription(): string {
    const c = this.coach();
    if (!c) return '';
    return new Date(`${c.registrationDate.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  // ── Helper planning ──

  rowDate(course: AdminCourseItem): string {
    return `${formatWeekdayShort(course.date)} ${formatTime(course.startTime)}`;
  }

  typeVariant(course: AdminCourseItem): string {
    return variantOf(course.courseType.name);
  }

  occupancy(course: AdminCourseItem): string {
    return `${course.confirmedCount}/${course.maxParticipants}`;
  }

  occupancyClass(course: AdminCourseItem): string {
    return occupancyClassOf(course.confirmedCount, course.maxParticipants);
  }

  // ── Azioni (disattiva / riattiva / elimina) ──

  openAction(kind: ActionKind): void {
    // Il bottone è già disattivato nel template, ma controllo anche qui.
    if (kind === 'deactivate' && this.hasUpcoming()) {
      return;
    }
    this.actionDone.set(false);
    this.actionError.set(null);
    this.actionTarget.set(kind);
  }

  closeAction(): void {
    this.actionTarget.set(null);
    this.actionDone.set(false);
    this.actionError.set(null);
  }

  confirmLabel(): string {
    switch (this.actionTarget()) {
      case 'deactivate':
        return 'Retirer';
      case 'reactivate':
        return 'Réactiver';
      case 'delete':
        return 'Supprimer';
      default:
        return '';
    }
  }

  /**
   * Disattiva/riattiva: PUT /coach/{id} con il nuovo status (204), aggiorno il badge senza lasciare la pagina.
   * Elimina: DELETE /coach/{id} e torno alla lista; 409 se il coach è ancora referenziato.
   */
  confirmAction(): void {
    const kind = this.actionTarget();
    const c = this.coach();
    if (kind === null || c === null || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.actionError.set(null);

    if (kind === 'delete') {
      this.coachService.deleteCoach(c.id).subscribe({
        next: () => this.router.navigateByUrl('/admin/coachs'),
        error: (err: HttpErrorResponse) => {
          this.submitting.set(false);
          this.actionError.set(
            err.status === 409
              ? // Mostro il messaggio del server: il blocco può venire da una séance
                // o da una competenza validata da questo coach.
                `${apiErrorMessage(err.error) ?? 'Suppression impossible : ce coach est référencé par des données existantes.'} Désactivez-le plutôt (Inactif) pour conserver l'historique.`
              : 'La suppression a échoué. Veuillez réessayer.',
          );
        },
      });
      return;
    }

    const newStatus: CoachStatus = kind === 'deactivate' ? 'INACTIVE' : 'ACTIVE';
    this.coachService
      .updateCoach({
        id: c.id,
        firstName: c.firstName,
        lastName: c.lastName,
        phoneNumber: c.phoneNumber,
        status: newStatus,
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.actionDone.set(true);
          // Aggiorno lo stato: le azioni disponibili si ricalcolano (computed).
          this.coach.update((cur) => (cur ? { ...cur, status: newStatus } : cur));
        },
        error: (err: HttpErrorResponse) => {
          this.submitting.set(false);
          this.actionError.set(
            // Nel frattempo potrebbe essere stata aggiunta una séance futura: mostro il messaggio del server se c'è.
            err.status === 409 && kind === 'deactivate'
              ? (apiErrorMessage(err.error) ??
                'Désactivation impossible : ce coach a des séances à venir. Réassignez-les d’abord.')
              : "L'action a échoué. Veuillez réessayer.",
          );
        },
      });
  }
}
