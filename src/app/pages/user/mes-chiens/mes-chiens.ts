import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DogService } from '../../../core/dog.service';
import { formatAge, isPuppy } from '../../../core/dog-age';

/** Lista dei soli cani del proprietario loggato (scoping lato server). */
@Component({
  selector: 'app-mes-chiens',
  imports: [RouterLink],
  templateUrl: './mes-chiens.html',
  styleUrl: './mes-chiens.scss',
})
export class MesChiens {
  private readonly dogService = inject(DogService);

  readonly dogs = signal<Dog[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  constructor() {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.dogService.getMyDogs().subscribe({
      next: (dogs) => {
        this.dogs.set(dogs);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger vos chiens. Veuillez réessayer.');
        this.loading.set(false);
      },
    });
  }

  remove(dog: Dog): void {
    if (!confirm(`Supprimer ${dog.name} ? Cette action est définitive.`)) {
      return;
    }
    this.dogService.delete(dog.id).subscribe({
      next: () => this.dogs.update((list) => list.filter((d) => d.id !== dog.id)),
      error: () => this.error.set('La suppression a échoué. Veuillez réessayer.'),
    });
  }

  initial(dog: Dog): string {
    return dog.name.charAt(0).toUpperCase();
  }

  isPuppy(dog: Dog): boolean {
    return isPuppy(dog.ageInMonths);
  }

  ageLabel(dog: Dog): string {
    return formatAge(dog.ageInMonths);
  }

  sexLabel(dog: Dog): string {
    return dog.sex === 'FEMALE' ? 'Femelle' : 'Mâle';
  }
}
