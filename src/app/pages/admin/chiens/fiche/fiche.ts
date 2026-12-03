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
 * Scheda di un cane per l'admin (GET /dog/detail/{id}), solo lettura: info, proprietario,
 * note mediche, storico dei corsi e competenze acquisite.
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
  /** Errore di caricamento (404); null se ok. */
  readonly loadError = signal<string | null>(null);

  private readonly today = new Date().toLocaleDateString('en-CA');

  /** Storico dal più recente (il backend non garantisce l'ordine). */
  readonly history = computed<AdminDogCourseHistoryItem[]>(() =>
    [...(this.dog()?.courseHistory ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
  );

  // ── Statistiche ──
  // Corsi seguiti: prenotazioni CONFIRMED su séance passate.
  readonly coursSuivis = computed(
    () =>
      this.history().filter(
        (h) => h.reservationStatus === 'CONFIRMED' && h.date < this.today,
      ).length,
  );
  /** Séance future con prenotazione CONFIRMED. */
  readonly aVenir = computed(
    () =>
      this.history().filter(
        (h) => h.reservationStatus === 'CONFIRMED' && h.date >= this.today,
      ).length,
  );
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

  // ── Helper cane ──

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

  /** "Chiot (< 5 mois)" */
  categoryLong(): string {
    const c = dogCategory(this.dog()?.ageInMonths);
    return `${DOG_CATEGORY_LABELS[c]} (${DOG_CATEGORY_RANGES[c]})`;
  }

  /** "2025-12-15" → "15/12/2025" */
  private frDate(iso: string): string {
    return new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR');
  }

  birthDate(): string {
    const iso = this.dog()?.dateOfBirth;
    return iso ? this.frDate(iso) : '—';
  }

  /** "Née le" o "Né le" in base al sesso. */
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

  /** Query params per aprire la messaggistica admin verso il proprietario (compose = id, name = nome). */
  messageQuery(): Record<string, string> {
    const o = this.dog()?.owner;
    return o ? { compose: String(o.id), name: this.ownerName() } : {};
  }

  // ── Helper storico ──

  rowDate(item: AdminDogCourseHistoryItem): string {
    return formatWeekdayShort(item.date);
  }

  typeVariant(item: AdminDogCourseHistoryItem): string {
    return variantOf(item.courseTypeName);
  }

  coachName(item: AdminDogCourseHistoryItem): string {
    return `${item.coach.firstName} ${item.coach.lastName}`;
  }

  /** Badge principale: stato della prenotazione (presente o annullata). */
  reservationLabel(item: AdminDogCourseHistoryItem): string {
    return item.reservationStatus === 'CANCELLED' ? 'Annulé' : 'Présent';
  }

  reservationClass(item: AdminDogCourseHistoryItem): string {
    return item.reservationStatus === 'CANCELLED' ? 'sb-cancelled' : 'sb-present';
  }

  rowCancelled(item: AdminDogCourseHistoryItem): boolean {
    return item.reservationStatus === 'CANCELLED';
  }

  /** Informazione secondaria: stato della séance. */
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

  acquisitionDate(iso: string): string {
    return this.frDate(iso);
  }
}
