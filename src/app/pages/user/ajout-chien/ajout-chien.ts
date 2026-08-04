import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BreedService } from '../../../core/breed.service';
import { DogService } from '../../../core/dog.service';
import { ageStage, formatAge, monthsSince } from '../../../core/dog-age';

/** La date de naissance deve essere nel passato. */
function pastDate(control: AbstractControl): ValidationErrors | null {
  if (!control.value) {
    return null;
  }
  return new Date(control.value) < new Date() ? null : { notPast: true };
}

/** Form di creazione di un cane per il proprietario loggato. */
@Component({
  selector: 'app-ajout-chien',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './ajout-chien.html',
  styleUrl: './ajout-chien.scss',
})
export class AjoutChien {
  private readonly fb = inject(FormBuilder);
  private readonly breedService = inject(BreedService);
  private readonly dogService = inject(DogService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /**
   * Où retourner après la création (51). Sans lui, le parcours « catalogue → réservation → je n'ai pas
   * encore de chien → Ajouter » se terminait toujours sur /mes-chiens : **la séance était perdue** et il
   * fallait repartir du catalogue, sans que rien à l'écran ne dise qu'on était à un clic de réserver.
   * Même mécanique et même nom de paramètre que le deep-link de connexion (`connexion.ts`).
   */
  private readonly returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');

  readonly breeds = signal<Breed[]>([]);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    breedId: [null as number | null, [Validators.required]],
    dateOfBirth: ['', [Validators.required, pastDate]],
    sex: ['' as '' | Sex, [Validators.required]],
    medicalNotes: ['', [Validators.maxLength(500)]],
  });

  constructor() {
    this.breedService.getBreeds().subscribe({
      next: (breeds) => this.breeds.set(breeds),
      error: () => this.error.set('Impossible de charger la liste des races.'),
    });
  }

  selectSex(sex: Sex): void {
    this.form.controls.sex.setValue(sex);
    this.form.controls.sex.markAsTouched();
  }

  /** Anteprima dell'età (label) calcolata lato client dalla date de naissance scelta. */
  agePreviewLabel(): string {
    const months = monthsSince(this.form.controls.dateOfBirth.value);
    if (months === null) {
      return '';
    }
    return `${formatAge(months)} — ${ageStage(months)}`;
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);

    const raw = this.form.getRawValue();
    this.dogService
      .create({
        name: raw.name,
        sex: raw.sex as Sex,
        dateOfBirth: raw.dateOfBirth,
        medicalNotes: raw.medicalNotes || undefined,
        breed: { id: raw.breedId as number },
      })
      .subscribe({
        next: () => this.router.navigateByUrl(this.returnUrl ?? '/mes-chiens'),
        error: () => {
          this.submitting.set(false);
          this.error.set("L'enregistrement a échoué. Vérifiez les informations et réessayez.");
        },
      });
  }
}
