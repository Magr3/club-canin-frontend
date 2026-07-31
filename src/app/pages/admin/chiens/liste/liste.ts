import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminDogItem, DogService } from '../../../../core/dog.service';
import { formatAge } from '../../../../core/dog-age';
import { dogAvatarClass, dogInitial, dogSexLabel } from '../../../../core/dog-format';
import {
  DOG_CATEGORY_CLASSES,
  DOG_CATEGORY_LABELS,
  DogCategory,
  dogCategory,
} from '../../../../core/dog-category';

/** Filtre de la barre : «Tous» ou l'une des trois catégories dérivées de l'âge (maquette 11). */
type CategoryFilter = 'tous' | DogCategory;

/**
 * Liste des chiens pour l'admin (maquette 11_chiens_liste), en lecture seule (37j). Rend les chiens de
 * GET /dog/list (superficie admin du ticket 33) : nom + race, sexe, âge (`ageInMonths` → texte), catégorie
 * (badge DÉRIVÉ de l'âge côté FE, jamais un champ d'entité), propriétaire (lien vers sa fiche adhérent 37c)
 * et notes médicales. Search sur nom/race/propriétaire et filtre par catégorie.
 *
 * Sola lettura : seule l'action «Voir» (vers la fiche 37j) est proposée. Les boutons Modifier/Supprimer de
 * la maquette ne sont PAS implémentés — l'admin ne modifie ni ne supprime un chien (la suppression RGPD est
 * l'axe D6, hors scope).
 */
@Component({
  selector: 'app-admin-chiens-liste',
  imports: [RouterLink],
  templateUrl: './liste.html',
  styleUrl: './liste.scss',
})
export class AdminChiensListe {
  private readonly dogService = inject(DogService);

  readonly dogs = signal<AdminDogItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  readonly filter = signal<CategoryFilter>('tous');
  readonly search = signal('');

  /** Chiens filtrés par la pastille de catégorie (dérivée de l'âge) et par la recherche. */
  readonly filtered = computed<AdminDogItem[]>(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.dogs().filter((d) => {
      if (f !== 'tous' && dogCategory(d.ageInMonths) !== f) return false;
      if (q) {
        const owner = `${d.owner.firstName} ${d.owner.lastName}`;
        const haystack = `${d.name} ${d.breed.name} ${owner}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  });

  readonly hasDogs = computed(() => this.filtered().length > 0);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.dogService.getAdminList().subscribe({
      next: (dogs) => {
        this.dogs.set(dogs);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  setFilter(f: CategoryFilter): void {
    this.filter.set(f);
  }

  onSearch(value: string): void {
    this.search.set(value);
  }

  // ── Helpers d'affichage ──

  dogInitial(dog: AdminDogItem): string {
    return dogInitial(dog.name);
  }

  dogAvatarClass(dog: AdminDogItem): string {
    return dogAvatarClass(dog.sex);
  }

  sexLabel(dog: AdminDogItem): string {
    return dogSexLabel(dog.sex);
  }

  age(dog: AdminDogItem): string {
    return formatAge(dog.ageInMonths);
  }

  categoryLabel(dog: AdminDogItem): string {
    return DOG_CATEGORY_LABELS[dogCategory(dog.ageInMonths)];
  }

  categoryClass(dog: AdminDogItem): string {
    return DOG_CATEGORY_CLASSES[dogCategory(dog.ageInMonths)];
  }

  ownerName(dog: AdminDogItem): string {
    return `${dog.owner.firstName} ${dog.owner.lastName}`;
  }
}
