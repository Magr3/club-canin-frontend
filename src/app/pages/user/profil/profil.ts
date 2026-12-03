import { Component, computed, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { MemberProfile, MemberService } from '../../../core/member.service';
import { AuthService } from '../../../core/auth.service';

/**
 * Profilo del socio: lettura e modifica di nome, cognome, telefono e foto. L'email non si cambia.
 * Se è SUSPENDED: banner in alto e form in sola lettura (il controllo vero è nel backend, che risponde 403).
 */
@Component({
  selector: 'app-profil',
  imports: [ReactiveFormsModule],
  templateUrl: './profil.html',
  styleUrl: './profil.scss',
})
export class Profil {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly memberService = inject(MemberService);

  readonly profile = signal<MemberProfile | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly submitting = signal(false);
  readonly saveError = signal<string | null>(null);
  readonly saved = signal(false);

  readonly suspended = computed(() => this.profile()?.memberStatus === 'SUSPENDED');

  readonly form = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    phoneNumber: ['', [Validators.maxLength(20)]],
    photo: ['', [Validators.maxLength(100)]],
  });

  constructor() {
    this.loadProfile();
  }

  loadProfile(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.memberService.getMe().subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.form.reset({
          firstName: profile.firstName,
          lastName: profile.lastName,
          phoneNumber: profile.phoneNumber ?? '',
          photo: profile.photo ?? '',
        });
        // Socio sospeso: form in sola lettura.
        if (profile.memberStatus === 'SUSPENDED') {
          this.form.disable();
        } else {
          this.form.enable();
        }
        this.loading.set(false);
      },
      error: () => {
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
  }

  submit(): void {
    // Il form è già disabilitato, ma controllo anche qui.
    if (this.suspended()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.saveError.set(null);
    this.saved.set(false);

    const raw = this.form.getRawValue();
    this.memberService
      .updateMe({
        firstName: raw.firstName,
        lastName: raw.lastName,
        phoneNumber: raw.phoneNumber || undefined,
        photo: raw.photo || undefined,
      })
      .subscribe({
        next: () => {
          // Il PUT risponde 204 senza body: ricarico con GET /member/me.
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

  /** Iniziali: "Marie Curie" → "MC". */
  initials(): string {
    const p = this.profile();
    if (!p) {
      return '';
    }
    return `${p.firstName.charAt(0)}${p.lastName.charAt(0)}`.toUpperCase();
  }

  /** "2026-07-28" → "28 juillet 2026" */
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
