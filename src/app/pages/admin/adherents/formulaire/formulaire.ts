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
  CreateMemberPayload,
  MemberService,
  UpdateMemberPayload,
} from '../../../../core/member.service';

/** Password e conferma devono essere uguali. */
function passwordMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('passwordConfirm')?.value;
  return password === confirm ? null : { passwordMismatch: true };
}

/**
 * Form socio per l'admin: creazione (/admin/adherents/nouveau) e modifica (/admin/adherents/:id/modifier).
 * POST /member o PUT /member/{id}. Lo stato del socio non si cambia da qui ma dalla scheda.
 */
@Component({
  selector: 'app-admin-adherents-formulaire',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './formulaire.html',
  styleUrl: './formulaire.scss',
})
export class AdminAdherentsFormulaire {
  private readonly fb = inject(FormBuilder);
  private readonly memberService = inject(MemberService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Id del socio in modifica, null in creazione. */
  readonly editId = signal<number | null>(null);
  readonly isEdit = computed(() => this.editId() !== null);

  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  /** Socio non trovato (404): mostro solo il messaggio, non il form. */
  readonly blocked = signal(false);

  /** Stato del socio caricato: lo rimando uguale nel PUT, la modifica dei dati non cambia lo stato. */
  private loadedStatus: MemberStatus | null = null;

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
    this.memberService.getAdminDetail(this.editId() as number).subscribe({
      next: (member) => {
        this.loadedStatus = member.memberStatus;
        this.form.patchValue({
          firstName: member.firstName,
          lastName: member.lastName,
          email: member.email,
          phoneNumber: member.phoneNumber ?? '',
        });
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(
          err.status === 404 ? 'Adhérent introuvable.' : 'Impossible de charger la fiche.',
        );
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
    const payload: CreateMemberPayload = {
      firstName: raw.firstName,
      lastName: raw.lastName,
      email: raw.email,
      // Telefono facoltativo: non mando una stringa vuota.
      phoneNumber: raw.phoneNumber || undefined,
      password: raw.password,
    };
    this.memberService.createMember(payload).subscribe({
      next: () => this.router.navigateByUrl('/admin/adherents'),
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.error.set(
          // 409: mostro il messaggio del server (l'email può essere di un coach o di un admin, non per forza di un socio).
          err.status === 409
            ? (apiErrorMessage(err.error) ?? 'Cette adresse email est déjà utilisée par un autre compte.')
            : "La création a échoué. Vérifiez les informations et réessayez.",
        );
      },
    });
  }

  private submitUpdate(): void {
    const raw = this.form.getRawValue();
    const payload: UpdateMemberPayload = {
      id: this.editId() as number,
      firstName: raw.firstName,
      lastName: raw.lastName,
      phoneNumber: raw.phoneNumber || null,
      // Stato invariato.
      memberStatus: this.loadedStatus as MemberStatus,
    };
    this.memberService.updateMember(payload).subscribe({
      next: () => this.router.navigateByUrl('/admin/adherents'),
      error: () => {
        this.submitting.set(false);
        this.error.set("L'enregistrement a échoué. Vérifiez les informations et réessayez.");
      },
    });
  }
}
