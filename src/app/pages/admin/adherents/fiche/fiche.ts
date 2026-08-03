import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
  AdminMemberDetail,
  MemberService,
  MemberUpdateResult,
} from '../../../../core/member.service';
import { AdminDogItem, DogService } from '../../../../core/dog.service';
import { AdminReservationItem, ReservationService } from '../../../../core/reservation.service';
import {
  MEMBER_STATUS_CLASSES,
  MEMBER_STATUS_LABELS,
  memberInitials,
} from '../../../../core/member-format';
import { apiErrorMessage } from '../../../../core/api-error';
import { formatAge, ageStage, monthsSince } from '../../../../core/dog-age';
import { formatTime, formatWeekdayShort, variantOf } from '../../../../core/course-format';

/** Une ligne d'historique : la réservation + son statut d'affichage dérivé (jamais un champ du backend). */
type HistoryRow = {
  reservation: AdminReservationItem;
  statusLabel: string;
  statusClass: string;
};

/**
 * Les quatre actions de gestion depuis la fiche (37d). Séparées à dessein : `suspend`/`ban`/`reactivate`
 * ne sont **pas** symétriques (un BANNED ne se connecte plus, un SUSPENDED oui mais en lecture seule), un
 * select à deux valeurs le masquerait. `delete` est physique (409 si FK).
 */
type ActionKind = 'suspend' | 'ban' | 'reactivate' | 'delete';

/**
 * Fiche détail d'un adhérent pour l'admin (maquette 08_adherent_fiche_detail), en lecture seule (37c).
 * Coordonnées de GET /member/{id}, section «Chiens» de GET /dog/list filtré par propriétaire (ticket 33),
 * «Historique des réservations» de GET /reservation/list?memberId (ticket 35). Les statistiques (chiens,
 * cours suivis, à venir, ancienneté) sont DÉRIVÉES des données chargées.
 *
 * Le membre est la ressource primaire : son 404 rend un message. Les sous-sections (chiens, historique)
 * sont tolérantes (un échec → section vide) pour ne pas vider toute la page. Sola lettura : «Modifier»,
 * «Supprimer», «Envoyer un message» lient vers 37d / 37k.
 *
 * Statut d'historique : `CANCELLED` → «Annulée» ; `CONFIRMED` + `course.date < aujourd'hui` → «Terminée»
 * (dérivée, ce n'est pas un état du domaine) ; `CONFIRMED` + date à venir → «À venir».
 */
@Component({
  selector: 'app-admin-adherents-fiche',
  imports: [RouterLink],
  templateUrl: './fiche.html',
  styleUrl: './fiche.scss',
})
export class AdminAdherentsFiche {
  private readonly memberService = inject(MemberService);
  private readonly dogService = inject(DogService);
  private readonly reservationService = inject(ReservationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly memberId = Number(this.route.snapshot.paramMap.get('id'));

  readonly member = signal<AdminMemberDetail | null>(null);
  readonly dogs = signal<AdminDogItem[]>([]);
  readonly reservations = signal<AdminReservationItem[]>([]);
  readonly loading = signal(true);
  /** Message d'erreur du chargement du membre (404 introuvable) ; null si ok. */
  readonly loadError = signal<string | null>(null);

  // ── État du flux d'action (suspension / ban / réactivation / suppression) ──
  /** Action ciblée par le dialog ouvert, ou `null` (dialog fermé). */
  readonly actionTarget = signal<ActionKind | null>(null);
  /** Requête en vol : verrouille les boutons du dialog. */
  readonly submitting = signal(false);
  /**
   * Consuntivo **réel** renvoyé par le PUT (ticket 31) après une sanction : `cancelledReservations` est le
   * nombre effectif de réservations annulées, à distinguer de la pré-estimation affichée avant confirmation
   * (elles peuvent diverger si un socio réserve entre-temps). `null` avant confirmation.
   */
  readonly actionResult = signal<MemberUpdateResult | null>(null);
  /** Message d'échec de l'action (409 FK sur suppression, ou erreur générique). */
  readonly actionError = signal<string | null>(null);

  /** Actions proposées selon l'état courant (jamais un select simmetrico : chaque transition est distincte). */
  readonly canSuspend = computed(() => this.member()?.memberStatus === 'ACTIVE');
  readonly canBan = computed(() => {
    const s = this.member()?.memberStatus;
    return s === 'ACTIVE' || s === 'SUSPENDED';
  });
  readonly canReactivate = computed(() => {
    const s = this.member()?.memberStatus;
    return s === 'SUSPENDED' || s === 'BANNED';
  });

  private readonly today = new Date().toLocaleDateString('en-CA');

  /** Historique trié le plus récent d'abord, avec le statut d'affichage dérivé. */
  readonly history = computed<HistoryRow[]>(() =>
    [...this.reservations()]
      .sort((a, b) => `${b.course.date}${b.course.startTime}`.localeCompare(`${a.course.date}${a.course.startTime}`))
      .map((reservation) => ({
        reservation,
        statusLabel: this.derivedStatusLabel(reservation),
        statusClass: this.derivedStatusClass(reservation),
      })),
  );

  // ── Statistiques dérivées (stats-row de la maquette) ──
  readonly chiensCount = computed(() => this.dogs().length);
  readonly coursSuivis = computed(
    () =>
      this.reservations().filter(
        (r) => r.reservationStatus === 'CONFIRMED' && r.course.date < this.today,
      ).length,
  );
  readonly aVenir = computed(
    () =>
      this.reservations().filter(
        (r) => r.reservationStatus === 'CONFIRMED' && r.course.date >= this.today,
      ).length,
  );
  /** Ancienneté en mois depuis la date d'inscription (0 si inconnue) — même arithmétique que l'âge chien. */
  readonly ancienneteMois = computed(() => monthsSince(this.member()?.registrationDate) ?? 0);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      member: this.memberService.getAdminDetail(this.memberId),
      // Sous-sections tolérantes : un échec ne doit pas masquer les coordonnées.
      // ⚠️ DÉFAUT DÉCLARÉ (précédent ticket 10) : on télécharge TOUT le registre chiens du club pour n'en
      // afficher qu'un sous-ensemble (filtre par owner ci-dessous, côté client). Le navigateur d'un admin
      // a donc tout le registre en mémoire pour une seule fiche. Correctif : `/dog/list?ownerId=`. §7.
      dogs: this.dogService.getAdminList().pipe(catchError(() => of<AdminDogItem[]>([]))),
      reservations: this.reservationService
        .getAdminList({ memberId: this.memberId })
        .pipe(catchError(() => of<AdminReservationItem[]>([]))),
    }).subscribe({
      next: ({ member, dogs, reservations }) => {
        this.member.set(member);
        // GET /dog/list renvoie tous les chiens : on garde ceux de ce propriétaire.
        this.dogs.set(dogs.filter((d) => d.owner.id === this.memberId));
        this.reservations.set(reservations);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loadError.set(
          err.status === 404
            ? 'Adhérent introuvable.'
            : 'Impossible de charger la fiche. Réessayez.',
        );
        this.loading.set(false);
      },
    });
  }

  // ── Helpers membre ──

  fullName(): string {
    const m = this.member();
    return m ? `${m.firstName} ${m.lastName}` : '';
  }

  initials(): string {
    const m = this.member();
    return m ? memberInitials(m.firstName, m.lastName) : '';
  }

  statusLabel(): string {
    const m = this.member();
    return m ? MEMBER_STATUS_LABELS[m.memberStatus] : '';
  }

  statusClass(): string {
    const m = this.member();
    return m ? MEMBER_STATUS_CLASSES[m.memberStatus] : '';
  }

  /**
   * Query params pour ouvrir la messagerie admin **en composition** vers ce membre (37l) : sans eux le
   * lien tombait sur une messagerie vide et l'admin devait repêcher le destinataire dans la rubrique.
   * `compose` est l'id de la fiche : c'est bien le `recipientId` qu'attend `POST /messages` — le même
   * identifiant que le `Contact.id` de la rubrique. `name` n'est que l'étiquette affichée.
   */
  messageQuery(): Record<string, string> {
    const m = this.member();
    return m ? { compose: String(m.id), name: this.fullName() } : {};
  }

  // ── Flux d'action (suspension / ban / réactivation / suppression) ──

  /** Ouvre le dialog de confirmation pour l'action donnée (reset du résultat/erreur précédents). */
  openAction(kind: ActionKind): void {
    this.actionResult.set(null);
    this.actionError.set(null);
    this.actionTarget.set(kind);
  }

  /** Libellé du bouton de confirmation, selon l'action ciblée. */
  confirmLabel(): string {
    switch (this.actionTarget()) {
      case 'suspend':
        return 'Suspendre';
      case 'ban':
        return 'Bannir';
      case 'reactivate':
        return 'Réactiver';
      case 'delete':
        return 'Supprimer';
      default:
        return '';
    }
  }

  /** Ferme le dialog (renonciation avant confirmation, ou après avoir lu le riscontro/erreur). */
  closeAction(): void {
    this.actionTarget.set(null);
    this.actionResult.set(null);
    this.actionError.set(null);
  }

  /**
   * Confirme l'action ciblée. Pour une sanction (suspend/ban) ou une réactivation : `PUT /member/{id}`
   * avec le `memberStatus` voulu, l'anagrafica renvoyée inchangée. En 200 on affiche le **consuntivo réel**
   * (`cancelledReservations`, pas la pré-estimation) et on met à jour le badge en place, sans quitter la
   * fiche. Pour la suppression : `DELETE /member/{id}` → retour à la liste en 204, message **du serveur**
   * en 409 (FK → la voie propre est le ban).
   */
  confirmAction(): void {
    const kind = this.actionTarget();
    const m = this.member();
    if (kind === null || m === null || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.actionError.set(null);

    if (kind === 'delete') {
      this.memberService.deleteMember(m.id).subscribe({
        next: () => this.router.navigateByUrl('/admin/adherents'),
        error: (err: HttpErrorResponse) => {
          this.submitting.set(false);
          this.actionError.set(
            err.status === 409
              ? // Le serveur nomme la table bloquante parmi 14 contraintes ; le texte figé ici en
                // devinait une seule et mentait dès que la cause était autre — un adhérent SANS chien
                // mais avec des messages (fk_message_sender) ou une conversation (fk_thread_user_*)
                // lisait « a des chiens ou des réservations ». On affiche ce que le serveur dit.
                `${apiErrorMessage(err.error) ?? "Suppression impossible : cet adhérent est référencé par d'autres données."} Bannissez-le plutôt pour conserver son historique.`
              : 'La suppression a échoué. Veuillez réessayer.',
          );
        },
      });
      return;
    }

    const newStatus: MemberStatus =
      kind === 'suspend' ? 'SUSPENDED' : kind === 'ban' ? 'BANNED' : 'ACTIVE';
    this.memberService
      .updateMember({
        id: m.id,
        firstName: m.firstName,
        lastName: m.lastName,
        phoneNumber: m.phoneNumber,
        memberStatus: newStatus,
      })
      .subscribe({
        next: (result) => {
          this.submitting.set(false);
          this.actionResult.set(result);
          // Le badge passe au nouvel état ; les actions proposées se recalculent (computed).
          this.member.update((cur) =>
            cur ? { ...cur, memberStatus: result.memberStatus } : cur,
          );
        },
        error: () => {
          this.submitting.set(false);
          this.actionError.set("L'action a échoué. Veuillez réessayer.");
        },
      });
  }

  /** "2026-01-15" → "15 janvier 2026" (format long de la maquette). */
  inscription(): string {
    const m = this.member();
    if (!m) return '';
    return new Date(`${m.registrationDate.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  // ── Helpers chien ──

  dogInitial(dog: AdminDogItem): string {
    return dog.name.charAt(0).toUpperCase();
  }

  dogAvatarClass(dog: AdminDogItem): string {
    return dog.sex === 'FEMALE' ? 'dog-avatar-f' : 'dog-avatar-m';
  }

  dogSubtitle(dog: AdminDogItem): string {
    return `${dog.breed.name} — ${this.sexLabel(dog.sex)}`;
  }

  dogAgeBadge(dog: AdminDogItem): string {
    return `${formatAge(dog.ageInMonths)} — ${ageStage(dog.ageInMonths)}`;
  }

  sexLabel(sex: Sex): string {
    return sex === 'FEMALE' ? 'Femelle' : 'Mâle';
  }

  // ── Helpers historique ──

  rowDate(reservation: AdminReservationItem): string {
    return `${formatWeekdayShort(reservation.course.date)} ${formatTime(reservation.course.startTime)}`;
  }

  typeVariant(reservation: AdminReservationItem): string {
    return variantOf(reservation.course.courseType.name);
  }

  private derivedStatusLabel(reservation: AdminReservationItem): string {
    if (reservation.reservationStatus === 'CANCELLED') return 'Annulée';
    return reservation.course.date < this.today ? 'Terminée' : 'À venir';
  }

  private derivedStatusClass(reservation: AdminReservationItem): string {
    if (reservation.reservationStatus === 'CANCELLED') return 'sb-cancelled';
    return reservation.course.date < this.today ? 'sb-done' : 'sb-confirmed';
  }
}
