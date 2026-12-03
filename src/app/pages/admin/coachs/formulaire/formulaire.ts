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

/** Password e conferma devono essere uguali. */
function passwordMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('passwordConfirm')?.value;
  return password === confirm ? null : { passwordMismatch: true };
}

/**
 * Form coach per l'admin: creazione (/admin/coachs/nouveau) e modifica (/admin/coachs/:id/modifier).
 * POST /coach (201) o PUT /coach/{id} (204).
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

  /** Id del coach in modifica, null in creazione. */
  readonly editId = signal<number | null>(null);
  readonly isEdit = computed(() => this.editId() !== null);

  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  /** Coach non trovato (404): mostro solo il messaggio, non il form. */
  readonly blocked = signal(false);

  /** Status del coach caricato: lo rimando uguale nel PUT, la modifica dei dati non cambia lo stato. */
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

    // ── Modifica ──
    this.editId.set(Number(idParam));
    // Email e password non si cambiano da qui.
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
      // Telefono facoltativo: non mando una stringa vuota.
      phoneNumber: raw.phoneNumber || undefined,
      password: raw.password,
    };
    this.coachService.createCoach(payload).subscribe({
      next: () => this.router.navigateByUrl('/admin/coachs'),
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.error.set(
          // 409: messaggio del server, altrimenti un testo di default.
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
      // Stato invariato.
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
