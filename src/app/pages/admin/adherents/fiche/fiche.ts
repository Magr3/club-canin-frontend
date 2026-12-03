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

/** Riga dello storico: la prenotazione + uno stato calcolato per la visualizzazione. */
type HistoryRow = {
  reservation: AdminReservationItem;
  statusLabel: string;
  statusClass: string;
};

/**
 * Le quattro azioni sulla scheda. Sono separate perché non sono simmetriche
 * (un BANNED non può fare login, un SUSPENDED sì ma in sola lettura). delete è una DELETE vera (409 se ci sono FK).
 */
type ActionKind = 'suspend' | 'ban' | 'reactivate' | 'delete';

/**
 * Scheda di un socio per l'admin: dati da GET /member/{id}, cani da GET /dog/list (filtrati qui),
 * prenotazioni da GET /reservation/list?memberId. Le statistiche sono calcolate da questi dati.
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
  /** Errore di caricamento (404); null se ok. */
  readonly loadError = signal<string | null>(null);

  // ── Dialog delle azioni ──
  // Azione del dialog aperto, o null se è chiuso.
  readonly actionTarget = signal<ActionKind | null>(null);
  /** Richiesta in corso: blocca i bottoni. */
  readonly submitting = signal(false);
  /**
   * Risultato del PUT dopo una sanzione: il numero vero di prenotazioni annullate
   * (può essere diverso dalla stima mostrata prima se qualcuno ha prenotato nel frattempo).
   */
  readonly actionResult = signal<MemberUpdateResult | null>(null);
  readonly actionError = signal<string | null>(null);

  /** Azioni disponibili in base allo stato attuale. */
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

  /** Storico, dal più recente. */
  readonly history = computed<HistoryRow[]>(() =>
    [...this.reservations()]
      .sort((a, b) => `${b.course.date}${b.course.startTime}`.localeCompare(`${a.course.date}${a.course.startTime}`))
      .map((reservation) => ({
        reservation,
        statusLabel: this.derivedStatusLabel(reservation),
        statusClass: this.derivedStatusClass(reservation),
      })),
  );

  // ── Statistiche ──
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
  /** Anzianità in mesi dalla data di iscrizione. */
  readonly ancienneteMois = computed(() => monthsSince(this.member()?.registrationDate) ?? 0);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      member: this.memberService.getAdminDetail(this.memberId),
      // Se una sotto-sezione fallisce mostro comunque i dati del socio.
      // TODO: scarico tutti i cani del club per tenere solo quelli del socio; meglio un /dog/list?ownerId= nel backend.
      dogs: this.dogService.getAdminList().pipe(catchError(() => of<AdminDogItem[]>([]))),
      reservations: this.reservationService
        .getAdminList({ memberId: this.memberId })
        .pipe(catchError(() => of<AdminReservationItem[]>([]))),
    }).subscribe({
      next: ({ member, dogs, reservations }) => {
        this.member.set(member);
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

  // ── Helper socio ──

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
   * Query params per aprire la messaggistica admin già pronta a scrivere a questo socio.
   * compose = id del socio (è il recipientId di POST /messages), name = nome da mostrare.
   */
  messageQuery(): Record<string, string> {
    const m = this.member();
    return m ? { compose: String(m.id), name: this.fullName() } : {};
  }

  // ── Azioni (sospendi / banna / riattiva / elimina) ──

  openAction(kind: ActionKind): void {
    this.actionResult.set(null);
    this.actionError.set(null);
    this.actionTarget.set(kind);
  }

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

  closeAction(): void {
    this.actionTarget.set(null);
    this.actionResult.set(null);
    this.actionError.set(null);
  }

  /**
   * Sospendi/banna/riattiva: PUT /member/{id} con il nuovo stato; mostro il numero di prenotazioni annullate
   * e aggiorno il badge senza lasciare la pagina. Elimina: DELETE /member/{id} e torno alla lista.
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
              ? // Mostro il messaggio del server: la causa del 409 può essere
                // diversa (messaggi, conversazioni, cani...), un testo fisso sarebbe spesso sbagliato.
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
          // Aggiorno lo stato: le azioni disponibili si ricalcolano (computed).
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

  /** "2026-01-15" → "15 janvier 2026" */
  inscription(): string {
    const m = this.member();
    if (!m) return '';
    return new Date(`${m.registrationDate.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  // ── Helper cane ──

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

  // ── Helper storico ──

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
