import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AdminReservationItem,
  ReservationService,
} from '../../../../core/reservation.service';
import { formatAge } from '../../../../core/dog-age';
import { formatTime, formatWeekdayShort, variantOf } from '../../../../core/course-format';

/**
 * Les quatre pastilles de la barre (maq 07, réinterprétée) : « Toutes / À venir / Terminées / Annulées ».
 * On N'implémente PAS le filtre « En attente » de la maquette : le domaine n'a pas d'état pending — POST
 * /reservation confirme sur-le-champ sous BookingPolicy (ticket 35). De même, pas de boutons Valider/Refuser.
 */
type ReservationFilter = 'toutes' | 'avenir' | 'terminees' | 'annulees';

/**
 * Statut *dérivé* d'une prenotazione : l'enum réel `reservationStatus` ne connaît que CONFIRMED|CANCELLED
 * (pas de « Terminée » côté serveur). La distinction « À venir » vs « Terminée » se calcule ici, à partir de
 * `course.date` vs aujourd'hui. Source unique : le badge ET le filtre passent par `derived()`, ce qui rend les
 * trois catégories mutuellement exclusives (une annulée passée est « Annulée », jamais « Terminée »).
 */
type DerivedStatus = 'avenir' | 'terminee' | 'annulee';

const STATUS_META: Record<DerivedStatus, { label: string; badge: string }> = {
  avenir: { label: 'Confirmée', badge: 'badge-confirmed' },
  terminee: { label: 'Terminée', badge: 'badge-done' },
  annulee: { label: 'Annulée', badge: 'badge-cancelled' },
};

/** Correspondance pastille de filtre → statut dérivé attendu (« toutes » = pas de prédicat). */
const FILTER_TO_STATUS: Record<Exclude<ReservationFilter, 'toutes'>, DerivedStatus> = {
  avenir: 'avenir',
  terminees: 'terminee',
  annulees: 'annulee',
};

/**
 * Liste des réservations de l'admin (maquette 07_reservations_liste, réinterprétée). Tableau propriétaire /
 * chien / cours / date / statut, alimenté par GET /reservation/list (`@IsAdmin`, ticket 35).
 *
 * Écarts assumés vs la maquette (le domaine ne les modélise pas) : pas d'état « En attente » ni de boutons
 * Valider/Refuser (la confirmation est immédiate sous BookingPolicy) ; pas de colonne « Commentaire coach »
 * (le retour coach est un AcquiredSkill, ADR-0005, pas un commentaire de réservation). Le badge « Terminée »
 * est *dérivé* côté FE (CONFIRMED && course.date < aujourd'hui), pas un champ serveur.
 *
 * Filtres et recherche client-side sur la liste déjà chargée. Choix assumé, PAS un oubli du filtre serveur :
 * GET /reservation/list expose bien ?status=CONFIRMED|CANCELLED (ticket 35), mais le discriminant des pastilles
 * est le statut *dérivé* « Terminée » (CONFIRMED && course.date < aujourd'hui), que le serveur ne sait pas
 * filtrer (aucun prédicat de date au contrat). Et la recherche texte n'a pas d'équivalent serveur : la page
 * charge de toute façon tout le jeu pour y chercher. Ne pousser que ?status donnerait un filtre mixte (une
 * pastille qui re-fetch, deux qui filtrent en mémoire) — pire qu'une passe client cohérente sur des données
 * déjà en main. ⚠️ à revoir si la liste devient paginée (le jeu ne tiendrait alors plus en mémoire) : c'est là
 * le vrai dette, pas le paramètre serveur. Différent du débit 37c, où le serveur n'avait pas le bon endpoint.
 */
@Component({
  selector: 'app-admin-reservations-liste',
  imports: [RouterLink],
  templateUrl: './liste.html',
  styleUrl: './liste.scss',
})
export class AdminReservationsListe {
  private readonly reservationService = inject(ReservationService);

  readonly reservations = signal<AdminReservationItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  readonly filter = signal<ReservationFilter>('toutes');
  readonly search = signal('');

  /** Aujourd'hui en ISO (YYYY-MM-DD), pour le comparatif lexicographique avec `course.date`. */
  private readonly today = new Date().toLocaleDateString('en-CA');

  /** Réservations filtrées par la pastille + la recherche (l'ordre stable du serveur est préservé). */
  readonly filtered = computed<AdminReservationItem[]>(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.reservations().filter((r) => {
      if (f !== 'toutes' && this.derived(r) !== FILTER_TO_STATUS[f]) {
        return false;
      }
      if (q) {
        const haystack =
          `${r.owner.firstName} ${r.owner.lastName} ${r.dog.name} ${r.course.courseType.name}`.toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }
      return true;
    });
  });

  readonly hasRows = computed(() => this.filtered().length > 0);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.reservationService.getAdminList().subscribe({
      next: (list) => {
        this.reservations.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  setFilter(f: ReservationFilter): void {
    this.filter.set(f);
  }

  onSearch(value: string): void {
    this.search.set(value);
  }

  /** CONFIRMED && futur → 'avenir' ; CONFIRMED && passé → 'terminee' ; CANCELLED → 'annulee'. */
  derived(r: AdminReservationItem): DerivedStatus {
    if (r.reservationStatus === 'CANCELLED') {
      return 'annulee';
    }
    return r.course.date < this.today ? 'terminee' : 'avenir';
  }

  // ── Helpers d'affichage (langage visuel de la maquette 07) ──

  ownerName(r: AdminReservationItem): string {
    return `${r.owner.firstName} ${r.owner.lastName}`;
  }

  ownerInitials(r: AdminReservationItem): string {
    return `${r.owner.firstName.charAt(0)}${r.owner.lastName.charAt(0)}`.toUpperCase();
  }

  /** « Nala (4 mois) » : nom + âge via l'helper d'âge partagé (source unique de la recette). */
  dogLabel(r: AdminReservationItem): string {
    return `${r.dog.name} (${formatAge(r.dog.ageInMonths)})`;
  }

  courseVariant(r: AdminReservationItem): string {
    return variantOf(r.course.courseType.name);
  }

  /** « Sam. 29 mars 13h30 » : jour abrégé + heure française. */
  rowDate(r: AdminReservationItem): string {
    return `${formatWeekdayShort(r.course.date)} ${formatTime(r.course.startTime)}`;
  }

  statusLabel(r: AdminReservationItem): string {
    return STATUS_META[this.derived(r)].label;
  }

  statusBadge(r: AdminReservationItem): string {
    return STATUS_META[this.derived(r)].badge;
  }

  /**
   * Export CSV des lignes actuellement filtrées (bouton maquette), construit côté client depuis les données
   * déjà chargées — pas d'appel serveur. `toCsv()` est pur (testé) ; `exportCsv()` déclenche le téléchargement.
   */
  toCsv(): string {
    const header = ['Propriétaire', 'Chien', 'Âge (mois)', 'Cours', 'Date', 'Heure', 'Statut'];
    const rows = this.filtered().map((r) => [
      this.ownerName(r),
      r.dog.name,
      String(r.dog.ageInMonths),
      r.course.courseType.name,
      r.course.date,
      // Heure « brute » HH:mm dans le CSV (pas le « 13h30 » de la table) : format machine, réimportable.
      r.course.startTime.slice(0, 5),
      this.statusLabel(r),
    ]);
    return [header, ...rows]
      .map((cols) => cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(','))
      .join('\n');
  }

  exportCsv(): void {
    const blob = new Blob([this.toCsv()], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'reservations.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
}
