import { Component, computed, inject, signal } from '@angular/core';
import { apiErrorMessage } from '../../../../core/api-error';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CreateCoachPayload,
  CoachService,
  UpdateCoachPayload,
} from '../../../../core/coach.service';

/** Le mot de passe et sa confirmation doivent coïncider (validation croisée au niveau du groupe). */
function passwordMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('passwordConfirm')?.value;
  return password === confirm ? null : { passwordMismatch: true };
}

/**
 * Formulaire coach pour l'admin (maquette 06, 37e), en création (`/admin/coachs/nouveau`) et en
 * modification anagrafica (`/admin/coachs/:id/modifier`). Consomme le contrat 37e : `POST /coach` (201) et
 * `PUT /coach/{id}` (**204**, le coach n'a pas changé son contrat 204→200).
 *
 * Reinterpretazione VINCOLANTE (37e) : la maquette n'a ni select de rôle (ce formulaire ne crée qu'un coach)
 * ni «Spécialités» (le domaine ne modèle pas Coach↔Skill). En création le coach naît `ACTIVE` : pas de select
 * de statut. La désactivation (Retirer) et la réactivation vivent sur la fiche (action avec conséquences et
 * garde 409), pas ici.
 *
 * En modification, l'email est en lecture seule (le serveur la préserve) et le mot de passe n'est pas
 * modifiable ici. Le `status` est renvoyé **inchangé** (chargé depuis la fiche) : modifier l'anagrafica ne
 * doit jamais désactiver par inadvertance.
 */
@Component({
  selector: 'app-admin-coachs-formulaire',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './formulaire.html',
  styleUrl: './formulaire.scss',
})
export class AdminCoachsFormulaire {
  private readonly fb = inject(FormBuilder);
  private readonly coachService = inject(CoachService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Id du coach en édition, ou `null` en création. Pilote le titre, le PUT vs POST et les champs. */
  readonly editId = signal<number | null>(null);
  readonly isEdit = computed(() => this.editId() !== null);

  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  /**
   * Formulaire bloqué : le coach ciblé en édition est introuvable (404). On n'affiche alors que le message,
   * pas le formulaire (rien à modifier).
   */
  readonly blocked = signal(false);

  /**
   * `status` du coach chargé en édition. Renvoyé inchangé au PUT : une modification anagrafica ne doit pas
   * changer l'état. `null` en création (le serveur force `ACTIVE`).
   */
  private loadedStatus: CoachStatus | null = null;

  readonly form = this.fb.nonNullable.group(
    {
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phoneNumber: [''],
      password: ['', [Validators.required, Validators.minLength(8)]],
      passwordConfirm: ['', Validators.required],
    },
    { validators: passwordMatch },
  );

  constructor() {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam === null) {
      return;
    }

    // ── Mode édition ──
    this.editId.set(Number(idParam));
    // L'email est préservée par le serveur : lecture seule. Le mot de passe ne se change pas ici.
    this.form.controls.email.disable();
    this.form.controls.password.disable();
    this.form.controls.passwordConfirm.disable();

    this.loading.set(true);
    this.coachService.getAdminDetail(this.editId() as number).subscribe({
      next: (coach) => {
        this.loadedStatus = coach.status;
        this.form.patchValue({
          firstName: coach.firstName,
          lastName: coach.lastName,
          email: coach.email,
          phoneNumber: coach.phoneNumber ?? '',
        });
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(err.status === 404 ? 'Coach introuvable.' : 'Impossible de charger la fiche.');
        this.blocked.set(true);
        this.loading.set(false);
      },
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    if (this.isEdit()) {
      this.submitUpdate();
    } else {
      this.submitCreate();
    }
  }

  private submitCreate(): void {
    const raw = this.form.getRawValue();
    const payload: CreateCoachPayload = {
      firstName: raw.firstName,
      lastName: raw.lastName,
      email: raw.email,
      // Téléphone facultatif : on n'envoie pas une chaîne vide (aligné à la fixture de contrat, ticket 42).
      phoneNumber: raw.phoneNumber || undefined,
      password: raw.password,
    };
    this.coachService.createCoach(payload).subscribe({
      next: () => this.router.navigateByUrl('/admin/coachs'),
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.error.set(
          // Le serveur nomme la cause (409 + {message}, ticket 50) ; le texte local reste en repli.
          err.status === 409
            ? (apiErrorMessage(err.error) ?? 'Cette adresse email est déjà utilisée par un autre compte.')
            : 'La création a échoué. Vérifiez les informations et réessayez.',
        );
      },
    });
  }

  private submitUpdate(): void {
    const raw = this.form.getRawValue();
    const payload: UpdateCoachPayload = {
      id: this.editId() as number,
      firstName: raw.firstName,
      lastName: raw.lastName,
      phoneNumber: raw.phoneNumber || null,
      // Statut renvoyé inchangé : l'édition anagrafica ne désactive pas.
      status: this.loadedStatus as CoachStatus,
    };
    this.coachService.updateCoach(payload).subscribe({
      next: () => this.router.navigateByUrl('/admin/coachs'),
      error: () => {
        this.submitting.set(false);
        this.error.set("L'enregistrement a échoué. Vérifiez les informations et réessayez.");
      },
    });
  }
}
