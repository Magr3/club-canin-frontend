import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ProfileResponse, ProfileService } from '../../../core/profile.service';
import { AuthService } from '../../../core/auth.service';

/**
 * Profil de l'admin (maquette 10_profil_admin) sur GET/PUT /profile/me (ticket 17) + changement de mot
 * de passe POST /profile/me/password (ticket 14) — le MÊME endpoint role-agnostic que coach/membre, donc
 * réutilisation quasi directe du profil coach (21c), pas une réécriture. `ProfileResponse` n'expose pas
 * de statut : le form reste toujours éditable, aucun bandeau de lecture seule.
 *
 * Différence avec le profil coach : la « danger-zone » RGPD de la maquette (« Supprimer mon compte »).
 * L'admin responsable est INAMOVIBLE — DELETE /user/{id} répond 409 par une garde serveur (« jamais
 * sous un admin »). Comme /admin/profil est admin-only (roleGuard), l'occupant est toujours ce
 * responsable : on ne montre pas une action que l'API refusera toujours, le bouton est statiquement
 * désactivé avec une note (dans le template). Aucun appel DELETE n'est câblé.
 */
@Component({
  selector: 'app-admin-profil',
  imports: [ReactiveFormsModule],
  templateUrl: './profil.html',
  styleUrl: './profil.scss',
})
export class AdminProfil {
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

  // ── Changement de mot de passe (card «Sécurité») ──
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
          // Le PUT renvoie 204 sans corps : on ré-exécute GET /profile/me pour rafraîchir l'affichage.
          this.submitting.set(false);
          this.saved.set(true);
          this.loadProfile();
          // Le PUT ne renvoie rien : la page se recharge (ci-dessus) — mais la sidebar lit le profil
          // mis en cache par AuthService (49/A10), qui n'était PAS invalidé : le nom d'avant survivait
          // sur tout écran authentifié jusqu'au prochain rechargement complet. On re-lit la source
          // (le serveur) plutôt que de recopier à la main les champs dans le cache : deux copies
          // synchronisées à la main sont une divergence en attente (ticket 10). Un PUT en échec ne
          // touche à rien (ticket 50).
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
          // 403 : mot de passe actuel incorrect (sans révéler quel champ). Autres : message générique.
          this.pwError.set(
            err.status === 403
              ? 'Le mot de passe actuel est incorrect.'
              : 'La modification a échoué. Veuillez réessayer.',
          );
        },
      });
  }

  /** Initiales pour l'avatar (ex. « Philippe Bernard » → « PB »). */
  initials(): string {
    const p = this.profile();
    if (!p) {
      return '';
    }
    return `${p.firstName.charAt(0)}${p.lastName.charAt(0)}`.toUpperCase();
  }

  /** Date d'inscription lisible : "2020-09-15" → "15 septembre 2020" (charte : dates en français). */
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
