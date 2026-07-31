import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AdminMemberDetail, MemberService } from '../../../../core/member.service';
import { AdminDogItem, DogService } from '../../../../core/dog.service';
import { AdminReservationItem, ReservationService } from '../../../../core/reservation.service';
import {
  MEMBER_STATUS_CLASSES,
  MEMBER_STATUS_LABELS,
  memberInitials,
} from '../../../../core/member-format';
import { formatAge, ageStage, monthsSince } from '../../../../core/dog-age';
import { formatTime, formatWeekdayShort, variantOf } from '../../../../core/course-format';

/** Une ligne d'historique : la réservation + son statut d'affichage dérivé (jamais un champ du backend). */
type HistoryRow = {
  reservation: AdminReservationItem;
  statusLabel: string;
  statusClass: string;
};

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

  private readonly memberId = Number(this.route.snapshot.paramMap.get('id'));

  readonly member = signal<AdminMemberDetail | null>(null);
  readonly dogs = signal<AdminDogItem[]>([]);
  readonly reservations = signal<AdminReservationItem[]>([]);
  readonly loading = signal(true);
  /** Message d'erreur du chargement du membre (404 introuvable) ; null si ok. */
  readonly loadError = signal<string | null>(null);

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
