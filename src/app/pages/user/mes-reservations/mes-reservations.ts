import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { ReservationService } from '../../../core/reservation.service';
import { apiErrorMessage } from '../../../core/api-error';
import { formatTime, formatDayNumber, formatMonthShort, formatWeekday } from '../../../core/course-format';

/**
 * Liste des réservations du propriétaire connecté (tous statuts), avec l'action « Annuler »
 * sur les seules réservations CONFIRMED. Annuler ne supprime pas la ligne : elle passe à
 * CANCELLED et s'affiche « Annulée ». La transition est reflétée en place, sans recharger la page.
 * Données via ReservationService.getMine() ; annulation via cancel() (POST .../cancel, 204).
 */
@Component({
  selector: 'app-mes-reservations',
  imports: [RouterLink],
  templateUrl: './mes-reservations.html',
  styleUrl: './mes-reservations.scss',
})
export class MesReservations {
  private readonly reservationService = inject(ReservationService);
  private readonly router = inject(Router);

  readonly reservations = signal<Reservation[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  /** Message d'échec d'une annulation (403/404/générique), affiché tel quel. */
  readonly actionError = signal<string | null>(null);
  /** Clé de la réservation en cours d'annulation, pour désactiver son bouton. */
  private readonly cancellingKey = signal<string | null>(null);
  /** Clé de la réservation dont on résout le moniteur (scorciatoia « Contacter le coach »). */
  private readonly contactingKey = signal<string | null>(null);

  readonly hasReservations = computed(() => this.reservations().length > 0);

  constructor() {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.actionError.set(null);
    this.reservationService.getMine().subscribe({
      next: (list) => {
        this.reservations.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger vos réservations. Veuillez réessayer.');
        this.loading.set(false);
      },
    });
  }

  retry(): void {
    this.load();
  }

  cancel(reservation: Reservation): void {
    if (reservation.reservationStatus !== 'CONFIRMED') {
      return;
    }
    const { courseId, dogId } = reservation.id;
    if (this.isCancelling(reservation)) {
      return;
    }
    const label = reservation.course.courseType.name;
    if (!confirm(`Annuler votre réservation pour « ${label} » ? Cette action est difficilement réversible.`)) {
      return;
    }
    this.actionError.set(null);
    this.cancellingKey.set(this.keyOf(reservation));
    this.reservationService.cancel(courseId, dogId).subscribe({
      next: () => {
        // 204 : la réservation existe toujours mais est désormais CANCELLED. On reflète l'état
        // en place (pas de rechargement) ; le catalogue recomptera les places libres à sa prochaine
        // lecture (les places occupées ne comptent que les CONFIRMED).
        this.reservations.update((list) =>
          list.map((r) =>
            this.keyOf(r) === this.keyOf(reservation)
              ? { ...r, reservationStatus: 'CANCELLED' }
              : r,
          ),
        );
        this.cancellingKey.set(null);
      },
      error: (err: HttpErrorResponse) => {
        this.cancellingKey.set(null);
        if (err.status === 401) {
          this.router.navigate(['/connexion'], { queryParams: { returnUrl: '/mes-reservations' } });
          return;
        }
        if (err.status === 403) {
          // Ce 403 a DEUX causes : la réservation n'est pas la vôtre (anti-IDOR du 03/05a) **ou** le compte
          // est suspendu (`@IsActiveMember` sur l'endpoint). On en nommait une seule — et le serveur, lui,
          // n'en nomme aucune : le 403 est nu (axe §3, un travail de backend).
          //
          // **Défaut latent, pas visible en démo** : aucune des deux causes n'est atteignable par un
          // parcours normal (l'anti-IDOR demande une requête forgée ; la suspension demande une page restée
          // ouverte pendant que l'admin suspend — au rechargement la cascade du 15 a déjà annulé les
          // réservations à venir et le bouton disparaît). Ce qui est faux ici n'est donc pas ce que
          // l'utilisateur lit aujourd'hui, c'est ce que le code AFFIRME : une cause que le frontend ne
          // connaît pas. Tant que le serveur se tait, le repli énonce le refus et cite la suspension comme
          // hypothèse. Le jour où le 403 portera un `{message}`, cette ligne l'affichera sans être retouchée.
          this.actionError.set(
            apiErrorMessage(err.error) ??
              "L'annulation a été refusée. Si votre compte est suspendu, les annulations ne sont plus possibles.",
          );
          return;
        }
        // ⚠️ `load()` remet `actionError` à null : sur ces deux branches il doit donc être appelé AVANT
        // de poser le message, sinon le message est effacé dans la foulée et l'utilisateur ne voit rien.
        // Le 404 avait déjà ce défaut (message écrit puis aussitôt perdu) : corrigé ici en même temps,
        // c'est la même ligne — et c'est exactement la famille de défaut que ce ticket traite, un texte
        // qui existe dans le code et jamais à l'écran.
        if (err.status === 404) {
          // La réservation n'existe plus côté serveur : on recharge pour resynchroniser la liste.
          this.load();
          this.actionError.set("Cette réservation n'existe plus.");
          return;
        }
        if (err.status === 409) {
          // Séance déjà passée (ticket 50). Le bouton n'est plus proposé dans ce cas — ce garde-fou
          // couvre la page restée ouverte pendant que la séance devenait passée. On lit le message du
          // serveur : c'est lui qui connaît la date, et un statut est une catégorie, pas une cause.
          this.load();
          this.actionError.set(
            apiErrorMessage(err.error) ?? 'Cette séance est déjà passée : elle ne peut plus être annulée.',
          );
          return;
        }
        this.actionError.set("L'annulation a échoué. Veuillez réessayer.");
      },
    });
  }

  isCancelling(reservation: Reservation): boolean {
    return this.cancellingKey() === this.keyOf(reservation);
  }

  /**
   * Scorciatoia « Contacter le coach » (08b) : le payload de getMine() n'expose pas le coach, on lit
   * donc le détail (getDetail → course.coach.id) puis on ouvre la messagerie en mode composition, le
   * moniteur pré-sélectionné. Le 1er message y créera le fil. On gère le 403 côté messagerie.
   */
  contactCoach(reservation: Reservation): void {
    if (this.isContacting(reservation)) {
      return;
    }
    const { courseId, dogId } = reservation.id;
    this.actionError.set(null);
    this.contactingKey.set(this.keyOf(reservation));
    this.reservationService.getDetail(courseId, dogId).subscribe({
      next: (detail) => {
        this.contactingKey.set(null);
        const coach = detail.course.coach;
        const name = `${coach.firstName} ${coach.lastName}`;
        this.router.navigate(['/messagerie'], { queryParams: { compose: coach.id, name } });
      },
      error: (err: HttpErrorResponse) => {
        this.contactingKey.set(null);
        if (err.status === 401) {
          this.router.navigate(['/connexion'], { queryParams: { returnUrl: '/mes-reservations' } });
          return;
        }
        if (err.status === 404) {
          this.actionError.set("Cette réservation n'existe plus.");
          this.load();
          return;
        }
        this.actionError.set('Impossible de contacter le moniteur. Veuillez réessayer.');
      },
    });
  }

  isContacting(reservation: Reservation): boolean {
    return this.contactingKey() === this.keyOf(reservation);
  }

  private keyOf(reservation: Reservation): string {
    return `${reservation.id.courseId}-${reservation.id.dogId}`;
  }

  // ── Helpers d'affichage (langage visuel repris de Maquette/user/dashboard.html) ──

  isConfirmed(reservation: Reservation): boolean {
    return reservation.reservationStatus === 'CONFIRMED';
  }

  /**
   * Une réservation est-elle encore annulable ? Non si la séance est **passée** (ticket 50).
   *
   * C'est la moitié manquante de la garde `isCancellable` de la liste admin : là c'était la séance
   * qu'on n'annule plus une fois passée, ici c'est **sa propre réservation**. Le fond est le même et
   * vient du ticket 30 — *annuler ce qui a déjà été consommé falsifie le registre* : une réservation
   * `CONFIRMED` sur une séance suivie **est** la trace de la participation, et la faire basculer en
   * `CANCELLED` fait descendre le compteur « cours suivis » du chien (fiche 37j) sur une donnée qui
   * n'était pas ambiguë, mais qui devient **fausse**.
   *
   * Le serveur refuse désormais en 409 : cacher le bouton n'est pas la garantie, c'est la courtoisie —
   * on n'offre pas une action dont on sait qu'elle sera refusée (même discipline que la fiche coach du
   * 37e, qui anticipe son propre 409 au lieu de le subir).
   *
   * **Pas de contrôle sur `courseStatus`** : sur une séance annulée la cascade du 30 a déjà basculé les
   * réservations confirmées, donc le cas est déjà exclu par `isConfirmed`.
   *
   * **La borne est calculée à l'appel, pas figée dans un champ** : une page laissée ouverte pendant la
   * nuit doit voir la séance d'hier devenir passée. C'est l'écueil relevé sur les cinq listes admin, où
   * `today` est fixé à la construction — on ne l'ajoute pas ici.
   */
  isCancellable(reservation: Reservation): boolean {
    return this.isConfirmed(reservation) && reservation.course.date >= this.todayIso();
  }

  private todayIso(): string {
    return new Date().toLocaleDateString('en-CA');
  }

  /** Pastille d'état : uniquement les deux statuts réels du domaine (CONFIRMED | CANCELLED). */
  statusLabel(reservation: Reservation): string {
    return reservation.reservationStatus === 'CONFIRMED' ? 'Confirmée' : 'Annulée';
  }

  dayNumber(course: Course): string {
    return formatDayNumber(course.date);
  }

  monthShort(course: Course): string {
    return formatMonthShort(course.date);
  }

  /** Sous-titre : jour · horaire · chien. Le contrat n'expose pas le coach dans la séance réduite. */
  subLine(reservation: Reservation): string {
    const course = reservation.course;
    const day = formatWeekday(course.date);
    return `${day} ${formatTime(course.startTime)} — ${formatTime(course.endTime)} · ${reservation.dog.name}`;
  }
}
