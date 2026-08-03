import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  AdminDogCourseHistoryItem,
  AdminDogDetail,
  DogService,
} from '../../../../core/dog.service';
import { formatAge } from '../../../../core/dog-age';
import { dogAvatarClass, dogInitial, dogSexLabel } from '../../../../core/dog-format';
import {
  DOG_CATEGORY_CLASSES,
  DOG_CATEGORY_LABELS,
  DOG_CATEGORY_RANGES,
  dogCategory,
} from '../../../../core/dog-category';
import { formatWeekdayShort, variantOf } from '../../../../core/course-format';

/**
 * Fiche détail d'un chien pour l'admin (maquette 11b_chien_fiche_detail), en lecture seule (37j). De
 * GET /dog/detail/{id} (superficie admin du ticket 33) : Informations (Race, Sexe, Date de naissance, Âge,
 * Catégorie — **sans Puce**, non modélisée sur `Dog`), Propriétaire (recapiti + lien vers sa fiche 37c),
 * Notes médicales, Historique des cours et Compétences acquises (chip, ADR-0005 : le feedback du coach est
 * un `AcquiredSkill`, pas un «commentaire» libre comme le laissait croire la maquette).
 *
 * Historique : les deux stati ne sont pas fusionnés. Le badge principal est celui de la RÉSERVATION
 * (`reservationStatus` : «Présent» si CONFIRMED, «Annulé» si CANCELLED, avec la ligne atténuée) — un chien
 * qui a disdetto une séance COMPLETED ne doit pas être rendu identique à un qui y a partecipato. Le statut
 * de la SÉANCE (`courseStatus`) reste une info secondaire (petit libellé sous le badge).
 *
 * Sola lettura : ni modification ni suppression (le bouton Supprimer de la maquette n'est pas implémenté —
 * la suppression RGPD est l'axe D6). «Envoyer un message» ouvre la messagerie admin (37k) **en composition
 * vers le propriétaire** du chien (46, même forme que le 37l sur les fiches adhérent et coach).
 */
@Component({
  selector: 'app-admin-chiens-fiche',
  imports: [RouterLink],
  templateUrl: './fiche.html',
  styleUrl: './fiche.scss',
})
export class AdminChiensFiche {
  private readonly dogService = inject(DogService);
  private readonly route = inject(ActivatedRoute);

  private readonly dogId = Number(this.route.snapshot.paramMap.get('id'));

  readonly dog = signal<AdminDogDetail | null>(null);
  readonly loading = signal(true);
  /** Message d'erreur du chargement (404 introuvable) ; null si ok. */
  readonly loadError = signal<string | null>(null);

  private readonly today = new Date().toLocaleDateString('en-CA');

  /** Historique trié le plus récent d'abord (la projection ne garantit pas l'ordre). */
  readonly history = computed<AdminDogCourseHistoryItem[]>(() =>
    [...(this.dog()?.courseHistory ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
  );

  // ── Statistiques dérivées (stats-row de la maquette, toutes calculées depuis les données chargées) ──
  /** Cours suivis : réservations CONFIRMED sur une séance passée (participation effective). */
  readonly coursSuivis = computed(
    () =>
      this.history().filter(
        (h) => h.reservationStatus === 'CONFIRMED' && h.date < this.today,
      ).length,
  );
  /** Séances à venir : réservations CONFIRMED sur une date future. */
  readonly aVenir = computed(
    () =>
      this.history().filter(
        (h) => h.reservationStatus === 'CONFIRMED' && h.date >= this.today,
      ).length,
  );
  /** Compétences acquises (remplace les «commentaires coach» de la maquette, ADR-0005). */
  readonly competencesCount = computed(() => this.dog()?.acquiredSkills.length ?? 0);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.dogService.getAdminDetail(this.dogId).subscribe({
      next: (dog) => {
        this.dog.set(dog);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loadError.set(
          err.status === 404 ? 'Chien introuvable.' : 'Impossible de charger la fiche. Réessayez.',
        );
        this.loading.set(false);
      },
    });
  }

  // ── Helpers chien ──

  dogInitial(): string {
    const d = this.dog();
    return d ? dogInitial(d.name) : '';
  }

  dogAvatarClass(): string {
    const d = this.dog();
    return d ? dogAvatarClass(d.sex) : 'dog-avatar-m';
  }

  sexLabel(): string {
    const d = this.dog();
    return d ? dogSexLabel(d.sex) : '';
  }

  age(): string {
    return formatAge(this.dog()?.ageInMonths);
  }

  categoryLabel(): string {
    return DOG_CATEGORY_LABELS[dogCategory(this.dog()?.ageInMonths)];
  }

  categoryClass(): string {
    return DOG_CATEGORY_CLASSES[dogCategory(this.dog()?.ageInMonths)];
  }

  /** «Chiot (< 5 mois)» : libellé de la fiche, avec la tranche d'âge du palier (maquette 11b). */
  categoryLong(): string {
    const c = dogCategory(this.dog()?.ageInMonths);
    return `${DOG_CATEGORY_LABELS[c]} (${DOG_CATEGORY_RANGES[c]})`;
  }

  /** «2025-12-15» → «15/12/2025» (recette dd/mm/yyyy partagée par la date de naissance et l'acquisition). */
  private frDate(iso: string): string {
    return new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR');
  }

  /** «2025-12-15» → «15/12/2025» (format de la maquette). */
  birthDate(): string {
    const iso = this.dog()?.dateOfBirth;
    return iso ? this.frDate(iso) : '—';
  }

  /** «Née le …» / «Né le …» selon le sexe (accord). */
  bornLabel(): string {
    const born = this.dog()?.sex === 'FEMALE' ? 'Née' : 'Né';
    return `${born} le ${this.birthDate()}`;
  }

  ownerName(): string {
    const o = this.dog()?.owner;
    return o ? `${o.firstName} ${o.lastName}` : '';
  }

  ownerInitials(): string {
    const o = this.dog()?.owner;
    return o ? `${o.firstName.charAt(0)}${o.lastName.charAt(0)}`.toUpperCase() : '';
  }

  /**
   * Query params pour ouvrir la messagerie admin **en composition** vers le propriétaire du chien (46,
   * même forme que le 37l) : sans eux le lien tombait sur une messagerie vide et l'admin devait repêcher
   * le destinataire dans la rubrique. `owner.id` est l'id d'un `Member`, donc bien le `recipientId`
   * qu'attend `POST /messages` ; `name` n'est que l'étiquette affichée.
   */
  messageQuery(): Record<string, string> {
    const o = this.dog()?.owner;
    return o ? { compose: String(o.id), name: this.ownerName() } : {};
  }

  // ── Helpers historique ──

  rowDate(item: AdminDogCourseHistoryItem): string {
    return formatWeekdayShort(item.date);
  }

  typeVariant(item: AdminDogCourseHistoryItem): string {
    return variantOf(item.courseTypeName);
  }

  coachName(item: AdminDogCourseHistoryItem): string {
    return `${item.coach.firstName} ${item.coach.lastName}`;
  }

  /** Badge principal : statut de la RÉSERVATION (participation vs disdetta), jamais fusionné à la séance. */
  reservationLabel(item: AdminDogCourseHistoryItem): string {
    return item.reservationStatus === 'CANCELLED' ? 'Annulé' : 'Présent';
  }

  reservationClass(item: AdminDogCourseHistoryItem): string {
    return item.reservationStatus === 'CANCELLED' ? 'sb-cancelled' : 'sb-present';
  }

  /** Ligne atténuée pour une disdetta : le refus visuel doit accompagner le badge. */
  rowCancelled(item: AdminDogCourseHistoryItem): boolean {
    return item.reservationStatus === 'CANCELLED';
  }

  /** Info secondaire : statut de la SÉANCE (à venir / terminée / annulée). */
  seanceLabel(item: AdminDogCourseHistoryItem): string {
    switch (item.courseStatus) {
      case 'COMPLETED':
        return 'Séance terminée';
      case 'CANCELLED':
        return 'Séance annulée';
      default:
        return 'Séance à venir';
    }
  }

  /** «2026-03-15» → «15/03/2026» pour la date d'acquisition d'une compétence. */
  acquisitionDate(iso: string): string {
    return this.frDate(iso);
  }
}
