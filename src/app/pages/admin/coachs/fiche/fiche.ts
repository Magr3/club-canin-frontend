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

/**
 * Les trois actions de gestion depuis la fiche (37e). `deactivate`/`reactivate` sont la transition d'état
 * `CoachStatus` (ACTIVE↔INACTIVE) via PUT ; `delete` est physique (409 si FK). La sanction du membre
 * (SUSPENDED/BANNED) n'existe PAS pour un coach.
 */
type ActionKind = 'deactivate' | 'reactivate' | 'delete';

/**
 * Fiche détail d'un coach pour l'admin (maquette 06b_coach_fiche_detail), 37e. Coordonnées de
 * GET /coach/{id} + «Planning de la semaine» de GET /course/list?coachId (ticket 34) — le planning n'est
 * pas dans le graphe du coach.
 *
 * Reinterpretazione VINCOLANTE (37e) : «Spécialités» (pas de relation Coach↔Skill dans le domaine),
 * statistiques («87 séances animées», «245 chiens suivis», «156 commentaires») et «Derniers commentaires»
 * (le feedback est `AcquiredSkill`, pas un « commentaire ») sont **omis** : aucune UI sans donnée derrière.
 *
 * Le coach est la ressource primaire : son 404 rend un message. Le planning est tolérant (un échec → section
 * vide) pour ne pas masquer les coordonnées.
 *
 * ── Anticipation du 409 (désactivation) ──
 * La désactivation `ACTIVE→INACTIVE` est refusée (409, ticket 16) si le coach a des **séances à venir** : il
 * faut d'abord les réassigner. Cette donnée EST le planning affiché ici. On la **précède** : si le coach a
 * des séances à venir, le bouton «Retirer» est **désactivé** avec l'explication, plutôt que de laisser
 * l'admin confirmer pour se prendre un refus qu'il ne comprendrait qu'en revenant lire le planning. Même
 * distinction préventif/consuntivo que la fiche adhérent (37d) et l'annulation séance (37h). Le handler 409
 * reste néanmoins présent : garde-fou si le planning a changé entre le chargement et la confirmation.
 */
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
  /** Message d'erreur du chargement du coach (404 introuvable) ; null si ok. */
  readonly loadError = signal<string | null>(null);

  // ── État du flux d'action (désactivation / réactivation / suppression) ──
  /** Action ciblée par le dialog ouvert, ou `null` (dialog fermé). */
  readonly actionTarget = signal<ActionKind | null>(null);
  /** Requête en vol : verrouille les boutons du dialog. */
  readonly submitting = signal(false);
  /** Confirme qu'une action (transition d'état) a réussi, pour afficher l'écran de riscontro. */
  readonly actionDone = signal(false);
  /** Message d'échec de l'action (409 séances à venir / 409 FK, ou erreur générique). */
  readonly actionError = signal<string | null>(null);

  private readonly today = new Date().toLocaleDateString('en-CA');

  /**
   * Les séances à venir du coach (date ≥ aujourd'hui, hors annulées) : celles qu'il faudrait réassigner
   * avant une désactivation. C'est le prédicat du 409 (ticket 16), dérivé du planning chargé. Une séance
   * `CANCELLED` n'a plus de participants à réassigner : elle ne bloque pas.
   */
  readonly upcomingSeances = computed<AdminCourseItem[]>(() =>
    this.planning().filter((c) => c.date >= this.today && c.courseStatus !== 'CANCELLED'),
  );
  readonly hasUpcoming = computed(() => this.upcomingSeances().length > 0);

  /** Actions proposées selon l'état courant (transition distincte : un select à deux valeurs le masquerait). */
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
      // Planning tolérant : un échec ne doit pas masquer les coordonnées.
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

  // ── Helpers coach ──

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

  /**
   * Query params pour ouvrir la messagerie admin **en composition** vers ce coach (37l) : sans eux le
   * lien tombait sur une messagerie vide et l'admin devait repêcher le destinataire dans la rubrique.
   * `compose` est l'id de la fiche : c'est bien le `recipientId` qu'attend `POST /messages` — le même
   * identifiant que le `Contact.id` de la rubrique. `name` n'est que l'étiquette affichée.
   */
  messageQuery(): Record<string, string> {
    const c = this.coach();
    return c ? { compose: String(c.id), name: this.fullName() } : {};
  }

  /** "2024-09-10" → "10 septembre 2024" (format long de la maquette). */
  inscription(): string {
    const c = this.coach();
    if (!c) return '';
    return new Date(`${c.registrationDate.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  // ── Helpers planning ──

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

  // ── Flux d'action (désactivation / réactivation / suppression) ──

  /** Ouvre le dialog de confirmation pour l'action donnée (reset du résultat/erreur précédents). */
  openAction(kind: ActionKind): void {
    // Garde-fou : la désactivation n'est pas proposée tant qu'il reste des séances à venir (bouton désactivé
    // côté template). On la bloque aussi ici, au cas où.
    if (kind === 'deactivate' && this.hasUpcoming()) {
      return;
    }
    this.actionDone.set(false);
    this.actionError.set(null);
    this.actionTarget.set(kind);
  }

  /** Ferme le dialog (renonciation, ou après avoir lu le riscontro/erreur). */
  closeAction(): void {
    this.actionTarget.set(null);
    this.actionDone.set(false);
    this.actionError.set(null);
  }

  /** Libellé du bouton de confirmation, selon l'action ciblée. */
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
   * Confirme l'action ciblée. Désactivation/réactivation : `PUT /coach/{id}` avec le `status` voulu,
   * l'anagrafica renvoyée inchangée → **204** (le coach n'a pas changé son contrat 204→200). En succès on met
   * à jour le badge en place, sans quitter la fiche. Suppression : `DELETE /coach/{id}` → retour à la liste
   * en 204 ; message dédié en 409 (FK : une séance, même passée → la voie propre est INACTIVE, pas DELETE).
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
              ? // Même correction que sur la fiche adhérent : le blocage n'est pas toujours une séance
                // (fk_course_coach) — il peut venir d'une validation de compétence signée par ce coach
                // (fk_acquired_skill_coach). Le serveur sait laquelle des 14 contraintes a sauté ; le
                // texte figé ici accusait toujours la séance.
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
          // Le badge passe au nouvel état ; les actions proposées se recalculent (computed).
          this.coach.update((cur) => (cur ? { ...cur, status: newStatus } : cur));
        },
        error: (err: HttpErrorResponse) => {
          this.submitting.set(false);
          this.actionError.set(
            // Garde-fou : le planning a pu changer depuis le chargement (une séance à venir est apparue).
            // Une seule cause documentée aujourd'hui (CoachLifecycleService), donc le texte figé était
            // encore vrai — mais c'est le même schéma fragile : une règle de plus sous le même 409 et il
            // devient faux. Le serveur envoie déjà son {message} ; on le lit maintenant, pas plus tard.
            // Rien n'est ajouté au texte du serveur ici : « Réassignez-les d'abord » nomme la CAUSE
            // (des séances) et redeviendrait faux à la règle suivante — contrairement au conseil des
            // suppressions ci-dessus, qui porte sur l'ACTION (supprimer → bannir/désactiver) et reste
            // vrai quelle que soit la contrainte qui a sauté.
            err.status === 409 && kind === 'deactivate'
              ? (apiErrorMessage(err.error) ??
                'Désactivation impossible : ce coach a des séances à venir. Réassignez-les d’abord.')
              : "L'action a échoué. Veuillez réessayer.",
          );
        },
      });
  }
}
