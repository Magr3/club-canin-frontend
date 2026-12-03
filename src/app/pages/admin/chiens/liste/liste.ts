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

/** Filtro: tutti o una delle tre categorie d'età. */
type CategoryFilter = 'tous' | DogCategory;

/**
 * Lista cani per l'admin (GET /dog/list), solo lettura. La categoria è calcolata dall'età.
 * Ricerca su nome/razza/proprietario e filtro per categoria.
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

  /** Cani filtrati per categoria e ricerca. */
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

  // ── Helper ──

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
