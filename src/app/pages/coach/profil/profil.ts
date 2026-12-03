import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ProfileResponse, ProfileService } from '../../../core/profile.service';
import { AuthService } from '../../../core/auth.service';

/**
 * Profilo del coach: GET/PUT /profile/me e cambio password.
 * Non riuso il componente del socio perché quello dipende da memberStatus; il coach non ha banner di sola lettura.
 */
@Component({
  selector: 'app-coach-profil',
  imports: [ReactiveFormsModule],
  templateUrl: './profil.html',
  styleUrl: './profil.scss',
})
export class CoachProfil {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly profileService = inject(ProfileService);

  readonly profile = signal<ProfileResponse | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly submitting = signal(false);
  readonly saveError = signal<string | null>(null);
  readonly saved = signal(false);

  readonly form = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    phoneNumber: ['', [Validators.maxLength(20)]],
    photo: ['', [Validators.maxLength(100)]],
  });

  // ── Cambio password ──
  readonly pwSubmitting = signal(false);
  readonly pwError = signal<string | null>(null);
  readonly pwSaved = signal(false);

  readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
  });

  constructor() {
    this.loadProfile();
  }

  loadProfile(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.profileService.getMe().subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.form.reset({
          firstName: profile.firstName,
          lastName: profile.lastName,
          phoneNumber: profile.phoneNumber ?? '',
          photo: profile.photo ?? '',
        });
        this.loading.set(false);
      },
      error: () => {
        this.loadError.set(true);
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
    this.saveError.set(null);
    this.saved.set(false);

    const raw = this.form.getRawValue();
    this.profileService
      .updateMe({
        firstName: raw.firstName,
        lastName: raw.lastName,
        phoneNumber: raw.phoneNumber || undefined,
        photo: raw.photo || undefined,
      })
      .subscribe({
        next: () => {
          // Il PUT risponde 204 senza body: ricarico con GET /profile/me.
          this.submitting.set(false);
          this.saved.set(true);
          this.loadProfile();
          // Ricarico anche il profilo in AuthService, se no la sidebar mostra il nome vecchio.
          this.auth.loadProfile().subscribe({ error: () => undefined });
        },
        error: () => {
          this.submitting.set(false);
          this.saveError.set("L'enregistrement a échoué. Vérifiez les informations et réessayez.");
        },
      });
  }

  changePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    this.pwSubmitting.set(true);
    this.pwError.set(null);
    this.pwSaved.set(false);

    const raw = this.passwordForm.getRawValue();
    this.profileService
      .changePassword({ currentPassword: raw.currentPassword, newPassword: raw.newPassword })
      .subscribe({
        next: () => {
          this.pwSubmitting.set(false);
          this.pwSaved.set(true);
          this.passwordForm.reset();
        },
        error: (err: HttpErrorResponse) => {
          this.pwSubmitting.set(false);
          // 403: password attuale sbagliata. Altri errori: messaggio generico.
          this.pwError.set(
            err.status === 403
              ? 'Le mot de passe actuel est incorrect.'
              : 'La modification a échoué. Veuillez réessayer.',
          );
        },
      });
  }

  roleLabel(): string {
    return this.profile()?.role === 'COACH' ? 'Coach / Monitrice' : 'Membre';
  }

  /** Iniziali: "Marie Dupont" → "MD". */
  initials(): string {
    const p = this.profile();
    if (!p) {
      return '';
    }
    return `${p.firstName.charAt(0)}${p.lastName.charAt(0)}`.toUpperCase();
  }

  /** "2024-09-10" → "10 septembre 2024" */
  memberSince(): string {
    const iso = this.profile()?.registrationDate;
    if (!iso) {
      return '';
    }
    return new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
}
