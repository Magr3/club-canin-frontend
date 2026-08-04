import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CatalogueService } from '../../../core/catalogue.service';
import { DogService } from '../../../core/dog.service';
import { ReservationService } from '../../../core/reservation.service';
import { formatAge } from '../../../core/dog-age';
import { formatDate, formatTime } from '../../../core/course-format';
import { apiErrorMessage } from '../../../core/api-error';

/**
 * Page de réservation d'une séance (arrivée depuis le catalogue avec l'id de la séance).
 * Le propriétaire choisit un de SES chiens et confirme. Les 8 règles métier sont validées par le
 * backend : en cas de rejet on affiche le message exact renvoyé (champ `message`), source de vérité.
 * Langage visuel repris de Maquette/user/reservation.html.
 */
@Component({
  selector: 'app-reservation',
  imports: [RouterLink],
  templateUrl: './reservation.html',
  styleUrl: './reservation.scss',
})
export class Reservation {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly catalogueService = inject(CatalogueService);
  private readonly dogService = inject(DogService);
  private readonly reservationService = inject(ReservationService);

  // Public : le template le relit pour construire le `returnUrl` du lien « Ajouter un chien » (51) —
  // sans lui, créer son premier chien depuis ici faisait perdre la séance qu'on était en train de réserver.
  readonly courseId = Number(this.route.snapshot.paramMap.get('id'));

  readonly item = signal<CatalogueItem | null>(null);
  readonly dogs = signal<Dog[]>([]);
  readonly selectedDogId = signal<number | null>(null);

  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly submitting = signal(false);
  /** Message de rejet renvoyé par le backend (un des 8 cas), affiché tel quel. */
  readonly bookingError = signal<string | null>(null);

  readonly canSubmit = computed(
    () => this.selectedDogId() !== null && !this.submitting(),
  );

  constructor() {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      catalogue: this.catalogueService.getCatalogue(),
      dogs: this.dogService.getMyDogs(),
    }).subscribe({
      next: ({ catalogue, dogs }) => {
        const found = catalogue.find((c) => c.id === this.courseId) ?? null;
        this.item.set(found);
        this.dogs.set(dogs);
        this.loading.set(false);
        if (!found) {
          this.loadError.set('Cette séance est introuvable ou n’est plus disponible.');
        }
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set('Impossible de charger la séance. Veuillez réessayer.');
      },
    });
  }

  retry(): void {
    this.load();
  }

  select(dog: Dog): void {
    this.selectedDogId.set(dog.id);
  }

  submit(): void {
    const dogId = this.selectedDogId();
    if (dogId === null || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.bookingError.set(null);
    this.reservationService.create(this.courseId, dogId).subscribe({
      next: (reservation) => {
        const dog = this.dogs().find((d) => d.id === dogId) ?? null;
        // On transmet à la confirmation la réservation créée + la séance (coach, type) + le chien
        // complet (race, âge) : la réponse du POST ne contient qu'un chien allégé { id, name }.
        this.router.navigate(['/confirmation'], {
          state: { reservation, item: this.item(), dog },
        });
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.bookingError.set(
          apiErrorMessage(err.error) ?? 'Une erreur est survenue. Veuillez réessayer.',
        );
      },
    });
  }

  // ── Helpers d'affichage ──

  readonly formatTime = formatTime;
  readonly formatDate = formatDate;

  coachName(item: CatalogueItem): string {
    return `${item.coach.firstName} ${item.coach.lastName}`;
  }

  placesLabel(item: CatalogueItem): string {
    return item.freePlaces > 1
      ? `${item.freePlaces} places restantes`
      : `${item.freePlaces} place restante`;
  }

  initial(dog: Dog): string {
    return dog.name.charAt(0).toUpperCase();
  }

  sexClass(dog: Dog): string {
    return dog.sex === 'FEMALE' ? 'dog-avatar-f' : 'dog-avatar-m';
  }

  dogDetail(dog: Dog): string {
    return `${dog.breed.name} — ${formatAge(dog.ageInMonths)}`;
  }

  /**
   * Indice d'éligibilité par l'âge (donnée disponible : ageMin/ageMax du type de cours).
   * Purement informatif : tous les chiens restent sélectionnables, car la validation complète
   * (âge, compétences, statut…) et le message exact appartiennent au backend.
   */
  isAgeEligible(dog: Dog): boolean {
    const type = this.item()?.courseType;
    const months = dog.ageInMonths;
    if (!type || months === undefined || months === null) {
      return true;
    }
    const max = type.ageMax ?? Number.POSITIVE_INFINITY;
    return months >= type.ageMin && months <= max;
  }
}
